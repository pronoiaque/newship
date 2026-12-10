// Valide des .glb avec le validateur Khronos et résume nœuds, clips, morph targets et skins.
// Usage : node valider-glb.mjs fichier.glb ...   (npm i gltf-validator)
import fs from 'fs';
import path from 'path';
import validator from 'gltf-validator';

for (const f of process.argv.slice(2)) {
  const bytes = fs.readFileSync(f);
  const r = await validator.validateBytes(new Uint8Array(bytes), {
    externalResourceFunction: (u) =>
      Promise.resolve(
        new Uint8Array(fs.readFileSync(path.join(path.dirname(f), decodeURIComponent(u)))),
      ),
  });
  const j = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
  console.log(
    path.basename(f),
    'erreurs',
    r.issues.numErrors,
    'avertissements',
    r.issues.numWarnings,
    '| nœuds',
    (j.nodes || []).length,
    '| clips',
    (j.animations || []).map((a) => a.name).join(','),
    '| morph',
    JSON.stringify(((j.meshes || [])[0] || {}).extras?.targetNames || ''),
    '| skins',
    (j.skins || []).map((s) => s.joints.length),
  );
  r.issues.messages
    .filter((m) => m.severity <= 1)
    .slice(0, 4)
    .forEach((m) => console.log('  ', m.code, m.message));
}
