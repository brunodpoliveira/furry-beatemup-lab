// Placeholder cutout art, drawn by code. It has the same structure as the AI art:
// one piece for each limb, and three view angles (side, f34, b34) for head, chest and pelvis.
const PPM = 220;
const INK = '#1a1208';
const C = { fur: '#d9772b', cream: '#f3e2c2', shorts: '#2b4a8a', dark: '#4a2c1a' };

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

function limb(len, r0, r1, fill) {
  const pad = Math.ceil(Math.max(r0, r1) * PPM) + 4;
  const L = len * PPM;
  const c = cv(L + pad * 2, pad * 2);
  const g = c.getContext('2d');
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.fillStyle = fill;
  g.beginPath();
  g.arc(pad, pad, r0 * PPM, Math.PI / 2, -Math.PI / 2);
  g.lineTo(pad + L, pad - r1 * PPM);
  g.arc(pad + L, pad, r1 * PPM, -Math.PI / 2, Math.PI / 2);
  g.closePath();
  g.fill();
  g.stroke();
  return { side: { img: c, A: [pad, pad], B: [pad + L, pad], mpp: 1 / PPM } };
}

// Upright piece. The draw function uses meters, x to the right, y up, with the origin at joint A.
function upright(wm, below, above, boneLen, draw) {
  const c = cv(wm * PPM, (below + above) * PPM);
  const g = c.getContext('2d');
  const ox = (wm * PPM) / 2;
  const oy = above * PPM;
  g.translate(ox, oy);
  g.scale(PPM, -PPM);
  g.lineWidth = 3 / PPM;
  g.strokeStyle = INK;
  g.lineJoin = 'round';
  draw(g);
  return { img: c, A: [ox, oy], B: [ox, oy - boneLen * PPM], mpp: 1 / PPM };
}
function ell(g, x, y, rx, ry, fill, stroke = true) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, 7);
  g.fillStyle = fill;
  g.fill();
  if (stroke) g.stroke();
}
function tri(g, pts, fill) {
  g.beginPath();
  g.moveTo(...pts[0]);
  g.lineTo(...pts[1]);
  g.lineTo(...pts[2]);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.stroke();
}

function head(v) {
  return upright(0.6, 0.1, 0.5, 0.24, (g) => {
    if (v === 'side') {
      tri(g, [[-0.07, 0.2], [-0.03, 0.4], [0.05, 0.22]], C.fur);
      ell(g, 0.13, 0.085, 0.09, 0.048, C.cream);
      ell(g, 0, 0.12, 0.125, 0.125, C.fur);
      ell(g, 0.215, 0.1, 0.022, 0.018, C.dark);
      ell(g, 0.07, 0.155, 0.014, 0.022, C.dark, false);
    } else if (v === 'f34') {
      tri(g, [[-0.11, 0.2], [-0.1, 0.4], [-0.02, 0.23]], C.fur);
      tri(g, [[0.02, 0.23], [0.09, 0.4], [0.11, 0.2]], C.fur);
      ell(g, 0, 0.12, 0.125, 0.125, C.fur);
      ell(g, 0.065, 0.075, 0.065, 0.048, C.cream);
      ell(g, 0.11, 0.095, 0.02, 0.016, C.dark);
      ell(g, -0.01, 0.15, 0.016, 0.022, C.dark, false);
      ell(g, 0.085, 0.155, 0.013, 0.022, C.dark, false);
    } else if (v === 'front') {
      tri(g, [[-0.11, 0.2], [-0.085, 0.4], [-0.02, 0.23]], C.fur);
      tri(g, [[0.02, 0.23], [0.085, 0.4], [0.11, 0.2]], C.fur);
      ell(g, 0, 0.12, 0.125, 0.125, C.fur);
      ell(g, 0, 0.07, 0.055, 0.05, C.cream);
      ell(g, 0, 0.085, 0.02, 0.016, C.dark);
      ell(g, -0.05, 0.15, 0.015, 0.022, C.dark, false);
      ell(g, 0.05, 0.15, 0.015, 0.022, C.dark, false);
    } else if (v === 'back') {
      tri(g, [[-0.11, 0.2], [-0.085, 0.4], [-0.02, 0.23]], C.fur);
      tri(g, [[0.02, 0.23], [0.085, 0.4], [0.11, 0.2]], C.fur);
      ell(g, 0, 0.12, 0.125, 0.125, C.fur);
    } else {
      tri(g, [[-0.1, 0.2], [-0.07, 0.4], [-0.01, 0.23]], C.fur);
      tri(g, [[0.01, 0.23], [0.08, 0.4], [0.11, 0.2]], C.fur);
      ell(g, 0, 0.12, 0.125, 0.125, C.fur);
      ell(g, 0.11, 0.08, 0.03, 0.03, C.cream);
    }
  });
}
function chest(v) {
  return upright(0.7, 0.14, 0.4, 0.24, (g) => {
    const w = v === 'side' ? 0.125 : 0.2;
    ell(g, 0, 0.11, w, 0.17, C.fur);
    if (v === 'side') ell(g, 0.07, 0.08, 0.05, 0.12, C.cream, false);
    if (v === 'f34') ell(g, 0.06, 0.08, 0.1, 0.12, C.cream, false);
    if (v === 'front') ell(g, 0, 0.08, 0.11, 0.12, C.cream, false);
    if (v === 'back') {
      g.beginPath();
      g.moveTo(0, -0.03);
      g.lineTo(0, 0.24);
      g.stroke();
    }
    if (v === 'b34') {
      g.beginPath();
      g.moveTo(-0.05, -0.03);
      g.lineTo(-0.05, 0.24);
      g.stroke();
    }
  });
}
function pelvis(v) {
  return upright(0.7, 0.2, 0.42, 0.28, (g) => {
    const w = v === 'side' ? 0.12 : 0.165;
    ell(g, 0, 0.2, w * 0.92, 0.15, C.fur);
    if (v !== 'b34' && v !== 'back') ell(g, v === 'side' ? 0.06 : v === 'front' ? 0 : 0.05, 0.2, w * 0.5, 0.11, C.cream, false);
    ell(g, 0, 0.02, w, 0.13, C.shorts);
  });
}

export function makePlaceholderArt(views = ['front', 'f34', 'side', 'b34', 'back']) {
  const hv = {};
  const cvs = {};
  const pv = {};
  for (const v of views) {
    hv[v] = head(v);
    cvs[v] = chest(v);
    pv[v] = pelvis(v);
  }
  return {
    head: hv, chest: cvs, pelvis: pv,
    neck: limb(0.07, 0.055, 0.055, C.fur),
    upperArm: limb(0.27, 0.052, 0.047, C.fur),
    forearm: limb(0.25, 0.046, 0.04, C.fur),
    hand: limb(0.11, 0.05, 0.05, C.dark),
    thigh: limb(0.43, 0.082, 0.062, C.shorts),
    shin: limb(0.42, 0.06, 0.045, C.fur),
    foot: limb(0.17, 0.045, 0.05, C.dark),
    tail1: limb(0.27, 0.05, 0.062, C.fur),
    tail2: limb(0.29, 0.066, 0.03, C.cream),
  };
}
