// Draw the silhouette of a GLB mesh from the side and from the front as a PGM picture pair (points only).
// node tools/glbside.mjs in.glb out.pgm
import fs from 'node:fs';
const [, , file, out] = process.argv;
const buf = fs.readFileSync(file);
const jsonLen = buf.readUInt32LE(12);
const g = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const bin = buf.subarray(20 + jsonLen + 8);
const acc = g.accessors[g.meshes[0].primitives[0].attributes.POSITION];
const bv = g.bufferViews[acc.bufferView];
const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
const stride = bv.byteStride || 12;
const S = 400;
const img = new Uint8Array(S * 2 * S).fill(255);
console.log('verts', acc.count, 'min', acc.min.map((v) => v.toFixed(2)), 'max', acc.max.map((v) => v.toFixed(2)));
for (let i = 0; i < acc.count; i++) {
  const x = bin.readFloatLE(off + i * stride);
  const y = bin.readFloatLE(off + i * stride + 4);
  const z = bin.readFloatLE(off + i * stride + 8);
  const py = Math.round((acc.max[1] - y) * (S - 1));
  const side = Math.round((x + 0.5) * (S - 1));
  const front = Math.round((z + 0.5) * (S - 1));
  if (py >= 0 && py < S) { if (side >= 0 && side < S) img[py * S * 2 + side] = 0; if (front >= 0 && front < S) img[py * S * 2 + S + front] = 0; }
}
fs.writeFileSync(out, Buffer.concat([Buffer.from(`P5\n${S * 2} ${S}\n255\n`), Buffer.from(img)]));
