// Hyper 1 of each style (GDD, section 7, "Hyper 1 of each style"), with the real content.

import { describe, expect, it } from 'vitest';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();

describe.each(ctx.content.styles.map((s) => [s.id, s] as const))('hyper 1 of %s', (_, style) => {
  // A part of a series is no hyper of its own: only a link starts it.
  const all = style.moves.map((id) => ctx.moveById.get(id)!).filter((m) => m.group === 'hyper' && m.onlyFrom !== 'link');
  const hypers = all.filter((m) => m.input.buttons.join() === 'lp,mp');

  it('is one move with the input QCF + LP and MP, one bar and a freeze of 30 ticks', () => {
    expect(hypers).toHaveLength(1);
    expect(hypers[0]).toMatchObject({ input: { motion: 'qcf', buttons: ['lp', 'mp'] }, meterCost: 1000, freezeTicks: 30 });
    expect(hypers[0]!.id).not.toMatch(/-[lmh]$/);
  });

  it('is the only hyper, or one of three with the pairs of the light, the medium and the heavy buttons', () => {
    const pairs = all.map((m) => `${m.input.motion} ${m.input.buttons.join('+')}`).sort();
    expect([['qcf lp+mp'], ['qcf hp+hk', 'qcf lk+mk', 'qcf lp+mp']]).toContainEqual(pairs);
  });

  it('is the hyper of the easy mode', () => {
    expect(style.easy?.ground.hyper.neutral).toBe(hypers[0]!.id);
  });
});
