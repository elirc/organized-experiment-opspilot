/**
 * This file handles billing invoice reads and writes. It is called by
 * `src/hooks/useInvoices.ts` for GET requests and by future admin mutations for
 * POST requests.
 *
 * A junior engineer often merges read and write authorization together even
 * when different roles should be allowed to list versus mutate records.
 */

import { NextRequest } from "next/server";
import { createInvoiceSchema } from "@/lib/validation/billingSchemas";
import { fail, ok, parseJson } from "@/lib/http/route-helpers";
import { withPermission } from "@/lib/middleware/withPermission";
import { billingService } from "@/services/billingService";

export async function GET(request: NextRequest) {
  try {
    const actor = await withPermission(request, "billingRead");
    const invoices = await billingService.listInvoices(actor);
    return ok(invoices);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await withPermission(request, "billingWrite");
    const input = createInvoiceSchema.parse(await parseJson(request));
    const invoice = await billingService.createInvoice(actor, input);
    return ok(invoice, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
