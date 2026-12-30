// An equality check for a loop with hundreds of large values, such as one pose for each tick.
import { isDeepStrictEqual } from 'node:util';
import { expect } from 'vitest';

/** `expect(actual, message).toEqual(expected)`. Two values that are strictly equal pass without the slow `expect`. */
export function expectSame(actual: unknown, expected: unknown, message?: string): void {
  if (!isDeepStrictEqual(actual, expected)) expect(actual, message).toEqual(expected);
}
