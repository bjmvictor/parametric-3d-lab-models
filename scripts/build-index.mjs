// Monta o site da biblioteca em site/: models/ e o index.json que o app lê. Não depende do app.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'models'), out = path.join(root, 'site');
const read = (id, f) => JSON.parse(fs.readFileSync(path.join(src, id, f), 'utf8'));
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'models'), { recursive: true });

const models = [];
for (const d of fs.readdirSync(src, { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  fs.cpSync(path.join(src, d.name), path.join(out, 'models', d.name), { recursive: true });
  const { schema, ...info } = read(d.name, 'info.json');
  models.push({ ...info, model: read(d.name, 'preset.json').model });
}
models.sort((a, b) => a.id.localeCompare(b.id));
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ schema: 1, models }));
fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><meta charset="utf-8"><title>Parametric 3D Lab</title><meta http-equiv="refresh" content="0;url=https://bjmvictor.github.io/parametric-3d-lab/">\n');
console.log(`${models.length} modelos`);
