"use client";

/**
 * This file defines the background-job queries and mutation hooks for the jobs
 * admin screen. It is called by `src/components/jobs/JobsPanel.tsx`.
 *
 * A junior engineer often models admin-only operational actions as component
 * local state instead of explicit mutations that can be retried and observed.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

async function fetchJobs() {
  const response = await fetch("/api/internal/jobs", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to load recent jobs.");
  }

  const payload = (await response.json()) as { data: unknown[] };
  return payload.data;
}

async function runJobs(limit: number) {
  const response = await fetch("/api/internal/jobs/run-pending", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ limit }),
  });

  if (!response.ok) {
    throw new Error("Failed to run pending jobs.");
  }

  return response.json();
}

export function useJobs() {
  return useQuery({
    queryKey: ["background-jobs"],
    queryFn: fetchJobs,
  });
}

export function useRunJobs() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: runJobs,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["background-jobs"] });
    },
  });
}
