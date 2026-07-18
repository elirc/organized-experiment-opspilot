import { addDays } from "date-fns";
import { describe, expect, it } from "vitest";
import { createEmployeeProfileSchema } from "@/lib/validation/onboardingSchemas";

describe("onboarding validation boundary", () => {
  it("rejects a start date that is already in the past", () => {
    // This test matters because onboarding workflows often create downstream
    // tasks and reminders immediately, so a bad start date creates cascading
    // operational errors rather than a single bad row.
    expect(() =>
      createEmployeeProfileSchema.parse({
        email: "newhire@opspilot.dev",
        fullName: "Nico Newhire",
        managerName: "Jamie Manager",
        department: "Operations",
        title: "Operations Analyst",
        startDate: addDays(new Date(), -1),
        equipmentItems: ["MacBook Pro"],
      }),
    ).toThrowError(/start date must be at least one day in the future/i);
  });
});
