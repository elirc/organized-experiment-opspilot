"use client";

/**
 * This file defines the employee onboarding query hook. It is called by
 * `src/components/onboarding/OnboardingWorkspace.tsx`.
 *
 * A junior engineer often fetches onboarding data in multiple components with
 * slightly different URLs and then creates accidental cache duplication.
 */

import { useQuery } from "@tanstack/react-query";

async function fetchEmployees() {
  const response = await fetch("/api/onboarding/employees", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to load employee onboarding data.");
  }

  const payload = (await response.json()) as { data: unknown[] };
  return payload.data;
}

export function useEmployeeProfiles() {
  return useQuery({
    queryKey: ["employee-profiles"],
    queryFn: fetchEmployees,
  });
}
