/**
 * This file owns credential verification and session creation. It is called by
 * `src/app/api/auth/session/route.ts` and depends on
 * `src/repositories/authRepository.ts`.
 *
 * A junior engineer often lets the route handler perform password comparison,
 * which makes auth logic harder to reuse and audit.
 */

import bcrypt from "bcryptjs";
import { AuthenticationError } from "@/lib/errors";
import type { LoginInput } from "@/lib/validation/authSchemas";
import { authRepository } from "@/repositories/authRepository";

export const authService = {
  async login(input: LoginInput) {
    const user = await authRepository.findUserForLogin(input.email);

    if (!user) {
      throw new AuthenticationError("Email or password is incorrect.");
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);

    if (!passwordMatches) {
      throw new AuthenticationError("Email or password is incorrect.");
    }

    // ⚠️ SENIOR NOTE: session creation happens only after password verification;
    // issuing tokens earlier would create a confused and insecure auth boundary.
    const session = await authRepository.createSession(user.id);

    return {
      actor: {
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        sessionId: session.id,
      },
      session,
    };
  },
};
