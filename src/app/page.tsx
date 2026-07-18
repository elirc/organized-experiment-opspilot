/**
 * This page provides the landing dashboard for the operations platform. It is
 * routed by Next.js directly and points readers toward the major feature areas.
 *
 * A junior engineer often turns dashboards into data-fetching monoliths instead
 * of letting them stay as navigational read models.
 */

import Link from "next/link";
import { mockOverview } from "@/lib/demo/mockData";

const cards = [
  {
    label: "Accounts",
    value: mockOverview.accountCount,
    accent: "text-teal-700",
    description: "Customer accounts with subscription and invoice context.",
  },
  {
    label: "Open Invoices",
    value: mockOverview.openInvoiceCount,
    accent: "text-amber-700",
    description: "Collections-sensitive billing records that need operator review.",
  },
  {
    label: "New Hires",
    value: mockOverview.employeeCount,
    accent: "text-rose-700",
    description: "Employee onboarding profiles with stage and task visibility.",
  },
  {
    label: "Pending Jobs",
    value: mockOverview.pendingJobs,
    accent: "text-indigo-700",
    description: "Background work triggered by onboarding and billing events.",
  },
];

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="grid gap-8 rounded-[2rem] bg-slate-900 px-8 py-10 text-white shadow-xl lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-teal-300">
            Combined Operations Platform
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight">
            One application for revenue operations, onboarding workflows, and admin-safe
            internal tooling.
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-300">
            OpsPilot keeps billing state transitions, onboarding milestones, role guards,
            audit logging, and background operations in one readable codebase.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/billing"
              className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-900"
            >
              Open Billing Workspace
            </Link>
            <Link
              href="/onboarding"
              className="rounded-full border border-white/30 px-5 py-3 text-sm font-semibold"
            >
              Open Onboarding Workspace
            </Link>
          </div>
        </div>

        <div className="rounded-[1.5rem] bg-white/8 p-6">
          <p className="text-sm uppercase tracking-[0.18em] text-slate-300">Code Reading Map</p>
          <ul className="mt-4 space-y-3 text-sm text-slate-200">
            <li>`src/app/api/**/route.ts` owns the HTTP boundary.</li>
            <li>`src/lib/middleware/*` owns auth and role enforcement.</li>
            <li>`src/services/*` owns business rules and state transitions.</li>
            <li>`src/repositories/*` owns database access with Prisma.</li>
            <li>`docs/learning/*` traces how the code moves end to end.</li>
          </ul>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article key={card.label} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className={`text-sm font-medium uppercase tracking-[0.18em] ${card.accent}`}>
              {card.label}
            </p>
            <p className="mt-4 text-4xl font-semibold text-slate-900">{card.value}</p>
            <p className="mt-3 text-sm leading-6 text-slate-600">{card.description}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
