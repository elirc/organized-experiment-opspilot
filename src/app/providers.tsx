"use client";

/**
 * This file wires shared React providers for the App Router tree. It is
 * called by `src/app/layout.tsx` and creates the QueryClient used by the
 * hooks in `src/hooks/*`.
 *
 * A junior engineer often places data providers deep in feature pages, which
 * fragments cache state and makes cross-page refetching awkward.
 */

import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { createQueryClient } from "@/lib/query/queryClient";

export function Providers({ children }: Readonly<{ children: React.ReactNode }>) {
  const [queryClient] = useState(() => createQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
