/**
 * This file defines the typed application errors that route handlers translate
 * into HTTP responses. It is called by service modules in `src/services/*`
 * and by `src/lib/http/route-helpers.ts`.
 *
 * A junior engineer often throws generic `Error` values everywhere and then
 * loses both status-code intent and debugging context at the HTTP boundary.
 */

export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string,
  ) {
    super(message);
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication is required.") {
    super(message, 401, "AUTHENTICATION_REQUIRED");
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super(message, 403, "FORBIDDEN");
  }
}

export class ValidationBoundaryError extends AppError {
  constructor(message = "The request payload is invalid.") {
    super(message, 400, "INVALID_INPUT");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "The requested resource was not found.") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message = "The request conflicts with the current resource state.") {
    super(message, 409, "CONFLICT");
  }
}
