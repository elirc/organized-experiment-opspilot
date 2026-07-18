"use client";

/**
 * This file defines the invoice query hook for the billing workspace. It is
 * called by `src/components/billing/BillingWorkspace.tsx`.
 *
 * A junior engineer often gives unrelated lists the same query key and then
 * spends hours chasing "random" cache invalidation behavior.
 */

import { useQuery } from "@tanstack/react-query";

async function fetchInvoices() {
  const response = await fetch("/api/billing/invoices", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to load invoices.");
  }

  const payload = (await response.json()) as { data: unknown[] };
  return payload.data;
}

export function useInvoices() {
  return useQuery({
    queryKey: ["billing-invoices"],
    queryFn: fetchInvoices,
  });
}
