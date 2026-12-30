// Hyper 1 of each style (GDD, section 7, "Hyper 1 of each style"), with the real content.

import { describe, expect, it } from 'vitest';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();

describe.each(ctx.content.styles.map((s) => [s.id, s] as const))('hyper 1 of %s', (_, style) => {
  const hypers = style.moves.map((id) => ctx.moveById.get(id)!).filter((m) => m.group === 'hyper');

  it('is one move with the input QCF + LP and MP, one bar and a freeze of 30 ticks', () => {
    expect(hypers).toHaveLength(1);
    expect(hypers[0]).toMatchObject({ input: { motion: 'qcf', buttons: ['lp', 'mp'] }, meterCost: 1000, freezeTicks: 30 });
    expect(hypers[0]!.id).not.toMatch(/-[lmh]$/);
  });

  it('is the hyper of the easy mode', () => {
    expect(style.easy?.ground.hyper.neutral).toBe(hypers[0]!.id);
  });
});
