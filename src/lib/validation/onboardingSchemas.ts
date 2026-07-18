/**
 * This file defines onboarding API input contracts. It is called by
 * `src/app/api/onboarding/**/route.ts` before the data reaches
 * `src/services/onboardingService.ts`.
 *
 * A junior engineer often validates field presence but skips workflow-specific
 * refinements like start dates that already fall in the past.
 */

import { addDays, startOfDay } from "date-fns";
import { z } from "zod";
import { taskStatuses } from "@/types/domain";

export const createEmployeeProfileSchema = z.object({
  email: z.string().email(),
  fullName: z.string().trim().min(3).max(100),
  managerName: z.string().trim().min(3).max(100),
  department: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(80),
  startDate: z.coerce
    .date()
    .refine(
      (value) => value >= startOfDay(addDays(new Date(), 1)),
      "Start date must be at least one day in the future.",
    ),
  // ⚠️ SENIOR NOTE: requiring at least one equipment item prevents onboarding
  // records from entering an "approved but impossible to fulfill" state.
  equipmentItems: z.array(z.string().trim().min(2).max(80)).min(1).max(5),
});

export const completeTaskSchema = z.object({
  nextStatus: z.enum(taskStatuses),
});

export type CreateEmployeeProfileInput = z.infer<typeof createEmployeeProfileSchema>;
