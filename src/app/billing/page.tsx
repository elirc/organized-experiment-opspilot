/**
 * This page hosts the billing workspace. It is routed directly by Next.js and
 * delegates feature rendering to `src/components/billing/BillingWorkspace.tsx`.
 *
 * A junior engineer often keeps route pages as giant feature files instead of
 * handing off to smaller components with clear responsibilities.
 */

import { BillingWorkspace } from "@/components/billing/BillingWorkspace";

export default function BillingPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-teal-700">
          Billing Admin
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-900">
          Plans, subscriptions, invoices, and lifecycle controls
        </h1>
      </div>
      <BillingWorkspace />
    </div>
  );
}
