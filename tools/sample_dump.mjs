// Print a checksum of the biped motion: every joint position and rotation for some frames of every biped move.
// Use it before and after a change of lab/core.js: the two outputs must be the same.
import { sample, BODIES } from '../lab/core.js';
import { MOVES } from '../lab/moves.js';
const out = [];
for (const m of ['idle', 'combo', 'spin', 'beam']) for (const b of ['normal', 'cub', 'large']) for (const f of [0, 7, 18, 23.5, 36, 50]) {
  const st = sample(MOVES[m], f, BODIES[b]);
  let s = 0;
  for (const k of Object.keys(st.pos).sort()) { if (/\d$/.test(k) && !/^tail[12]$/.test(k)) continue; s += st.pos[k].x * 1.1 + st.pos[k].y * 2.3 + st.pos[k].z * 3.7; }
  for (const k of Object.keys(st.rot).sort()) { if (/\d$/.test(k) && !/^tail[12]$/.test(k)) continue; s += st.rot[k].x * 1.3 + st.rot[k].y * 2.9 + st.rot[k].z * 4.1 + st.rot[k].w * 5.3; }
  out.push(`${m} ${b} ${f} ${s.toFixed(6)}`);
}
console.log(out.join('\n'));
