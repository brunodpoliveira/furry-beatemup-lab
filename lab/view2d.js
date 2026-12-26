// 2D cutout renderer. It takes the 3D joint positions, projects them to the screen,
// and draws one flat art piece for each body part. Art with view angles is selected by the facing angle.
import * as THREE from 'three';
import { azimuth } from './core.js';
import { VIEW_H } from './view3d.js';

// kind "limb": the piece stretches between two joints. kind "rigid": the piece keeps its size and turns.
const PARTS = [
  { n: 'tail2', a: 'tail2', b: 'tailEnd', kind: 'limb', ref: 'hips' },
  { n: 'tail1', a: 'tail1', b: 'tail2', kind: 'limb', ref: 'hips' },
  { n: 'pelvis', a: 'hips', b: 'chest', kind: 'rigid', face: 'hips', g: 'torso', gw: 'hipw' },
  { n: 'chest', a: 'chest', b: 'neck', kind: 'rigid', face: 'chest', g: 'torso', gw: 'shoulder', bias: -0.002 },
  { n: 'neck', a: 'neck', b: 'head', kind: 'limb', ref: 'chest', bias: 0.001 },
  { n: 'head', a: 'head', b: 'headTop', kind: 'rigid', face: 'head', head: true, bias: -0.004 },
];
for (const s of ['L', 'R']) {
  PARTS.push({ n: 'upperArm', a: 'upperArm' + s, b: 'forearm' + s, kind: 'limb', ref: 'chest' });
  PARTS.push({ n: 'forearm', a: 'forearm' + s, b: 'hand' + s, kind: 'limb', ref: 'chest' });
  PARTS.push({ n: 'hand', a: 'hand' + s, b: 'handEnd' + s, kind: 'limb', ref: 'chest', bias: -0.001 });
  PARTS.push({ n: 'thigh', a: 'thigh' + s, b: 'shin' + s, kind: 'limb', ref: 'hips' });
  PARTS.push({ n: 'shin', a: 'shin' + s, b: 'foot' + s, kind: 'limb', ref: 'hips' });
  PARTS.push({ n: 'foot', a: 'foot' + s, b: 'toe' + s, kind: 'limb', ref: 'hips', minLen: 0.07 });
}

// The art set can have 1 to 5 view angles. The nearest one is used. A view of the left side is the mirror of the right side.
const ANG = { front: 0, f34: 45, side: 90, b34: 135, back: 180 };
export function variantFor(az, set) {
  const a = Math.abs(az);
  let v = 'side';
  let best = 1e9;
  for (const k of Object.keys(set)) {
    const d = Math.abs(a - ANG[k]);
    if (d < best) { best = d; v = k; }
  }
  return { v, flip: az < 0 };
}

export function makeView2D(canvas, cam) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const ppm = H / VIEW_H;
  const tmp = new THREE.Vector3();
  const proj = (p) => {
    tmp.copy(p).project(cam);
    return [(tmp.x * 0.5 + 0.5) * W, (1 - (tmp.y * 0.5 + 0.5)) * H, tmp.z];
  };
  let art = null;
  let lastInfo = {};

  function drawPiece(piece, A, B, sAlong, sCross) {
    // Map the image bone (piece.A to piece.B) to the screen bone (A to B).
    const ti = Math.atan2(piece.B[1] - piece.A[1], piece.B[0] - piece.A[0]);
    const ts = Math.atan2(B[1] - A[1], B[0] - A[0]);
    g.save();
    g.translate(A[0], A[1]);
    g.rotate(ts);
    g.scale(sAlong, sCross);
    g.rotate(-ti);
    g.translate(-piece.A[0], -piece.A[1]);
    g.drawImage(piece.img, 0, 0);
    g.restore();
  }

  return {
    setArt(a) { art = a; },
    info: () => lastInfo,
    draw(st, body, move) {
      g.fillStyle = '#9fb2c0';
      g.fillRect(0, 0, W, H);
      const gFar = proj(new THREE.Vector3(0, 0, -3));
      const gNear = proj(new THREE.Vector3(0, 0, 3));
      g.fillStyle = '#7d919f';
      g.fillRect(0, gFar[1], W, gNear[1] - gFar[1]);
      if (!art) return;
      const list = [];
      lastInfo = {};
      for (const p of PARTS) {
        const A = proj(st.pos[p.a]);
        const B = proj(st.pos[p.b]);
        const set = art[p.n];
        if (!set) continue;
        let v = 'side';
        let flip = false;
        if (p.face) {
          const r = variantFor(azimuth(st.rot[p.face]), set);
          v = r.v;
          flip = r.flip;
          lastInfo[p.n] = v + (flip ? ' (mirror)' : '');
        } else if (p.ref) {
          flip = azimuth(st.rot[p.ref]) < 0;
        }
        const piece = set[v] || set.side;
        list.push({ p, A, B, piece, flip, z: (A[2] + B[2]) / 2 + (p.bias || 0) });
      }
      list.sort((x, y) => y.z - x.z);
      for (const { p, A, B, piece, flip } of list) {
        const iLen = Math.hypot(piece.B[0] - piece.A[0], piece.B[1] - piece.A[1]);
        const k = ppm * piece.mpp;
        if (p.kind === 'limb') {
          let sLen = Math.hypot(B[0] - A[0], B[1] - A[1]);
          const min = (p.minLen || 0.03) * ppm;
          let B2 = B;
          if (sLen < min) {
            const ux = sLen > 1e-3 ? (B[0] - A[0]) / sLen : 0;
            const uy = sLen > 1e-3 ? (B[1] - A[1]) / sLen : 1;
            B2 = [A[0] + ux * min, A[1] + uy * min];
            sLen = min;
          }
          drawPiece(piece, A, B2, sLen / iLen, k * body.thick * (flip ? -1 : 1));
        } else {
          const L = p.head ? body.headScale : (body.len[p.g] ?? 1);
          const Wd = p.head ? body.headScale : (body.len[p.gw] ?? 1);
          drawPiece(piece, A, B, k * L, k * Wd * (flip ? -1 : 1));
        }
      }
      if (move.beamFrom !== undefined && st.frame >= move.beamFrom && st.frame <= move.beamTo) {
        const h = proj(st.pos.handEndL.clone().add(st.pos.handEndR).multiplyScalar(0.5));
        const r = (0.13 + 0.02 * Math.sin(st.frame * 2.1)) * ppm;
        const gr = g.createLinearGradient(0, h[1] - r, 0, h[1] + r);
        gr.addColorStop(0, '#8fe9ff');
        gr.addColorStop(0.3, '#ffffff');
        gr.addColorStop(0.7, '#ffffff');
        gr.addColorStop(1, '#8fe9ff');
        g.fillStyle = gr;
        g.fillRect(h[0], h[1] - r, W, r * 2);
        g.beginPath();
        g.arc(h[0], h[1], r * 1.25, 0, 7);
        g.fill();
      }
    },
  };
}
