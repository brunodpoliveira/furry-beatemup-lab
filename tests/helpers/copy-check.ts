// The check of a copy of the state: it is equal to its source, and it shares nothing with it.
// tests/core-snapshot.test.ts proves the check. tests/drivers-planes.test.ts uses it on each tick of each scenario.

/**
 * The first fault of a copy against its source, or '' for a good copy.
 * A good copy has the same fields and the same values, and each object and each array in it is a new one.
 */
export function copyFault(source: unknown, copy: unknown, path = '$'): string {
  if (source === null || typeof source !== 'object') {
    return Object.is(source, copy) ? '' : `${path}: the copy has ${String(copy)}, the state has ${String(source)}`;
  }
  if (copy === null || typeof copy !== 'object') return `${path}: the copy has ${String(copy)}, the state has an object`;
  if (source === copy) return `${path}: the copy shares this object with the state`;
  if (Array.isArray(source) || Array.isArray(copy)) {
    if (!Array.isArray(source) || !Array.isArray(copy)) return `${path}: only one of the two is an array`;
    if (source.length !== copy.length) return `${path}: the copy has ${copy.length} items, the state has ${source.length}`;
    for (let i = 0; i < source.length; i++) {
      const fault = copyFault(source[i], copy[i], `${path}[${i}]`);
      if (fault) return fault;
    }
    return '';
  }
  const a = source as Record<string, unknown>;
  const b = copy as Record<string, unknown>;
  const keys = Object.keys(a);
  for (const key of keys) {
    if (!Object.hasOwn(b, key)) return `${path}.${key}: the copy does not have this field`;
    const fault = copyFault(a[key], b[key], `${path}.${key}`);
    if (fault) return fault;
  }
  const extra = Object.keys(b).find((key) => !Object.hasOwn(a, key));
  return extra === undefined ? '' : `${path}.${extra}: only the copy has this field`;
}

/** The same check as `copyFault` without the text of the fault. A run with many ticks uses it, because it is fast. */
export function isDeepCopy(source: unknown, copy: unknown): boolean {
  if (source === null || typeof source !== 'object') return Object.is(source, copy);
  if (copy === null || typeof copy !== 'object' || source === copy) return false;
  if (Array.isArray(source) && Array.isArray(copy)) return areCopies(source, copy);
  if (Array.isArray(source) || Array.isArray(copy)) return false;
  // A copy of the state has its fields in the same order, so two lists of values are enough. In another order, the slow check decides.
  const [keys, own] = [Object.keys(source), Object.keys(copy)];
  if (keys.length !== own.length) return false;
  for (let i = 0; i < keys.length; i++) if (keys[i] !== own[i]) return copyFault(source, copy) === '';
  return areCopies(Object.values(source), Object.values(copy));
}

function areCopies(sources: readonly unknown[], copies: readonly unknown[]): boolean {
  if (sources.length !== copies.length) return false;
  for (let i = 0; i < sources.length; i++) {
    const [from, to] = [sources[i], copies[i]];
    // Most values are plain, and they need no further call.
    if (typeof from === 'object' && from !== null ? !isDeepCopy(from, to) : !Object.is(from, to)) return false;
  }
  return true;
}
