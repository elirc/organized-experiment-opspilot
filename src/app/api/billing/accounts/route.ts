/**
 * This file handles billing account reads at the HTTP boundary. It is called by
 * `src/hooks/useBillingAccounts.ts` and depends on
 * `src/lib/middleware/withPermission.ts`,
 * `src/lib/validation/billingSchemas.ts`, and `src/services/billingService.ts`.
 *
 * A junior engineer often parses query strings manually and forgets to validate
 * them with the same rigor as JSON bodies.
 */

import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/http/route-helpers";
import { withPermission } from "@/lib/middleware/withPermission";
import { billingService } from "@/services/billingService";
import { listAccountsQuerySchema } from "@/lib/validation/billingSchemas";

export async function GET(request: NextRequest) {
  try {
    const actor = await withPermission(request, "billingRead");
    const filters = listAccountsQuerySchema.parse({
      state: request.nextUrl.searchParams.get("state") ?? undefined,
      search: request.nextUrl.searchParams.get("search") ?? undefined,
    });

    const accounts = await billingService.listAccounts(actor, filters);
    return ok(accounts);
  } catch (error) {
    return fail(error);
  }
}
