import { describe, expect, it } from "vitest";
import { buildEmployeeProfileAccessWhere } from "@/repositories/onboardingRepository";
import type { AuthenticatedActor } from "@/types/auth";

describe("employee onboarding data isolation", () => {
  it("scopes employee reads to the current user id", () => {
    // This test matters because self-service onboarding views are one of the
    // easiest places to accidentally leak another employee's HR data.
    const actor: AuthenticatedActor = {
      userId: "user_employee",
      email: "employee@opspilot.dev",
      fullName: "Evan Employee",
      role: "EMPLOYEE",
      sessionId: "sess_employee",
    };

    expect(buildEmployeeProfileAccessWhere(actor)).toEqual({
      userId: "user_employee",
    });
  });
});
