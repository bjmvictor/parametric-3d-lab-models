// Funções comuns dos scripts. Precisam do código do app em APP_DIR (padrão: ./app).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MODELS_DIR = path.join(ROOT, 'models');
const APP = path.resolve(process.env.APP_DIR || path.join(ROOT, 'app'));

// o app busca as fontes dele por URL relativa; aqui elas vêm do disco (as do Google Fonts, da internet)
const net = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  if (/^https:/.test(u)) return net(u, o);
  if (!/^\/fonts\/[a-z0-9-]+\.ttf$/.test(u)) throw new Error(`endereço inesperado: ${u}`);
  const b = fs.readFileSync(path.join(APP, 'public', u));
  return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
};
const load = (f) => import(pathToFileURL(path.join(APP, f)));
export const schema = await load('src/community/schema.js');
const { getManifold, indexed } = await load('src/core/mesh.js');
const { loadFont } = await load('src/core/fonts.js');
export const appVersion = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8')).version;

export const readJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const writeJSON = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
export const listIds = () => fs.readdirSync(MODELS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

const TEXTS = ['Ana', 'Maximiliano', 'João Ç', ''];
const MAX_SIZE = 250, MAX_MS = 10000;

/** Arestas que não têm exatamente duas faces. */
function openEdges(g) {
  const idx = g.index.array, edges = new Map();
  for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = idx[i + k], b = idx[i + ((k + 1) % 3)], key = a < b ? `${a}_${b}` : `${b}_${a}`;
    edges.set(key, (edges.get(key) || 0) + 1);
  }
  let n = 0;
  for (const c of edges.values()) if (c !== 2) n++;
  return n;
}

/** Quantos corpos separados as peças formam juntas. */
async function bodies(geoms) {
  const M = await getManifold();
  const solids = geoms.map((g) => {
    const mesh = new M.Mesh({ numProp: 3, vertProperties: new Float32Array(g.attributes.position.array), triVerts: new Uint32Array(g.index.array) });
    mesh.merge();
    return new M.Manifold(mesh);
  });
  return M.Manifold.union(solids).decompose().filter((m) => m.volume() > 0.01).length;
}

/** Gera a peça e mede. `error` vem preenchido se não deu certo. */
async function measure(model, params) {
  try {
    const t0 = performance.now();
    const res = await model.build(params);
    const ms = performance.now() - t0;
    const parts = (Array.isArray(res) ? res : res.parts).filter((p) => p.geometry?.attributes.position.count);
    if (!parts.length) return { error: 'não gerou nenhuma peça' };
    const geoms = parts.map((p) => indexed(p.geometry));
    const open = geoms.reduce((s, g) => s + openEdges(g), 0);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const g of geoms) {
      const a = g.attributes.position.array;
      for (let i = 0; i < a.length; i++) { lo[i % 3] = Math.min(lo[i % 3], a[i]); hi[i % 3] = Math.max(hi[i % 3], a[i]); }
    }
    // peças soltas (clickers, capinhas): a capa mostra como ficam, com a face para cima
    const shown = res.pieces && res.display ? { parts: res.display, geoms: res.display.map((p) => indexed(p.geometry)) } : { parts, geoms };
    // quantos corpos o modelo deve ter: o spinner tem duas peças soltas de propósito (moldura e disco)
    const expected = res.pieces ?? (model.id === 'spinner' ? 2 : 1);
    return { ms, open, size: hi.map((v, i) => v - lo[i]), bodies: await bodies(geoms), expected, ...shown };
  } catch (e) { return { error: e.message }; }
}

/** Testes de geometria de um preset já conferido. */
export async function testPreset(model, params) {
  const errors = [], warnings = [];
  // marca de terceiros; o furo redondo só mostra a logo do próprio aparelho
  if (model.id === 'phone-case' && params.brand === 'apple' && !['none', 'hole'].includes(params.logo)) errors.push('a logo da Apple é marca de terceiros: em "Extras", use "Nenhum" ou "Furo redondo"');
  for (const f of model.groups.flatMap((g) => g.fields)) {
    if (f.type !== 'font') continue;
    try { await loadFont(params[f.key]); } catch { errors.push(`não foi possível carregar a fonte "${params[f.key]}"`); }
  }
  if (errors.length) return { errors, warnings };
  const main = await measure(model, params);
  if (main.error) return { errors: [`o modelo não pôde ser gerado: ${main.error}`], warnings };
  if (main.open) errors.push(`a malha tem ${main.open} arestas abertas`);
  if (main.bodies !== main.expected) errors.push(`o modelo tem partes soltas (${main.bodies} corpos em vez de ${main.expected})`);
  if (main.size.some((v) => v > MAX_SIZE)) errors.push(`o modelo passa de ${MAX_SIZE} mm: ${main.size.map((v) => v.toFixed(0)).join(' × ')} mm`);
  if (main.ms > MAX_MS) errors.push('o modelo demora mais de 10 s para ser gerado');
  for (const text of TEXTS) {
    const r = await measure(model, { ...params, text });
    const what = text ? `com o texto "${text}"` : 'com o texto vazio';
    if (r.error) { if (text) errors.push(`${what}: ${r.error}`); } // sem texto, alguns modelos não têm o que gerar
    else if (r.open) errors.push(`${what}: a malha tem ${r.open} arestas abertas`);
    else if (r.bodies > r.expected) warnings.push(`${what}: fica com partes soltas`);
  }
  return { errors, warnings, main };
}

/* ---------- capa ---------- */
const W = 480, H = 320, SS = 2; // SS: suavização

/** Desenha as peças em perspectiva isométrica, com sombreamento simples. @returns {Buffer} PNG */
export function cover({ parts, geoms }) {
  const w = W * SS, h = H * SS, z = new Float32Array(w * h).fill(-Infinity), rgb = new Float32Array(w * h * 3), hit = new Uint8Array(w * h);
  const c = Math.cos(0.75), s = Math.sin(0.75); // inclinação da câmera
  const view = (x, y, zz) => [x, y * c + zz * s, zz * c - y * s];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const pts = geoms.map((g) => {
    const a = g.attributes.position.array, out = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) {
      const [x, y, d] = view(a[i], a[i + 1], a[i + 2]);
      out[i] = x; out[i + 1] = y; out[i + 2] = d;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return out;
  });
  const k = Math.min(w * 0.88 / (x1 - x0), h * 0.88 / (y1 - y0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const light = [-0.35, 0.5, 0.79];
  pts.forEach((p, n) => {
    const col = [1, 3, 5].map((i) => parseInt(parts[n].color.slice(i, i + 2), 16));
    const idx = geoms[n].index.array;
    for (let i = 0; i < p.length; i += 3) { p[i] = (p[i] - cx) * k + w / 2; p[i + 1] = (p[i + 1] - cy) * k + h / 2; p[i + 2] *= k; }
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, d] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
      if (nz <= 0 || !len) continue; // de costas para a câmera
      const lum = 0.5 + 0.5 * Math.max(0, (nx * light[0] + ny * light[1] + nz * light[2]) / len);
      const bx0 = Math.max(0, Math.floor(Math.min(p[a], p[b], p[d]))), bx1 = Math.min(w - 1, Math.ceil(Math.max(p[a], p[b], p[d])));
      const by0 = Math.max(0, Math.floor(Math.min(p[a + 1], p[b + 1], p[d + 1]))), by1 = Math.min(h - 1, Math.ceil(Math.max(p[a + 1], p[b + 1], p[d + 1])));
      for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
        const px = x + 0.5 - p[a], py = y + 0.5 - p[a + 1];
        const e1 = (px * vy - py * vx) / nz, e2 = (ux * py - uy * px) / nz;
        if (e1 < 0 || e2 < 0 || e1 + e2 > 1) continue;
        const depth = p[a + 2] + e1 * uz + e2 * vz, o = y * w + x;
        if (depth <= z[o]) continue;
        z[o] = depth; hit[o] = 1;
        for (let q = 0; q < 3; q++) rgb[o * 3 + q] = col[q] * lum;
      }
    }
  });
  // reduz e grava de baixo para cima (Y da peça cresce para cima; na imagem, para baixo)
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0; const m = [0, 0, 0];
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
      const o = (h - 1 - (y * SS + j)) * w + x * SS + i;
      if (hit[o]) { n++; for (let q = 0; q < 3; q++) m[q] += rgb[o * 3 + q]; }
    }
    const o = y * (W * 4 + 1) + 1 + x * 4;
    if (n) for (let q = 0; q < 3; q++) raw[o + q] = Math.min(255, m[q] / n);
    raw[o + 3] = (n / (SS * SS)) * 255;
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
