/**
 * Base Application Error
 */
export abstract class AppError extends Error {
  public abstract readonly statusCode: number;
  public abstract readonly errorCode: string;
  public readonly isOperational: boolean = true;

  constructor(
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 400 Bad Request - Validation Failure
 */
export class ValidationError extends AppError {
  public readonly statusCode = 400;
  public readonly errorCode = "VALIDATION_ERROR";

  constructor(message: string = "Validation failed", details?: unknown) {
    super(message, details);
  }
}

/**
 * 401 Unauthorized - Authentication Failure
 */
export class AuthenticationError extends AppError {
  public readonly statusCode = 401;
  public readonly errorCode = "AUTHENTICATION_ERROR";

  constructor(message: string = "Authentication failed", details?: unknown) {
    super(message, details);
  }
}

/**
 * 403 Forbidden - Authorization Failure
 */
export class AuthorizationError extends AppError {
  public readonly statusCode = 403;
  public readonly errorCode = "AUTHORIZATION_ERROR";

  constructor(message: string = "Forbidden access", details?: unknown) {
    super(message, details);
  }
}

export class ForbiddenError extends AuthorizationError {}

/**
 * 404 Not Found
 */
export class NotFoundError extends AppError {
  public readonly statusCode = 404;
  public readonly errorCode = "NOT_FOUND";

  constructor(message: string = "Resource not found", details?: unknown) {
    super(message, details);
  }
}

/**
 * 409 Conflict - Resource Conflict or Concurrency Issue
 */
export class ConflictError extends AppError {
  public readonly statusCode = 409;
  public readonly errorCode = "CONFLICT";

  constructor(
    message: string = "Resource conflict occurred",
    details?: unknown,
  ) {
    super(message, details);
  }
}

/**
 * 422 Unprocessable Entity - Business Rule Invariant Violation
 */
export class BusinessRuleError extends AppError {
  public readonly statusCode = 422;
  public readonly errorCode = "BUSINESS_RULE_VIOLATION";

  constructor(message: string, details?: unknown) {
    super(message, details);
  }
}
