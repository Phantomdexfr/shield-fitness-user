// Phase 179, step 1 of 3: reads the muscles needed from Z-Anatomy's MuscularSystem100.fbx (github.com/LluisV/Z-Anatomy,
// Resources/Models/FBX, CC BY-SA 4.0) into a temporary JSON file of world-space triangle corners (cm, y up, front +z).
//   node scripts/extract-zanatomy-abs.mjs <MuscularSystem100.fbx> <raw.json>
// Step 2: python3 scripts/simplify-zanatomy-abs.py <raw.json>   Step 3: node scripts/merge-zanatomy-abs.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { Vector3 } from 'three';

const [fbx, outFile] = process.argv.slice(2);
if (!fbx || !outFile) throw new Error('usage: node scripts/extract-zanatomy-abs.mjs <MuscularSystem100.fbx> <raw.json>');
globalThis.self = globalThis;
globalThis.window = globalThis;
console.warn = () => {}; // the loader warns once per large polygon
const b = readFileSync(fbx);
const root = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
root.updateMatrixWorld(true);
// The two new muscles, plus the torso muscles both bodies have (to register one onto the other).
const WANT = /^(Internal_abdominal_oblique|Rectus_abdominis|Serratus_anterior|External_abdominal_oblique|Teres_major|Infraspinatus|Gluteus_medius|Gluteus_maximus)_muscle(l|r)$/;
const out = [];
root.traverse((o) => {
  if (!o.isMesh || !WANT.test(o.name)) return;
  const pos = o.geometry.attributes.position;
  const v = new Vector3();
  const p = [];
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); p.push(v.x, v.y, v.z); }
  out.push({ n: o.name, p });
});
if (out.length !== 16) throw new Error(`expected 16 meshes, found ${out.length}`);
writeFileSync(outFile, JSON.stringify(out));
