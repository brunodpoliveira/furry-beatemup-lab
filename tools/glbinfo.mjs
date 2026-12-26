// Print the structure of a GLB file: meshes, skins, joints, images.
import fs from 'node:fs';
const buf = fs.readFileSync(process.argv[2]);
const jsonLen = buf.readUInt32LE(12);
const g = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
console.log('nodes', g.nodes?.length, 'meshes', g.meshes?.length, 'skins', g.skins?.length, 'animations', g.animations?.length, 'images', g.images?.length, 'materials', g.materials?.length);
for (const m of g.meshes || []) for (const p of m.primitives) console.log('mesh', m.name, 'verts', g.accessors[p.attributes.POSITION].count, 'tris', p.indices !== undefined ? g.accessors[p.indices].count / 3 : '?', 'attrs', Object.keys(p.attributes).join(','), 'min', g.accessors[p.attributes.POSITION].min?.map((v) => v.toFixed(2)), 'max', g.accessors[p.attributes.POSITION].max?.map((v) => v.toFixed(2)));
for (const s of g.skins || []) {
  console.log('skin joints', s.joints.length);
  const parent = {};
  g.nodes.forEach((n, i) => (n.children || []).forEach((c) => (parent[c] = i)));
  for (const j of s.joints) {
    const n = g.nodes[j];
    console.log(' ', n.name, '<-', parent[j] !== undefined ? g.nodes[parent[j]].name : '(root)', 't', (n.translation || [0, 0, 0]).map((v) => v.toFixed(3)).join(','), 'r', (n.rotation || [0, 0, 0, 1]).map((v) => v.toFixed(2)).join(','));
  }
}
for (const n of g.nodes) if (n.mesh !== undefined || n.scale || (n.children && !Object.values(g.skins?.[0]?.joints || []).includes(g.nodes.indexOf(n)))) console.log('node', n.name, 'mesh', n.mesh, 'skin', n.skin, 's', n.scale, 'r', n.rotation, 't', n.translation);
