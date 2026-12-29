// Paredes, pisos, tetos e vãos gerados a partir da planta (planta.json).
// Cada face vira um retângulo no mapa de luz: { o, u, v, w, h, tri, mat, sala, tipo }
import { ShapeUtils, Vector2 } from 'three';

export const areaPol = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
export function dentro(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; }

export function montarEstrutura(planta) {
  const F = [], H = planta.pe_direito;
  const face = (o, u, v, w, h, tri, mat, sala, tipo) => { if (w > 1e-3 && h > 1e-3) F.push({ o, u, v, w, h, tri: tri || [[0, 0], [w, 0], [w, h], [0, 0], [w, h], [0, h]], mat, sala, tipo }); };
  for (const c of planta.comodos) {
    // normaliza o sentido para que o interior fique à direita de cada aresta
    c._pol = c.pol.map(p => p.slice()); const inv = areaPol(c._pol) < 0; if (inv) c._pol.reverse();
    const n = c._pol.length, h = c.altura || H; c._arestas = [];
    for (let i = 0; i < n; i++) { const orig = inv ? (n - 2 - i + n) % n : i; c._arestas.push((c.arestas || {})[orig] || {}); }
    const xs = c._pol.map(p => p[0]), zs = c._pol.map(p => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), W = Math.max(...xs) - x0, D = Math.max(...zs) - z0;
    const T = ShapeUtils.triangulateShape(c._pol.map(p => new Vector2(p[0], p[1])), []);
    const orienta = (t, s) => { const [a, b, d] = t; return ((b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1])) * s > 0 ? [a, b, d] : [a, d, b]; };
    // piso: u=+x, v=-z (normal para cima) — t medido a partir de z máximo
    face([x0, 0, z0 + D], [1, 0, 0], [0, 0, -1], W, D, T.flatMap(t => orienta(t.map(i => [c._pol[i][0] - x0, z0 + D - c._pol[i][1]]), 1)), c.piso, c.id, 'piso');
    face([x0, h, z0], [1, 0, 0], [0, 0, 1], W, D, T.flatMap(t => orienta(t.map(i => [c._pol[i][0] - x0, c._pol[i][1] - z0]), 1)), c.teto || 'teto', c.id, 'teto');
    for (let i = 0; i < n; i++) {
      const p = c._pol[i], q = c._pol[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], ar = c._arestas[i], mat = ar.mat || c.parede;
      if (ar.guarda) {
        face([p[0], 0, p[1]], [d[0], 0, d[1]], [0, 1, 0], L, .66, null, 'pintura', c.id, 'parede');
        const e = .12, k = [d[1] * e, -d[0] * e]; face([q[0] + k[0], -.35, q[1] + k[1]], [-d[0], 0, -d[1]], [0, 1, 0], L, 1.01, null, 'pastilha_azul', c.id, 'fora');
        continue;
      }
      // recorta os vãos que atravessam esta aresta
      const V = [];
      for (const v of planta.vaos) {
        const ex = Math.abs(d[0]) > .99, [a0, a1] = ex ? v.x : v.z, [b0, b1] = ex ? v.z : v.x, cte = ex ? p[1] : p[0], ini = ex ? p[0] : p[1], s = ex ? d[0] : d[1];
        if (Math.abs(d[0]) < .99 && Math.abs(d[1]) < .99) continue;
        if (cte < b0 - .02 || cte > b1 + .02 || Math.abs(a1 - a0) < .3 && !v.janela) continue;
        let s0 = (a0 - ini) * s, s1 = (a1 - ini) * s; if (s0 > s1) [s0, s1] = [s1, s0]; s0 = Math.max(0, s0); s1 = Math.min(L, s1); if (s1 - s0 > .05) V.push([s0, s1, v.y[0], Math.min(h, v.y[1])]);
      }
      const S = [...new Set([0, L, ...V.flatMap(v => [v[0], v[1]])])].sort((a, b) => a - b), tri = [];
      for (let k = 0; k < S.length - 1; k++) {
        const m = (S[k] + S[k + 1]) / 2, furos = V.filter(v => v[0] < m && v[1] > m).sort((a, b) => a[2] - b[2]); let y = 0;
        const q4 = (a, b) => { if (b - a > 1e-3) tri.push([S[k], a], [S[k + 1], a], [S[k + 1], b], [S[k], a], [S[k + 1], b], [S[k], b]); };
        for (const f of furos) { q4(y, f[2]); y = f[3]; } q4(y, h);
      }
      face([p[0], 0, p[1]], [d[0], 0, d[1]], [0, 1, 0], L, h, tri, mat, c.id, 'parede');
    }
  }
  // espessura das paredes dentro dos vãos
  for (const v of planta.vaos) {
    const [x0, x1] = v.x, [z0, z1] = v.z, [y0, y1] = v.y, m = v.mat ? v.mat : v.correr || v.janela || v.id === 'entre-varandas' ? 'aluminio_preto' : 'pintura', W = x1 - x0, D = z1 - z0, h = y1 - y0, ex = W > D;
    const s = salaPerto(planta, (x0 + x1) / 2, (z0 + z1) / 2);
    face([x0, y0, z1], [1, 0, 0], [0, 0, -1], W, D, null, y0 > 0 || v.mat || v.correr || /b\d|bs|cozinha|lavabo|entre/.test(v.id) ? 'granito' : 'piso_bege', s, 'piso');
    face([x0, y1, z0], [1, 0, 0], [0, 0, 1], W, D, null, m, s, 'teto');
    if (ex) { face([x0, y0, z1], [0, 0, -1], [0, 1, 0], D, h, null, m, s, 'parede'); face([x1, y0, z0], [0, 0, 1], [0, 1, 0], D, h, null, m, s, 'parede'); }
    else { face([x0, y0, z0], [1, 0, 0], [0, 1, 0], W, h, null, m, s, 'parede'); face([x1, y0, z1], [-1, 0, 0], [0, 1, 0], W, h, null, m, s, 'parede'); }
  }
  for (const [a, b, y0 = -.4, y1 = 3] of planta.externas || []) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); face([a[0], y0, a[1]], [(b[0] - a[0]) / L, 0, (b[1] - a[1]) / L], [0, 1, 0], L, y1 - y0, null, 'pastilha_azul', 'fora', 'fora'); }
  // distribui as faces no mapa de luz (prateleiras)
  const den = planta.densidade || 13, larg = 1024, itens = F.map((f, i) => ({ i, w: Math.max(3, Math.ceil(f.w * den)) + 2, h: Math.max(3, Math.ceil(f.h * den)) + 2 })).sort((a, b) => b.h - a.h || a.i - b.i);
  let x = 0, y = 0, alt = 0; for (const t of itens) { if (x + t.w > larg) { x = 0; y += alt; alt = 0; } const f = F[t.i]; f.lm = [x + 1, y + 1, t.w - 2, t.h - 2]; x += t.w; alt = Math.max(alt, t.h); }
  return { faces: F, mapa: [larg, y + alt] };
}
export function salaPerto(planta, x, z) { let m = null, d = 1e9; for (const c of planta.comodos) { for (const [a, b] of [[0, 0], [.2, 0], [-.2, 0], [0, .2], [0, -.2]]) if (dentro(c.pol, x + a, z + b)) { const k = Math.hypot(a, b) + (c.altura ? .1 : 0); if (k < d) { d = k; m = c.id; } } } return m || 'sala'; }
