"use client";

/**
 * This file renders the operational background-jobs view. It is called by
 * `src/app/jobs/page.tsx` and depends on `src/hooks/useJobs.ts`.
 *
 * A junior engineer often treats async work as invisible plumbing and then has
 * no operator-facing place to inspect failures or pending backlog.
 */

import { mockJobs } from "@/lib/demo/mockData";
import { useJobs, useRunJobs } from "@/hooks/useJobs";

export function JobsPanel() {
  const jobsQuery = useJobs();
  const runJobs = useRunJobs();
  const jobs = (jobsQuery.data as typeof mockJobs | undefined) ?? mockJobs;

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-indigo-700">
            Job Runner
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-900">
            Async operational work
          </h2>
        </div>

        <button
          type="button"
          onClick={() => runJobs.mutate(10)}
          className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Run Pending Jobs
        </button>
      </div>

      <div className="mt-6 space-y-3">
        {jobs.map((job) => (
          <div key={job.id} className="rounded-2xl bg-indigo-50 p-4">
            <p className="font-medium text-slate-900">{job.type}</p>
            <p className="text-xs uppercase tracking-[0.14em] text-indigo-700">{job.status}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
