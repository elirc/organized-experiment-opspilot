/**
 * This file defines the billing account query hook for the admin UI. It is
 * called by `src/components/billing/BillingWorkspace.tsx` and requests
 * `GET /api/billing/accounts`.
 *
 * A junior engineer often hides the fetch URL deep inside a component, which
 * makes request flows much harder to trace during debugging.
 */

"use client";

import { useQuery } from "@tanstack/react-query";

async function fetchAccounts() {
  const response = await fetch("/api/billing/accounts", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to load accounts.");
  }

  const payload = (await response.json()) as { data: unknown[] };
  return payload.data;
}

export function useBillingAccounts() {
  return useQuery({
    queryKey: ["billing-accounts"],
    queryFn: fetchAccounts,
  });
}
