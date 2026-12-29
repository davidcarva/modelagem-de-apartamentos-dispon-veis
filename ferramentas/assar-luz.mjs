// Calcula a iluminação do apartamento (traçado de caminhos) e grava em imoveis/<slug>/luz.bin
// Uso: npm install && npm run assar -- horto 128      (slug, amostras por ponto)
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { BufferGeometry, BufferAttribute, Ray, Vector3, DoubleSide, Color } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { montarCena } from '../publico/nucleo/montagem.js';
import { MAT } from '../publico/nucleo/materiais.js';

export const ESCALA = 6; // valor máximo guardado; guardado como raiz quadrada em 8 bits
if (isMainThread) {
  const slug = process.argv[2] || 'horto', spp = +(process.argv[3] || 96), n = Math.max(1, cpus().length);
  const url = new URL(`../imoveis/${slug}/`, import.meta.url), planta = JSON.parse(readFileSync(new URL('planta.json', url)));
  const cena = montarCena(planta), [W, H] = cena.mapa, partes = [];
  const nv = c => cena.lotes.filter(c).reduce((s, l) => s + l.pos.length / 3, 0), todos = nv(() => true);
  console.log(`${cena.faces.length} faces, mapa ${W}x${H}, ${todos} vértices, ${spp} amostras, ${n} núcleos`);
  // terceiro argumento 'vazio': recalcula só a versão sem nada e aproveita o resto do luz.bin (serve quando a geometria não mudou)
  const so = process.argv[4] === 'vazio'; if (so) { const b = readFileSync(new URL('luz.bin', url)), k = b.readUInt32LE(0), c = JSON.parse(b.subarray(4, 4 + k)); if (c.mapa[0] !== W || c.mapa[1] !== H || c.partes[1] !== todos * 3) throw Error('A geometria mudou: rode sem o argumento vazio.'); let o = 4 + k; for (const p of c.partes.slice(0, 4)) { partes.push(Buffer.from(b.subarray(o, o + p))); o += p; } }
  const t0 = Date.now();
  for (const vazio of so ? [2] : [0, 1, 2]) { // 0 mobiliado, 1 só planejados, 2 tudo vazio
    const mapa = new Float32Array(W * H * 3), dire = new Float32Array(W * H * 3), vert = new Float32Array(todos * 3); let feito = 0;
    await Promise.all([...Array(n).keys()].map(k => new Promise((ok, erro) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { planta: JSON.parse(readFileSync(new URL('planta.json', url))), vazio, spp, k, n } });
      w.on('message', m => { if (m.p) { if (++feito % n) return; process.stdout.write(`${["mobiliado", "planejados", "vazio"][vazio]} ${feito / n * 10}%  ${((Date.now() - t0) / 1000).toFixed(0)}s\n`); return; } for (let i = 0; i < m.mapa.length; i++) { mapa[i] += m.mapa[i]; dire[i] += m.dire[i]; } for (let i = 0; i < m.vert.length; i++) vert[i] += m.vert[i]; ok(); }); w.on('error', erro);
    })));
    limpar(cena.faces, mapa, W); limpar(cena.faces, mapa, W); for (let i = 0; i < mapa.length; i++) mapa[i] += dire[i]; suavizar(cena.faces, mapa, W); alisar(cena.lotes, vert);
    partes.push(quant(mapa)); if (!vazio) partes.push(quant(vert)); else if (vazio === 1) { const o = []; let i = 0; for (const l of cena.lotes) { const m = l.pos.length; if (l.camada !== 'movel') for (let q = 0; q < m; q++) o.push(vert[i + q]); i += m; } partes.push(quant(o)); }
    console.log('');
  }
  const cab = Buffer.from(JSON.stringify({ v: 1, escala: ESCALA, mapa: [W, H], partes: partes.map(p => p.length) })); const t = Buffer.alloc(4); t.writeUInt32LE(cab.length);
  writeFileSync(new URL('luz.bin', url), Buffer.concat([t, cab, ...partes])); console.log('gravado luz.bin', partes.map(p => p.length));
} else trabalhar(workerData);

function quant(a) { const b = Buffer.alloc(a.length); for (let i = 0; i < a.length; i++) b[i] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, a[i]) / ESCALA))); return b; }
function limpar(faces, m, W) { // tira o granulado da luz indireta sem borrar os cantos
  const L = (q) => m[q] + m[q + 1] + m[q + 2]; for (const f of faces) { const [x0, y0, w, h] = f.lm, c = new Float32Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q0 = ((y0 + y) * W + x0 + x) * 3, l0 = L(q0); let s = 0, a = 0, b = 0, d = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = ((y0 + Y) * W + x0 + X) * 3, r = (L(q) - l0) / (l0 + .05), k = Math.exp(-(i * i + j * j) / 7 - r * r * 9); s += k; a += m[q] * k; b += m[q + 1] * k; d += m[q + 2] * k; } const o = (y * w + x) * 3; c[o] = a / s; c[o + 1] = b / s; c[o + 2] = d / s; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let e = 0; e < 3; e++) m[((y0 + y) * W + x0 + x) * 3 + e] = c[(y * w + x) * 3 + e]; }
}
function suavizar(faces, m, W) { // média ponderada 3x3 dentro de cada face e borda repetida
  for (const f of faces) {
    const [x0, y0, w, h] = f.lm, c = new Float32Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; const a = [0, 0, 0]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = (2 - Math.abs(i)) * (2 - Math.abs(j)) + (i || j ? 0 : 2), q = ((y0 + Y) * W + x0 + X) * 3; if (m[q] < 0) continue; for (let e = 0; e < 3; e++) a[e] += m[q + e] * k; s += k; } for (let e = 0; e < 3; e++) c[(y * w + x) * 3 + e] = s ? a[e] / s : 0; }
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) { const X = Math.min(w - 1, Math.max(0, x)), Y = Math.min(h - 1, Math.max(0, y)); for (let e = 0; e < 3; e++) m[((y0 + y) * W + x0 + x) * 3 + e] = c[(Y * w + X) * 3 + e]; }
  }
}
function alisar(lotes, v) { let i0 = 0; for (const l of lotes) { const n = l.pos.length / 3, s = new Float32Array(n * 3), k = new Float32Array(n); for (let t = 0; t < l.idx.length; t += 3) for (let a = 0; a < 3; a++) for (let b = 1; b < 3; b++) { const p = l.idx[t + a], q = l.idx[t + (a + b) % 3]; k[p]++; for (let e = 0; e < 3; e++) s[p * 3 + e] += v[(i0 + q) * 3 + e]; } for (let p = 0; p < n; p++) if (k[p]) for (let e = 0; e < 3; e++) v[(i0 + p) * 3 + e] = .55 * v[(i0 + p) * 3 + e] + .45 * s[p * 3 + e] / k[p]; i0 += n; } }

function trabalhar({ planta, vazio, spp, k, n }) {
  const cena = montarCena(planta), [W, H] = cena.mapa, salas = [...planta.comodos.map(c => c.id), 'fora'], nomes = Object.keys(MAT);
  const alb = nomes.map(m => { const c = new Color(MAT[m].cor); return [c.r, c.g, c.b].map(v => MAT[m].met ? v * .8 : v); }), dupla = nomes.map(m => !!MAT[m].dupla);
  const pos = [], idx = [], vm = [], vs = [], oculto = m => MAT[m].vidro || MAT[m].opac || MAT[m].emite;
  for (const f of cena.faces) { for (const [s, t] of f.tri) { idx.push(pos.length / 3); pos.push(...f.o.map((o, i) => o + f.u[i] * s + f.v[i] * t)); vm.push(nomes.indexOf(f.mat)); vs.push(salas.indexOf(f.sala)); } }
  for (const l of cena.lotes) { if (oculto(l.mat) || (vazio && l.camada === 'movel') || (vazio === 2 && l.camada !== 'obra')) continue; const b = pos.length / 3; for (const p of l.pos) pos.push(p); for (let i = 0; i < l.pos.length / 3; i++) { vm.push(nomes.indexOf(l.mat)); vs.push(salas.indexOf(l.sala)); } for (const i of l.idx) idx.push(b + i); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
  const bvh = new MeshBVH(g, { maxLeafSize: 6 }), ray = new Ray(), O = ray.origin, D = ray.direction;
  const S = new Vector3(...planta.sol).normalize(), SOL = [3.1, 2.75, 2.25];
  const lamp = salas.map(id => { const c = planta.comodos.find(c => c.id === id); return c ? c.luzes : []; });
  let sem = 1234567 + k * 7919 + vazio * 99; const R = () => { sem |= 0; sem = sem + 0x6D2B79F5 | 0; let t = Math.imul(sem ^ sem >>> 15, 1 | sem); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tiro = (ox, oy, oz, dx, dy, dz, max) => { O.set(ox, oy, oz); D.set(dx, dy, dz); return bvh.raycastFirst(ray, DoubleSide, 0, max); };
  // quais cômodos recebem sol direto
  const temSol = salas.map((id, i) => { const c = planta.comodos[i]; if (!c) return true; const xs = c.pol.map(p => p[0]), zs = c.pol.map(p => p[1]); for (let q = 0; q < 4000; q++) { const x = Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + R() * (Math.max(...zs) - Math.min(...zs)); if (!tiro(x, .02 + R() * 2, z, S.x, S.y, S.z, 60)) return true; } return false; });
  const ceu = (d, o) => { if (d[1] > 0) { const t = Math.sqrt(d[1]); o[0] = 2.9 - 1.2 * t; o[1] = 2.95 - 1.05 * t; o[2] = 3.0 - .75 * t; } else { const t = Math.min(1, -d[1] * 3); o[0] = 2.2 - 1.3 * t; o[1] = 2.2 - 1.35 * t; o[2] = 2.2 - 1.45 * t; } };
  const c3 = [0, 0, 0];
  function direta(x, y, z, nx, ny, nz, s, o) { // luz direta (já dividida por pi)
    o[0] = o[1] = o[2] = 0;
    if (temSol[s]) { let sx = S.x + (R() - .5) * .16, sy = S.y + (R() - .5) * .16, sz = S.z + (R() - .5) * .16; const c = nx * sx + ny * sy + nz * sz; if (c > 0 && !tiro(x, y, z, sx, sy, sz, 60)) for (let e = 0; e < 3; e++) o[e] += SOL[e] * c; }
    const L = lamp[s]; if (L && L.length) { const l = L[Math.floor(R() * L.length)]; let dx = l[0] + (R() - .5) * .5 - x, dy = l[1] + (R() - .5) * .12 - y, dz = l[2] + (R() - .5) * .5 - z; const d2 = Math.max(.35, dx * dx + dy * dy + dz * dz), d = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= d; dy /= d; dz /= d; const c = nx * dx + ny * dy + nz * dz; if (c > 0 && !tiro(x, y, z, dx, dy, dz, d)) { const i = l[3] * .78 * L.length * c / d2; o[0] += i; o[1] += i * .94; o[2] += i * .84; } }
  }
  const dir = [0, 0, 0]; const cos = (nx, ny, nz) => { const a = 2 * Math.PI * R(), z = 1 - 2 * R(), r = Math.sqrt(1 - z * z); let x = nx + r * Math.cos(a) * .9999, y = ny + r * Math.sin(a) * .9999, w = nz + z * .9999; const L = Math.hypot(x, y, w) || 1; dir[0] = x / L; dir[1] = y / L; dir[2] = w / L; };
  const res = [0, 0, 0], dr = [0, 0, 0];
  function ponto(px, py, pz, nx, ny, nz, s, am, du) {
    let r = 0, g0 = 0, b = 0; dr[0] = dr[1] = dr[2] = 0;
    for (let q = 0; q < am; q++) {
      const f = du && R() < .5 ? -1 : 1; let X = nx * f, Y = ny * f, Z = nz * f, x = px + X * .003, y = py + Y * .003, z = pz + Z * .003, sl = s, t0 = 1, t1 = 1, t2 = 1;
      direta(x, y, z, X, Y, Z, sl, c3); dr[0] += c3[0] / am; dr[1] += c3[1] / am; dr[2] += c3[2] / am;
      for (let i = 0; i < 4; i++) {
        cos(X, Y, Z); const h = tiro(x, y, z, dir[0], dir[1], dir[2], 80); if (!h) { ceu(dir, c3); r += t0 * c3[0]; g0 += t1 * c3[1]; b += t2 * c3[2]; break; }
        const v = h.face.a, m = vm[v]; let a = h.face.normal.x, c = h.face.normal.y, d = h.face.normal.z; if (a * dir[0] + c * dir[1] + d * dir[2] > 0) { if (!dupla[m]) break; a = -a; c = -c; d = -d; }
        const A = alb[m]; t0 *= A[0]; t1 *= A[1]; t2 *= A[2]; X = a; Y = c; Z = d; x = h.point.x + X * .003; y = h.point.y + Y * .003; z = h.point.z + Z * .003; sl = vs[v];
        direta(x, y, z, X, Y, Z, sl, c3); r += Math.min(3, t0 * c3[0]); g0 += Math.min(3, t1 * c3[1]); b += Math.min(3, t2 * c3[2]);
      }
    } res[0] = r / am; res[1] = g0 / am; res[2] = b / am;
  }
  const mapa = new Float32Array(W * H * 3), dire = new Float32Array(W * H * 3), T = []; for (const f of cena.faces) { const [x0, y0, w, h] = f.lm; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) T.push([f, x, y, ((y0 + y) * W + x0 + x) * 3]); }
  let nv = 0; for (const l of cena.lotes) nv += l.pos.length / 3; const vert = new Float32Array(nv * 3), total = T.length + nv; let cont = 0, pc = 0;
  const anda = () => { cont += n; if (cont / total * 100 >= pc + 10) { pc += 10; parentPort.postMessage({ p: pc }); } };
  for (let i = k; i < T.length; i += n) { const [f, x, y, q] = T[i], s = (x + .5) / f.lm[2] * f.w, t = (y + .5) / f.lm[3] * f.h, N = [f.u[1] * f.v[2] - f.u[2] * f.v[1], f.u[2] * f.v[0] - f.u[0] * f.v[2], f.u[0] * f.v[1] - f.u[1] * f.v[0]]; ponto(f.o[0] + f.u[0] * s + f.v[0] * t, f.o[1] + f.u[1] * s + f.v[1] * t, f.o[2] + f.u[2] * s + f.v[2] * t, ...N, salas.indexOf(f.sala), spp, false); mapa[q] = res[0]; mapa[q + 1] = res[1]; mapa[q + 2] = res[2]; dire[q] = dr[0]; dire[q + 1] = dr[1]; dire[q + 2] = dr[2]; anda(); }
  let j = 0; for (const l of cena.lotes) { const m = l.pos.length / 3, pula = vazio === 2 || (vazio && l.camada === 'movel'), s = salas.indexOf(l.sala), du = MAT[l.mat].dupla; for (let i = 0; i < m; i++, j++) { if (j % n !== k) continue; if (!pula && !MAT[l.mat].vidro) { const a = i * 3; ponto(l.pos[a], l.pos[a + 1], l.pos[a + 2], l.nor[a], l.nor[a + 1], l.nor[a + 2], s, Math.ceil(spp * .75), du); vert[j * 3] = res[0] + dr[0]; vert[j * 3 + 1] = res[1] + dr[1]; vert[j * 3 + 2] = res[2] + dr[2]; } anda(); } }
  parentPort.postMessage({ mapa, dire, vert }, [mapa.buffer, dire.buffer, vert.buffer]);
}
