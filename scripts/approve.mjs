// Transforma uma issue aprovada em arquivos do modelo.
// Entrada: arquivo JSON do evento do GitHub (a issue como estava ao receber a etiqueta "aprovado").
// Saída, em out/: files/ (o que vai para o repositório), id.txt e pr.md; ou errors.md se algo não passou.
// O texto da issue é escrito por desconhecidos: aqui ele é só lido como dado.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, MODELS_DIR, schema, appVersion, readJSON, writeJSON, listIds, testPreset, cover } from './lib.mjs';

const OUT = path.join(ROOT, 'out');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const { issue } = readJSON(process.argv[2]);

/** Texto do autor em Markdown sem formatação, links nem menções. */
const plain = (s) => String(s).replace(/[\\`*_{}[\]()#+!|<>~&]/g, '\\$&').replace(/@/g, '@\u200b');
function fail(errors) {
  fs.writeFileSync(path.join(OUT, 'errors.md'), `Este envio ainda não pode ser publicado:\n\n${errors.map((e) => `- ${plain(e)}`).join('\n')}\n\nCorrija a peça no app e edite esta issue, ou faça um envio novo.\n`);
  console.log('Recusado:', errors);
  process.exit(0);
}

const body = String(issue.body || '').replace(/\r\n/g, '\n');
if ((body.match(/^- \[x\] /gim) || []).length < 3) fail(['falta marcar as três declarações']);
const block = body.match(/^```json\n([\s\S]*?)\n```$/m);
if (!block) fail(['o campo "Dados do modelo" está vazio ou foi alterado']);
let data;
try { data = JSON.parse(block[1]); } catch { fail(['o campo "Dados do modelo" não está completo']); }
if (data?.schema !== schema.SCHEMA || data.type !== 'preset') fail(['formato de envio desconhecido']);

const { info, errors } = schema.checkInfo(data);
const preset = schema.checkPreset(data.preset);
if (errors.length || preset.errors.length) fail([...errors, ...preset.errors]);
if (!info.author.url && /^[a-z0-9-]+$/i.test(issue.user?.login || '')) info.author.url = `https://github.com/${issue.user.login}`;

// correção de um modelo publicado mantém o id; modelo novo ganha um a partir do nome
const ids = listIds();
const fix = body.match(/^### Corrige um modelo já publicado\?[^\n]*\n\n([^\n]+)/m)?.[1].trim();
const today = new Date().toISOString().slice(0, 10);
let id, old = null;
if (fix && fix !== '_No response_') {
  if (!schema.isId(fix) || !ids.includes(fix)) fail([`não existe um modelo publicado com o id "${fix.slice(0, 40)}"`]);
  id = fix;
  old = readJSON(path.join(MODELS_DIR, id, 'info.json'));
} else {
  const name = info.name.pt || info.name.en || Object.values(info.name)[0];
  let base = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36).replace(/^-+|-+$/g, '');
  if (!schema.isId(base)) base = `modelo-${Number(issue.number)}`;
  id = base;
  for (let n = 2; ids.includes(id); n++) id = `${base}-${n}`;
}

const { errors: bad, warnings, main } = await testPreset(preset.model, preset.params);
if (bad.length) fail(bad);

const dir = path.join(OUT, 'files', 'models', id);
fs.mkdirSync(dir, { recursive: true });
writeJSON(path.join(dir, 'info.json'), {
  schema: schema.SCHEMA, id, type: 'preset', ...info, remixOf: old?.remixOf ?? null, version: (old?.version || 0) + 1,
  createdAt: old?.createdAt || today, updatedAt: today, minApp: appVersion,
});
writeJSON(path.join(dir, 'preset.json'), { model: preset.model.id, params: preset.params });
fs.writeFileSync(path.join(dir, 'cover.png'), cover(main));

const b64 = encodeURIComponent(Buffer.from(JSON.stringify(preset.params)).toString('base64'));
const text = Object.values(info.name)[0];
fs.writeFileSync(path.join(OUT, 'id.txt'), id);
fs.writeFileSync(path.join(OUT, 'pr.md'), `Envio #${Number(issue.number)}: **${plain(text)}**, por ${plain(info.author.name)}${old ? ` (corrige \`${id}\`, versão ${old.version + 1})` : ''}.

| | |
|---|---|
| Modelo do app | ${preset.model.name} |
| Categoria | ${info.category} |
| Licença | ${info.license} |
| Tamanho | ${main.size.map((v) => v.toFixed(1)).join(' × ')} mm |
| Link do autor | ${info.author.url ? `\`${info.author.url.replace(/[`|]/g, '')}\`` : '(nenhum)'} |

**[Abrir a peça que será publicada](https://bjmvictor.github.io/parametric-3d-lab/#${preset.model.id}/${b64})**. Os testes de malha passaram.
${warnings.length ? `\n**Avisos** (não impedem a publicação):\n${warnings.map((w) => `- ${plain(w)}`).join('\n')}\n` : ''}
Antes de aceitar:
- [ ] A capa e a peça são o que foi analisado na issue.${old ? '\n- [ ] Quem enviou a correção é o autor do modelo.' : ''}
- [ ] Não há marca, personagem nem dado pessoal, inclusive no texto da peça.

Closes #${Number(issue.number)}
`);
console.log('Pronto:', id, warnings);
