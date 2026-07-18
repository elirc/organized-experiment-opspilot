/**
 * This file standardizes request parsing and error translation for route
 * handlers. It is called by `src/app/api/**/route.ts` and maps service-layer
 * exceptions from `src/lib/errors.ts` into JSON HTTP responses.
 *
 * A junior engineer often returns ad-hoc error shapes per endpoint, which
 * forces every client to learn a different failure contract.
 */

import { ZodError } from "zod";
import { NextResponse } from "next/server";
import { AppError, ValidationBoundaryError } from "@/lib/errors";

export async function parseJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new ValidationBoundaryError("Request body must be valid JSON.");
  }
}

export function ok(data: unknown, init?: ResponseInit) {
  return NextResponse.json({ data }, init);
}

export function fail(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_INPUT",
          message: "Validation failed.",
          issues: error.flatten(),
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof AppError) {
    // ⚠️ SENIOR NOTE: preserving typed error codes here keeps clients from
    // branching on fragile message text, which matters once multiple admin
    // screens and jobs depend on the same failure semantics.
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: error.statusCode },
    );
  }

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred.",
      },
    },
    { status: 500 },
  );
}
