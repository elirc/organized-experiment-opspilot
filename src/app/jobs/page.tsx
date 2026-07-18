/**
 * This page hosts the background-jobs workspace. It is routed directly by
 * Next.js and delegates feature rendering to `src/components/jobs/JobsPanel.tsx`.
 *
 * A junior engineer often hides async workflows completely, which leaves
 * operators without any visibility into stuck or failing work.
 */

import { JobsPanel } from "@/components/jobs/JobsPanel";

export default function JobsPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-indigo-700">
          Background Operations
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-900">
          Internal jobs triggered by billing and onboarding workflows
        </h1>
      </div>
      <JobsPanel />
    </div>
  );
}
