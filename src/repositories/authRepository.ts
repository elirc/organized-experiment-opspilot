/**
 * This file owns user and session queries for authentication. It is called by
 * `src/services/authService.ts` and `src/lib/auth/session.ts`, and it calls
 * `src/lib/db.ts` for Prisma access.
 *
 * A junior engineer often returns full user records from auth queries and
 * accidentally leaks password hashes into layers that do not need them.
 */

import crypto from "node:crypto";
import { addDays } from "date-fns";
import { prisma } from "@/lib/db";

export const authRepository = {
  findUserForLogin(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        role: true,
      },
    });
  },

  async createSession(userId: string) {
    const session = await prisma.session.create({
      data: {
        userId,
        sessionToken: crypto.randomBytes(24).toString("hex"),
        expiresAt: addDays(new Date(), 14),
      },
      select: {
        id: true,
        sessionToken: true,
        expiresAt: true,
      },
    });

    return session;
  },

  async findActorBySessionToken(sessionToken: string) {
    const session = await prisma.session.findFirst({
      where: {
        sessionToken,
        expiresAt: {
          gt: new Date(),
        },
      },
      select: {
        id: true,
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    if (!session) {
      return null;
    }

    // ⚠️ SENIOR NOTE: this select intentionally returns only actor fields, not
    // the password hash or full user row, to minimize accidental data spread.
    return {
      userId: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      role: session.user.role,
      sessionId: session.id,
    };
  },
};
