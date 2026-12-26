import { BODIES, sample, TAIL } from './core.js';
import { MOVES as BIPED_MOVES } from './moves.js';
import { PLAN_MOVES } from './plans.js';
const MOVES = { ...BIPED_MOVES, ...PLAN_MOVES };
import { makeCamera, makeView3D } from './view3d.js';
import { makeView2D } from './view2d.js';
import { makePlaceholderArt } from './art_placeholder.js';
import { loadModel } from './model3d.js';
import { SLIME, TENT, QUAD } from './plans.js';
import { slimeSkin, tentSkin, quadSkin } from './skins.js';

const $ = (id) => document.getElementById(id);
const cam = makeCamera();
const v3 = makeView3D($('c3'), cam);
const v2 = makeView2D($('c2'), cam);
const arts = { placeholder: makePlaceholderArt(), placeholder3: makePlaceholderArt(['f34', 'side', 'b34']), ai: null };

// AI cutout parts: art/ai2d/parts.json lists each piece with its two pivots.
async function loadAiArt() {
  const meta = await (await fetch('/art/ai2d/parts.json?' + Date.now())).json();
  const out = {};
  for (const [name, views] of Object.entries(meta)) {
    out[name] = {};
    for (const [v, m] of Object.entries(views)) {
      const img = new Image();
      img.src = '/art/ai2d/' + m.file + '?' + Date.now();
      await img.decode();
      out[name][v] = { img, A: m.A, B: m.B, mpp: m.mpp };
    }
  }
  arts.ai = out;
  draw();
}
const aiReady = loadAiArt().catch((e) => console.warn('no AI 2D art', e));

const modelReady = loadModel('/art/model3d/fox_rigged.glb')
  .then(async (m) => {
    v3.setModel(m); window.lab.model = m; draw();
    m.info.swap = await m.addDonor('proto', '/art/proto2/proto2.glb').catch((e) => String(e.stack || e));
    return m.info;
  })
  .catch((e) => { console.warn('no 3D model', e); return String(e); });

const q = new URLSearchParams(location.search);
for (const k of Object.keys(MOVES)) $('move').add(new Option(k, k));
for (const k of Object.keys(BODIES)) $('body').add(new Option(k, k));
$('move').value = q.get('move') || 'combo';
$('body').value = q.get('body') || 'normal';
if (q.get('paused')) $('play').checked = false;

let frame = Number(q.get('frame') || 0);
function draw(f = frame) {
  const move = MOVES[$('move').value];
  const body = BODIES[$('body').value];
  const st = sample(move, f, body);
  v3.draw(st, body, move, $('mode3').value);
  if (st.plan.draw) {
    // The 2D parts skin exists only for the biped. The other body plans show in 3D.
    const g2 = $('c2').getContext('2d');
    g2.fillStyle = '#9fb2c0';
    g2.fillRect(0, 0, $('c2').width, $('c2').height);
    g2.fillStyle = '#1c2126';
    g2.font = '16px system-ui';
    g2.fillText(`Body plan "${st.plan.name}": 3D placeholder only`, 16, 30);
  } else {
    v2.setArt(arts[$('mode2').value] || arts.placeholder);
    v2.draw(st, body, move);
  }
  $('frame').max = move.length;
  $('frame').value = f;
  $('fnum').textContent = `${Math.round(f)} / ${move.length}   root yaw ${st.yaw.toFixed(0)}`;
  $('info').textContent = Object.entries(v2.info()).map(([k, v]) => `${k}: ${v}`).join('   ');
}
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if ($('play').checked) {
    const move = MOVES[$('move').value];
    frame = (frame + dt * 60 * Number(q.get('speed') || 0.5)) % move.length;
    draw();
  }
  requestAnimationFrame(tick);
}
$('frame').oninput = () => { frame = Number($('frame').value); $('play').checked = false; draw(); };
for (const id of ['move', 'body', 'mode3', 'mode2']) $(id).onchange = () => { frame = 0; draw(); };
// part swap of the 3D model
const setParts = (sel) => { if (window.lab.model) { window.lab.model.setParts(sel); draw(); } };
for (const id of ['head', 'tail', 'fur']) {
  if (q.get(id)) $(id).value = q.get(id);
  $(id).onchange = () => setParts({ [id]: $(id).value });
}
draw();
requestAnimationFrame(tick);

// toDataURL is synchronous, so a hidden browser pane does not slow the capture.
function toPng(c) {
  const bin = atob(c.toDataURL('image/png').split(',')[1]);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: 'image/png' });
}

// Contact sheet: top row 3D, bottom row 2D, one column for each frame. Saved to out/<name>.png.
async function sheet(moveName, bodyName, frames, name) {
  $('play').checked = false;
  $('move').value = moveName;
  $('body').value = bodyName;
  const cell = 320;
  const c = document.createElement('canvas');
  c.width = cell * frames.length;
  c.height = cell * 2;
  const g = c.getContext('2d');
  frames.forEach((f, i) => {
    draw(f);
    g.drawImage($('c3'), i * cell, 0, cell, cell);
    g.drawImage($('c2'), i * cell, cell, cell, cell);
    g.fillStyle = '#1c2126';
    g.font = '14px system-ui';
    g.fillText('f' + f, i * cell + 6, 16);
  });
  const blob = toPng(c);
  await fetch('/save?name=' + encodeURIComponent(name + '.png'), { method: 'POST', body: blob });
  return name + '.png ' + blob.size;
}
// Part swap sheet: 3D only, one row for each variant { head, tail, fur }, one column for each frame.
async function sheet3(moveName, bodyName, frames, variants, name, cell = 320) {
  $('play').checked = false;
  $('move').value = moveName;
  $('body').value = bodyName;
  $('mode3').value = 'model';
  const c = document.createElement('canvas');
  c.width = cell * frames.length;
  c.height = cell * variants.length;
  const g = c.getContext('2d');
  variants.forEach((v, r) => {
    window.lab.parts(v);
    frames.forEach((f, i) => { draw(f); g.drawImage($('c3'), i * cell, r * cell, cell, cell); });
    g.fillStyle = '#1c2126';
    g.font = '14px system-ui';
    g.fillText(`head ${v.head}, tail ${v.tail}, fur ${v.fur}`, 6, r * cell + 16);
  });
  const blob = toPng(c);
  await fetch('/save?name=' + encodeURIComponent(name + '.png'), { method: 'POST', body: blob });
  return name + '.png ' + blob.size;
}
// Sheet of several moves, 3D only: one row for each [move, body, frames], with the move name as the label.
async function planSheet(rows, name, cell = 320) {
  $('play').checked = false;
  const cols = Math.max(...rows.map((r) => r[2].length));
  const c = document.createElement('canvas');
  c.width = cell * cols;
  c.height = cell * rows.length;
  const g = c.getContext('2d');
  g.fillStyle = '#9fb2c0';
  g.fillRect(0, 0, c.width, c.height);
  rows.forEach(([moveName, bodyName, frames, mode], r) => {
    $('move').value = moveName;
    $('body').value = bodyName;
    if (mode) $('mode3').value = mode;
    frames.forEach((f, i) => { draw(f); g.drawImage($('c3'), i * cell, r * cell, cell, cell); });
    g.fillStyle = '#1c2126';
    g.font = '14px system-ui';
    g.fillText(`${moveName}, ${bodyName} body, ${mode === 'model' ? 'AI art, ' : mode ? 'placeholder, ' : ''}frames ${frames.join(' ')}`, 6, r * cell + 16);
  });
  const blob = toPng(c);
  await fetch('/save?name=' + encodeURIComponent(name + '.png'), { method: 'POST', body: blob });
  return name + '.png ' + blob.size;
}
// Every frame of two moves side by side, 3D only. The shorter move repeats.
async function planSeq(left, right, prefix) {
  $('play').checked = false;
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 480;
  const g = c.getContext('2d');
  const n = Math.max(MOVES[left[0]].length, MOVES[right[0]].length);
  for (let f = 0; f < n; f++) {
    [left, right].forEach(([moveName, bodyName, mode], i) => {
      $('move').value = moveName;
      $('body').value = bodyName;
      if (mode) $('mode3').value = mode;
      draw(f % MOVES[moveName].length);
      g.drawImage($('c3'), i * 480, 0);
      g.fillStyle = '#1c2126';
      g.font = '16px system-ui';
      g.fillText(`${moveName}, ${bodyName} body${mode === 'model' ? ', AI art' : mode ? ', placeholder' : ''}`, i * 480 + 8, 20);
    });
    const blob = toPng(c);
    await fetch('/save?name=' + encodeURIComponent(`${prefix}_${String(f).padStart(3, '0')}.png`), { method: 'POST', body: blob });
  }
  return n;
}
// Every frame of a move, 3D only: variant A on the left, variant B on the right.
async function frameSeq3(moveName, bodyName, prefix, A, B) {
  $('play').checked = false;
  $('move').value = moveName;
  $('body').value = bodyName;
  $('mode3').value = 'model';
  const move = MOVES[moveName];
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 480;
  const g = c.getContext('2d');
  for (let f = 0; f < move.length; f++) {
    [A, B].forEach((v, i) => { window.lab.parts(v); draw(f); g.drawImage($('c3'), i * 480, 0); });
    const blob = toPng(c);
    await fetch('/save?name=' + encodeURIComponent(`${prefix}_${String(f).padStart(3, '0')}.png`), { method: 'POST', body: blob });
  }
  return move.length;
}
async function frameSeq(moveName, bodyName, prefix) {
  $('play').checked = false;
  $('move').value = moveName;
  $('body').value = bodyName;
  const move = MOVES[moveName];
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 480;
  const g = c.getContext('2d');
  for (let f = 0; f < move.length; f++) {
    draw(f);
    g.drawImage($('c3'), 0, 0);
    g.drawImage($('c2'), 480, 0);
    const blob = toPng(c);
    await fetch('/save?name=' + encodeURIComponent(`${prefix}_${String(f).padStart(3, '0')}.png`), { method: 'POST', body: blob });
  }
  return move.length;
}
async function shot(moveName, bodyName, f, name) {
  $('play').checked = false;
  $('move').value = moveName;
  $('body').value = bodyName;
  draw(f);
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 480;
  const g = c.getContext('2d');
  g.drawImage($('c3'), 0, 0);
  g.drawImage($('c2'), 480, 0);
  const blob = toPng(c);
  await fetch('/save?name=' + encodeURIComponent(name + '.png'), { method: 'POST', body: blob });
  return name;
}
// AI art for the other body plans. The placeholder stays in the "mannequin" mode.
// Test values for a skin can come from the address: ?tune={"slime":{"yaw":180}}
const TUNE = JSON.parse(new URLSearchParams(location.search).get('tune') || '{}');
const skinInfo = {};
const skinsReady = Promise.all([
  slimeSkin(SLIME, '/art/plans/slime.glb', TUNE.slime || {}).then((sk) => { v3.setSkin('slime', sk); skinInfo.slime = sk.info; }),
  tentSkin(TENT, '/art/plans/tent_core.glb', '/art/plans/tent_arm.glb', TUNE.tentacle || {}).then((sk) => { v3.setSkin('tentacle', sk); skinInfo.tentacle = sk.info; }),
  quadSkin(QUAD, '/art/plans/quad.glb', TUNE.quad || {}).then((sk) => { v3.setSkin('quad', sk); skinInfo.quad = sk.info; }),
].map((p) => p.catch((e) => { skinInfo.error = String(e.stack || e); }))).then(() => { draw(); return skinInfo; });
window.lab = { skinsReady, skinInfo, planSheet, planSeq, TAIL, parts(sel) { for (const k of Object.keys(sel)) $(k).value = sel[k]; setParts(sel); }, modelReady, shot, sheet3, frameSeq3, aiReady, loadAiArt, draw, sheet, frameSeq, v3, v2, arts, cam, MOVES, BODIES, sample, set(m3, m2) { $('mode3').value = m3; $('mode2').value = m2; draw(); } };
