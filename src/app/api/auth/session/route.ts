/**
 * This file handles login and logout at the HTTP boundary. It is called by the
 * login form in `src/app/login/page.tsx`, then calls
 * `src/lib/validation/authSchemas.ts`, `src/services/authService.ts`, and
 * `src/lib/auth/cookies.ts`.
 *
 * A junior engineer often sets auth cookies before credential verification
 * succeeds, which creates confusing and insecure partial-login states.
 */

import { NextResponse } from "next/server";
import { sessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/auth/cookies";
import { fail, parseJson } from "@/lib/http/route-helpers";
import { authService } from "@/services/authService";
import { loginSchema } from "@/lib/validation/authSchemas";

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const body =
      contentType.includes("application/json")
        ? await parseJson<unknown>(request)
        : Object.fromEntries((await request.formData()).entries());

    const input = loginSchema.parse(body);
    const result = await authService.login(input);

    const response = NextResponse.json({ data: result.actor }, { status: 201 });

    response.cookies.set(SESSION_COOKIE_NAME, result.session.sessionToken, {
      ...sessionCookieOptions,
      expires: result.session.expiresAt,
    });

    return response;
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE() {
  const response = NextResponse.json({ data: { cleared: true } });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    ...sessionCookieOptions,
    expires: new Date(0),
  });
  return response;
}
