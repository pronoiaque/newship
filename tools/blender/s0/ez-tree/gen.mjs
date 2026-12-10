import { Tree } from './lib/index.js';
import fs from 'fs';
const p = JSON.parse(fs.readFileSync(process.argv[2]));
const t = new Tree();
t.loadFromJson(p);
let out = '',
  vo = 1;
for (const [nom, m] of [
  ['branches', t.branchesMesh],
  ['feuilles', t.leavesMesh],
]) {
  const g = m.geometry,
    P = g.attributes.position,
    U = g.attributes.uv,
    I = g.index;
  out += `o ${nom}\n`;
  for (let i = 0; i < P.count; i++) out += `v ${P.getX(i)} ${P.getY(i)} ${P.getZ(i)}\n`;
  for (let i = 0; i < P.count; i++) out += `vt ${U.getX(i)} ${U.getY(i)}\n`;
  for (let i = 0; i < I.count; i += 3) {
    const a = I.getX(i) + vo,
      b = I.getX(i + 1) + vo,
      c = I.getX(i + 2) + vo;
    out += `f ${a}/${a} ${b}/${b} ${c}/${c}\n`;
  }
  vo += P.count;
  console.log(nom, P.count, 'sommets', I.count / 3, 'triangles');
}
fs.writeFileSync(process.argv[3], out);
