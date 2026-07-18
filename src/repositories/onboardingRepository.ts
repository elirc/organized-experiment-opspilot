/**
 * This file owns onboarding-oriented Prisma queries for employee profiles,
 * tasks, and equipment requests. It is called by
 * `src/services/onboardingService.ts`.
 *
 * A junior engineer often forgets ownership scoping when a system contains
 * both privileged HR views and employee self-service views.
 */

import { prisma } from "@/lib/db";
import type { AuthenticatedActor } from "@/types/auth";
import type { OnboardingStage, TaskStatus } from "@/types/domain";

export function buildEmployeeProfileAccessWhere(actor: AuthenticatedActor) {
  return actor.role === "EMPLOYEE"
    ? {
        // Employee self-service must be scoped to the current user so one
        // employee cannot enumerate another employee's onboarding data.
        userId: actor.userId,
      }
    : undefined;
}

export const onboardingRepository = {
  listEmployeeProfilesForActor(actor: AuthenticatedActor) {
    return prisma.employeeProfile.findMany({
      where: buildEmployeeProfileAccessWhere(actor),
      include: {
        user: true,
        onboardingTasks: {
          orderBy: { dueDate: "asc" },
        },
        equipmentRequests: true,
      },
      orderBy: { startDate: "asc" },
    });
  },

  findTaskById(taskId: string) {
    return prisma.onboardingTask.findUnique({
      where: { id: taskId },
      include: {
        employeeProfile: {
          include: {
            user: true,
            onboardingTasks: true,
          },
        },
      },
    });
  },

  createEmployeeProfile(params: {
    userId: string;
    managerName: string;
    department: string;
    title: string;
    startDate: Date;
    equipmentItems: string[];
  }) {
    return prisma.employeeProfile.create({
      data: {
        userId: params.userId,
        managerName: params.managerName,
        department: params.department,
        title: params.title,
        startDate: params.startDate,
        stage: "PREBOARDING",
        onboardingTasks: {
          create: [
            {
              title: "Sign offer packet",
              ownerRole: "EMPLOYEE",
              dueDate: params.startDate,
              status: "NOT_STARTED",
              requiredForStage: "PREBOARDING",
            },
            {
              title: "Approve access package",
              ownerRole: "HR_MANAGER",
              dueDate: params.startDate,
              status: "NOT_STARTED",
              requiredForStage: "PREBOARDING",
            },
            {
              title: "Prepare laptop",
              ownerRole: "IT_SUPPORT",
              dueDate: params.startDate,
              status: "NOT_STARTED",
              requiredForStage: "ORIENTATION",
            },
          ],
        },
        equipmentRequests: {
          create: params.equipmentItems.map((itemName) => ({
            itemName,
            justification: `Standard onboarding equipment for ${params.title}.`,
            status: "REQUESTED",
          })),
        },
      },
      include: {
        user: true,
        onboardingTasks: true,
        equipmentRequests: true,
      },
    });
  },

  updateTaskStatus(params: { taskId: string; nextStatus: TaskStatus }) {
    return prisma.onboardingTask.update({
      where: { id: params.taskId },
      data: {
        status: params.nextStatus,
        completedAt: params.nextStatus === "COMPLETED" ? new Date() : null,
      },
      include: {
        employeeProfile: {
          include: {
            user: true,
            onboardingTasks: true,
          },
        },
      },
    });
  },

  updateEmployeeStage(employeeProfileId: string, stage: OnboardingStage) {
    return prisma.employeeProfile.update({
      where: { id: employeeProfileId },
      // ⚠️ SENIOR NOTE: stage writes stay explicit and narrow here so services
      // control when progression happens instead of broad profile updates doing it accidentally.
      data: { stage },
    });
  },

  createUserForEmployee(params: {
    email: string;
    fullName: string;
    passwordHash: string;
  }) {
    return prisma.user.create({
      data: {
        email: params.email,
        fullName: params.fullName,
        passwordHash: params.passwordHash,
        role: "EMPLOYEE",
      },
    });
  },
};
