/**
 * This file owns React Query client creation for the browser app. It is called
 * by `src/app/providers.tsx` and consumed indirectly by hooks in `src/hooks/*`.
 *
 * A junior engineer often recreates the query client on every render and then
 * wonders why cache state disappears between route transitions.
 */

import { QueryClient } from "@tanstack/react-query";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}
