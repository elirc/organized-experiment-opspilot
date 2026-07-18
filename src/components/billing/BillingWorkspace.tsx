"use client";

/**
 * This file renders the billing admin read model. It is called by
 * `src/app/billing/page.tsx` and depends on `src/hooks/useBillingAccounts.ts`
 * plus `src/hooks/useInvoices.ts`.
 *
 * A junior engineer often mixes presentation with fetch logic and permission
 * assumptions, which makes admin screens harder to evolve safely.
 */

import { mockAccounts, mockInvoices } from "@/lib/demo/mockData";
import { useBillingAccounts } from "@/hooks/useBillingAccounts";
import { useInvoices } from "@/hooks/useInvoices";

function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function BillingWorkspace() {
  const accountsQuery = useBillingAccounts();
  const invoicesQuery = useInvoices();

  const accounts = (accountsQuery.data as typeof mockAccounts | undefined) ?? mockAccounts;
  const invoices = (invoicesQuery.data as typeof mockInvoices | undefined) ?? mockInvoices;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-teal-700">
              Billing Accounts
            </p>
            <h2 className="text-2xl font-semibold text-slate-900">
              Subscription lifecycle review
            </h2>
          </div>
          <p className="text-sm text-slate-500">Powered by `GET /api/billing/accounts`</p>
        </div>

        <div className="space-y-4">
          {accounts.map((account) => (
            <article
              key={account.id}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{account.name}</h3>
                  <p className="text-sm text-slate-600">{account.billingEmail}</p>
                </div>
                <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
                  {account.state}
                </span>
              </div>
              <div className="mt-4 grid gap-3 text-sm text-slate-600 md:grid-cols-3">
                <div>
                  <p className="font-medium text-slate-900">Plan</p>
                  <p>{account.activePlan?.name ?? "Unassigned"}</p>
                </div>
                <div>
                  <p className="font-medium text-slate-900">Subscription</p>
                  <p>{account.subscriptions[0]?.status ?? "None"}</p>
                </div>
                <div>
                  <p className="font-medium text-slate-900">Seats</p>
                  <p>{account.subscriptions[0]?.seatCount ?? 0}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-amber-700">
          Open Invoices
        </p>
        <h2 className="mt-2 text-2xl font-semibold text-slate-900">Collections queue</h2>
        <div className="mt-5 space-y-3">
          {invoices.map((invoice) => (
            <div key={invoice.id} className="rounded-2xl bg-amber-50 p-4">
              <p className="text-sm font-medium text-slate-900">{invoice.account.name}</p>
              <p className="mt-1 text-sm text-slate-600">Due {invoice.dueDate}</p>
              <p className="mt-2 text-xl font-semibold text-slate-900">
                {formatMoney(invoice.totalCents)}
              </p>
              <p className="mt-1 text-xs uppercase tracking-[0.14em] text-amber-700">
                {invoice.status}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
