/**
 * This file owns onboarding business rules for employee profile creation,
 * task completion, stage advancement, and ownership-aware access. It is
 * called by `src/app/api/onboarding/**/route.ts`.
 *
 * A junior engineer often treats onboarding as plain CRUD and misses the
 * workflow and ownership rules hidden inside task completion.
 */

import bcrypt from "bcryptjs";
import { AuthorizationError, NotFoundError } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions/policy";
import {
  assertTaskTransition,
  deriveNextOnboardingStage,
} from "@/lib/state/onboardingTransitions";
import type { CreateEmployeeProfileInput } from "@/lib/validation/onboardingSchemas";
import { auditLogRepository } from "@/repositories/auditLogRepository";
import { jobRepository } from "@/repositories/jobRepository";
import { onboardingRepository } from "@/repositories/onboardingRepository";
import type { AuthenticatedActor } from "@/types/auth";

export const onboardingService = {
  listEmployeeProfiles(actor: AuthenticatedActor) {
    assertPermission(actor, "onboardingRead");
    return onboardingRepository.listEmployeeProfilesForActor(actor);
  },

  async createEmployeeProfile(actor: AuthenticatedActor, input: CreateEmployeeProfileInput) {
    assertPermission(actor, "onboardingWrite");

    const passwordHash = await bcrypt.hash("TempWelcome123!", 10);
    const user = await onboardingRepository.createUserForEmployee({
      email: input.email,
      fullName: input.fullName,
      passwordHash,
    });

    const profile = await onboardingRepository.createEmployeeProfile({
      userId: user.id,
      managerName: input.managerName,
      department: input.department,
      title: input.title,
      startDate: input.startDate,
      equipmentItems: input.equipmentItems,
    });

    await jobRepository.enqueue("SEND_WELCOME_EMAIL", {
      employeeProfileId: profile.id,
      userId: user.id,
    });

    await auditLogRepository.create({
      actorUserId: actor.userId,
      action: "employeeProfile.created",
      entityType: "EmployeeProfile",
      entityId: profile.id,
      summary: `Created onboarding profile for ${user.email}.`,
    });

    return profile;
  },

  async completeTask(
    actor: AuthenticatedActor,
    taskId: string,
    nextStatus: "COMPLETED" | "IN_PROGRESS" | "BLOCKED" | "NOT_STARTED",
  ) {
    assertPermission(actor, "onboardingTaskComplete");

    const task = await onboardingRepository.findTaskById(taskId);

    if (!task) {
      throw new NotFoundError("Onboarding task was not found.");
    }

    if (actor.role === "EMPLOYEE" && task.employeeProfile.userId !== actor.userId) {
      throw new AuthorizationError("Employees can only update their own onboarding tasks.");
    }

    assertTaskTransition(task.status, nextStatus);

    const updatedTask = await onboardingRepository.updateTaskStatus({
      taskId,
      nextStatus,
    });

    const remainingRequiredTasks = updatedTask.employeeProfile.onboardingTasks.filter(
      (candidate) =>
        candidate.requiredForStage === updatedTask.employeeProfile.stage &&
        candidate.status !== "COMPLETED",
    ).length;

    const nextStage = deriveNextOnboardingStage(
      updatedTask.employeeProfile.stage,
      remainingRequiredTasks,
    );

    if (nextStage !== updatedTask.employeeProfile.stage) {
      await onboardingRepository.updateEmployeeStage(updatedTask.employeeProfile.id, nextStage);
    }

    await auditLogRepository.create({
      actorUserId: actor.userId,
      action: "onboardingTask.status_changed",
      entityType: "OnboardingTask",
      entityId: updatedTask.id,
      summary: `Moved task to ${nextStatus}.`,
    });

    if (updatedTask.title === "Prepare laptop" && nextStatus === "COMPLETED") {
      await jobRepository.enqueue("PROVISION_EQUIPMENT", {
        employeeProfileId: updatedTask.employeeProfile.id,
        taskId: updatedTask.id,
      });
    }

    // ⚠️ SENIOR NOTE: employee ownership is enforced after the task lookup
    // because the task record itself defines ownership. Skipping that second
    // check would let any employee mutate any task ID they can guess.
    return {
      task: updatedTask,
      nextStage,
    };
  },
};
