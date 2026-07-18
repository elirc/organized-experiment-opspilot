/**
 * This file defines the auth request boundary for login and session handling.
 * It is called by `src/app/api/auth/session/route.ts` and informs
 * `src/services/authService.ts`.
 *
 * A junior engineer often validates only email format and forgets to defend
 * against empty-password submissions that still trigger expensive lookups.
 */

import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email(),
  // ⚠️ SENIOR NOTE: even a "simple" login schema should reject trivial empty
  // passwords up front so the auth path does not waste database and hashing work.
  password: z.string().min(8),
});

export type LoginInput = z.infer<typeof loginSchema>;
