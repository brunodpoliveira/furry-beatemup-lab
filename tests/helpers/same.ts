// Checks for a loop with hundreds of values, such as one pose for each tick or one color for each dot.
import { isDeepStrictEqual } from 'node:util';
import { expect } from 'vitest';

/** `expect(actual, message).toEqual(expected)`. Two values that are strictly equal pass without the slow `expect`. */
export function expectSame(actual: unknown, expected: unknown, message?: string): void {
  if (!isDeepStrictEqual(actual, expected)) expect(actual, message).toEqual(expected);
}

/** Fails the test when `ok` is false. A check that passes makes no `expect` and no message. */
export function expectOk(ok: boolean, message: () => string): void {
  if (!ok) expect.fail(message());
}
