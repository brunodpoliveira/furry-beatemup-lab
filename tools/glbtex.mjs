// Write the images of a GLB file to a folder: node tools/glbtex.mjs in.glb outdir prefix
import fs from 'node:fs';
const [, , file, dir, prefix] = process.argv;
const buf = fs.readFileSync(file);
const jsonLen = buf.readUInt32LE(12);
const g = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const bin = buf.subarray(20 + jsonLen + 8);
const mat = g.materials[0];
console.log('baseColor texture', mat.pbrMetallicRoughness?.baseColorTexture?.index, 'textures', JSON.stringify(g.textures));
g.images.forEach((im, i) => {
  const bv = g.bufferViews[im.bufferView];
  const ext = im.mimeType.split('/')[1];
  const out = `${dir}/${prefix}_${i}.${ext}`;
  fs.writeFileSync(out, bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength));
  console.log(out.split('/').pop(), bv.byteLength);
});
