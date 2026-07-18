/**
 * This file owns onboarding task and stage progression rules. It is called by
 * `src/services/onboardingService.ts` to keep workflow transitions explicit.
 *
 * A junior engineer often updates task status without checking whether the
 * employee profile can also advance or should remain blocked.
 */

import { ConflictError } from "@/lib/errors";
import type { OnboardingStage, TaskStatus } from "@/types/domain";

const allowedTaskTransitions: Record<TaskStatus, TaskStatus[]> = {
  NOT_STARTED: ["IN_PROGRESS", "BLOCKED", "COMPLETED"],
  IN_PROGRESS: ["BLOCKED", "COMPLETED"],
  BLOCKED: ["IN_PROGRESS"],
  COMPLETED: [],
};

export function assertTaskTransition(currentStatus: TaskStatus, nextStatus: TaskStatus) {
  if (!allowedTaskTransitions[currentStatus].includes(nextStatus)) {
    throw new ConflictError(`Task cannot move from ${currentStatus} to ${nextStatus}.`);
  }
}

export function deriveNextOnboardingStage(
  currentStage: OnboardingStage,
  requiredTasksRemaining: number,
): OnboardingStage {
  if (requiredTasksRemaining > 0) {
    return currentStage;
  }

  // ⚠️ SENIOR NOTE: stage advancement stays deterministic and derived from task
  // completion rather than being directly user-editable, which avoids drift.
  if (currentStage === "PREBOARDING") {
    return "ORIENTATION";
  }

  if (currentStage === "ORIENTATION") {
    return "ENABLED";
  }

  return currentStage;
}
