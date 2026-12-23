/**
 * Functional Result Pattern for Domain and Application layers
 */
export type Result<T, E = Error> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly error: E };

export const Result = {
  ok<T>(data: T): Result<T, never> {
    return { success: true, data };
  },

  fail<E>(error: E): Result<never, E> {
    return { success: false, error };
  },

  isOk<T, E>(
    result: Result<T, E>,
  ): result is { readonly success: true; readonly data: T } {
    return result.success;
  },

  isFail<T, E>(
    result: Result<T, E>,
  ): result is { readonly success: false; readonly error: E } {
    return !result.success;
  },
};
