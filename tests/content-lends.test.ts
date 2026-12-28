// The special that each style of content/styles.json lends to a borrow (docs/styles/leech.md, "What each style lends").
import { describe, expect, it } from 'vitest';
import { CONTENT_FILES } from '../src/content/schema.ts';
import movesJson from '../content/moves.json';
import stylesJson from '../content/styles.json';

const styles = CONTENT_FILES.styles.parse(stylesJson);
const moves = new Map(CONTENT_FILES.moves.parse(movesJson).map((m) => [m.id, m]));

/** The style and the special that it lends. The style `tendril` is open for Bruno, so it lends nothing. */
const LENDS = {
  brawler: 'fox-fire', feral: 'thicket-ram', ooze: 'slab-drop', beamtech: 'lumen-lance', bruiser: 'creeping-fault', grappler: 'long-haul', shadow: 'eventide-step',
  leech: 'bone-picker',
};

describe('the lent moves of the styles', () => {
  it.each(Object.entries(LENDS))('%s lends %s: the light, the medium and the heavy record', (styleId, special) => {
    const lends = styles.find((s) => s.id === styleId)?.lends;
    expect(lends).toEqual([`${special}-l`, `${special}-m`, `${special}-h`]);
    const buttons = lends?.map((id) => moves.get(id)?.input.buttons[0]);
    expect([['lp', 'mp', 'hp'], ['lk', 'mk', 'hk']]).toContainEqual(buttons);
  });

  it('tendril lends nothing until Bruno chooses its special', () => {
    expect(styles.find((s) => s.id === 'tendril')?.lends).toBeUndefined();
  });
});
