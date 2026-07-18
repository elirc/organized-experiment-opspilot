"use client";

/**
 * This file renders the onboarding operational read model. It is called by
 * `src/app/onboarding/page.tsx` and depends on
 * `src/hooks/useEmployeeProfiles.ts`.
 *
 * A junior engineer often renders workflow screens as flat tables and loses
 * the stage/task relationship that operators actually need to reason about.
 */

import { mockEmployees } from "@/lib/demo/mockData";
import { useEmployeeProfiles } from "@/hooks/useEmployeeProfiles";

export function OnboardingWorkspace() {
  const employeesQuery = useEmployeeProfiles();
  const employees = (employeesQuery.data as typeof mockEmployees | undefined) ?? mockEmployees;

  return (
    <div className="space-y-6">
      {employees.map((employee) => (
        <section
          key={employee.id}
          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.18em] text-rose-700">
                {employee.stage}
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                {employee.user.fullName}
              </h2>
              <p className="text-sm text-slate-600">
                {employee.title} in {employee.department}
              </p>
            </div>
            <div className="text-right text-sm text-slate-600">
              <p>Start date</p>
              <p className="font-semibold text-slate-900">{employee.startDate}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Tasks</h3>
              <div className="mt-3 space-y-3">
                {employee.onboardingTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between rounded-2xl bg-slate-50 p-4"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{task.title}</p>
                      <p className="text-sm text-slate-600">{task.ownerRole}</p>
                    </div>
                    <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
                      {task.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold text-slate-900">Equipment</h3>
              <div className="mt-3 space-y-3">
                {employee.equipmentRequests.map((request) => (
                  <div key={request.id} className="rounded-2xl bg-rose-50 p-4">
                    <p className="font-medium text-slate-900">{request.itemName}</p>
                    <p className="text-xs uppercase tracking-[0.14em] text-rose-700">
                      {request.status}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
