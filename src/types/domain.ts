/**
 * This file centralizes string-literal domain states that are reused by
 * service-layer transition guards, schemas, and tests. It is imported by
 * `src/lib/state/*`, `src/lib/validation/*`, and selected service modules.
 *
 * A junior engineer often duplicates these values directly in Zod schemas and
 * services, which makes one layer accept states another layer cannot persist.
 */

export const accountStates = ["ACTIVE", "DELINQUENT", "SUSPENDED", "CANCELED"] as const;
export const subscriptionStatuses = [
  "DRAFT",
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
  "CANCELED",
] as const;
export const invoiceStatuses = ["DRAFT", "OPEN", "PAID", "VOID"] as const;
export const onboardingStages = [
  "PREBOARDING",
  "ORIENTATION",
  "ENABLED",
  "BLOCKED",
] as const;
export const taskStatuses = ["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "BLOCKED"] as const;
export const equipmentRequestStatuses = [
  "REQUESTED",
  "APPROVED",
  "FULFILLED",
  "REJECTED",
] as const;
export const jobStatuses = ["PENDING", "RUNNING", "SUCCEEDED", "FAILED"] as const;
export const jobTypes = [
  "SEND_WELCOME_EMAIL",
  "PROVISION_EQUIPMENT",
  "GENERATE_USAGE_REPORT",
] as const;

export type SubscriptionStatus = (typeof subscriptionStatuses)[number];
export type OnboardingStage = (typeof onboardingStages)[number];
export type TaskStatus = (typeof taskStatuses)[number];
export type JobType = (typeof jobTypes)[number];
