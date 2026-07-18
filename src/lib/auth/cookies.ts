/**
 * This file owns the cookie names and cookie options for session handling.
 * It is called by `src/lib/auth/session.ts` and `src/app/api/auth/session/route.ts`.
 *
 * A junior engineer often inlines cookie config in route handlers and then
 * accidentally diverges secure/httpOnly settings between login and logout.
 */

export const SESSION_COOKIE_NAME =
  process.env.SESSION_COOKIE_NAME?.trim() || "opspilot_session";

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
