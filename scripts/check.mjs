// Confere todos os modelos do repositório (roda em cada pull request).
// Uso: node scripts/check.mjs [id...]
import fs from 'node:fs';
import path from 'node:path';
import { MODELS_DIR, schema, appVersion, readJSON, listIds, testPreset } from './lib.mjs';

const only = process.argv.slice(2);
const FILES = ['cover.png', 'info.json', 'preset.json'];
let failed = 0;
for (const id of listIds()) {
  if (only.length && !only.includes(id)) continue;
  const errors = [], dir = path.join(MODELS_DIR, id);
  let warnings = [];
  try {
    if (!schema.isId(id)) errors.push('nome de pasta inválido');
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const e of entries) if (!e.isFile() || !FILES.includes(e.name)) errors.push(`arquivo inesperado: ${e.name}`);
    for (const f of FILES) if (!entries.some((e) => e.name === f)) errors.push(`falta ${f}`);
    if (!errors.length) {
      const info = readJSON(path.join(dir, 'info.json')), preset = readJSON(path.join(dir, 'preset.json'));
      const png = fs.readFileSync(path.join(dir, 'cover.png'));
      if (png.length > 200 * 1024 || png.readUInt32BE(0) !== 0x89504e47) errors.push('capa inválida ou maior que 200 KB');
      if (info.id !== id) errors.push('o id não é igual ao nome da pasta');
      if (info.schema !== schema.SCHEMA || info.type !== 'preset') errors.push('schema ou type inválido');
      if (!Number.isInteger(info.version) || info.version < 1) errors.push('version inválida');
      for (const k of ['createdAt', 'updatedAt']) if (!/^\d{4}-\d\d-\d\d$/.test(info[k])) errors.push(`${k} inválida`);
      if (!/^\d+\.\d+\.\d+$/.test(info.minApp) || !schema.atLeast(appVersion, info.minApp)) errors.push('minApp inválida ou mais nova que o app');
      errors.push(...schema.checkInfo(info).errors);
      const p = schema.checkPreset(preset);
      errors.push(...p.errors);
      if (!errors.length) { const r = await testPreset(p.model, p.params); errors.push(...r.errors); warnings = r.warnings; }
    }
  } catch (e) { errors.push(e.message); }
  if (errors.length) failed++;
  console.log(`${errors.length ? 'ERRO' : 'OK  '} ${id}`, ...errors.map((e) => `\n     ${e}`), ...warnings.map((w) => `\n     aviso: ${w}`));
}
process.exit(failed ? 1 : 0);
