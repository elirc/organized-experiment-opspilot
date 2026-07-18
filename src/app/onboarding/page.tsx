/**
 * This page hosts the onboarding workspace. It is routed directly by Next.js
 * and delegates rendering to `src/components/onboarding/OnboardingWorkspace.tsx`.
 *
 * A junior engineer often treats pages as the only place feature composition
 * can happen, which makes them hard to review once the feature grows.
 */

import { OnboardingWorkspace } from "@/components/onboarding/OnboardingWorkspace";

export default function OnboardingPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-rose-700">
          Employee Onboarding
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-900">
          Milestones, paperwork, approvals, and equipment readiness
        </h1>
      </div>
      <OnboardingWorkspace />
    </div>
  );
}
