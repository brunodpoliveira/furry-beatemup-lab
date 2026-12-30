// The checks that a test room makes on the state of each tick. They are cheap, because a room plays thousands of ticks.
import { hashState } from '../../src/core/index.ts';

/** True when `hashState` takes the value: whole numbers, strings, booleans, null, arrays and plain objects. It makes no text. */
function isHashable(value: unknown): boolean {
  switch (typeof value) {
    case 'number': return Number.isInteger(value);
    case 'string': case 'boolean': return true;
    case 'object': {
      if (value === null) return true;
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) if (!isHashable(value[i])) return false;
        return true;
      }
      for (const key in value) if (!isHashable((value as Record<string, unknown>)[key])) return false;
      return true;
    }
    default: return false;
  }
}

/** Throws for a state that `hashState` refuses: a float, NaN, undefined or a function. The error is the one of `hashState`. */
export function refuseFloats(state: unknown): void {
  if (!isHashable(state)) hashState(state);
}

let keepsHashes = false;

/** Checks the state of a tick. It adds the hash to the list only in a run of `withHashes`, because each other test does not read the list. */
export function noteState(state: unknown, hashes: string[]): void {
  if (keepsHashes) hashes.push(hashState(state));
  else refuseFloats(state);
}

/** Plays a run that keeps the hash of each tick. A run that notes no state is an error, so two empty lists never count as equal. */
export function withHashes<T extends { readonly hashes: readonly string[] }>(run: () => T): T {
  keepsHashes = true;
  try {
    const result = run();
    if (result.hashes.length === 0) throw new Error('the run has no hashes');
    return result;
  } finally {
    keepsHashes = false;
  }
}
