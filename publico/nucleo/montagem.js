// Junta estrutura + esquadrias + móveis em listas de geometria. Usado pelo navegador e pelo cálculo de luz.
import { montarEstrutura, salaPerto } from './estrutura.js';
import { Construtor } from './construtor.js';
import { MOVEIS } from './moveis.js';

export function montarCena(planta) {
  const est = montarEstrutura(planta), b = new Construtor();
  b.camada = 'obra';
  for (const c of planta.comodos) { b.sala = c.id; c._arestas.forEach((ar, i) => { if (ar.guarda) guarda(b, c._pol[i], c._pol[(i + 1) % c._pol.length], c.altura || planta.pe_direito); }); rodape(b, c, planta); }
  for (const v of planta.vaos) { b.sala = salaPerto(planta, (v.x[0] + v.x[1]) / 2, (v.z[0] + v.z[1]) / 2); esquadria(b, v); }
  planta.moveis.forEach((m, k) => {
    const f = MOVEIS[m.t]; if (!f) throw new Error('Móvel desconhecido na planta: ' + m.t);
    b.sala = m.s; b.camada = f.fixo ? 'fixo' : 'movel'; b.colide = true; if (['lanterna', 'plafon', 'plafon_redondo', 'ventilador', 'pendente_franja'].includes(m.t)) b.camada = 'teto';
    const y0 = m.y || 0; b.local(m.x, m.t === 'luminaria_mesa' ? y0 : 0, m.z, m.r || 0); b.item = k; const antes = new Map([...b.lotes].map(([c, l]) => [c, l.idx.length])); f(b, m);
    for (const [c, l] of b.lotes) { const i0 = antes.get(c) || 0; if (l.idx.length > i0) l.itens.push([k, i0, l.idx.length]); }
  });
  return { faces: est.faces, mapa: est.mapa, lotes: [...b.lotes.values()], colisoes: b.colisoes };
}

function guarda(b, p, q, h) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ang = Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180 / Math.PI;
  b.local((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, ang); const z = -.05;
  b.caixa('granito', 0, .66, z, L + .06, .03, .19, { r: .006 }); b.caixa('granito', 0, 0, .008, L, .09, .016, { bate: false });
  b.caixa('aluminio_preto', 0, .69, z, L, .035, .06, { bate: false }); b.caixa('aluminio_preto', 0, .95, z, L + .04, .1, .1, { r: .01, bate: false }); b.caixa('aluminio_preto', 0, h - .09, z, L + .04, .09, .09, { bate: false });
  const n = Math.max(1, Math.round(L / 1.25)); for (let i = 0; i <= n; i++) b.caixa('aluminio_preto', -L / 2 + L * i / n, .69, z, .04, .28, .05, { bate: false });
  b.caixa('vidro', 0, .72, z, L, .24, .006, { bate: false, r: .001 }); const k = Math.max(1, Math.round(L / .72));
  for (let i = 0; i < k; i++) b.caixa('vidro', -L / 2 + L * (i + .5) / k, 1.05, z + (i % 2) * .004, L / k - .006, h - 1.14, .008, { bate: false, r: .001 });
  for (const s of [-1, 1]) b.caixa('aluminio_preto', s * L / 2, .69, z, .045, h - .69, .06, { bate: false });
}
function rodape(b, c, planta) {
  if (!/pintura|cinza/.test(c.parede)) return; b.colide = false;
  c._pol.forEach((p, i) => {
    const q = c._pol[(i + 1) % c._pol.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], V = [[0, 0]];
    for (const v of planta.vaos) { if (v.y[0] > 0) continue; const ex = Math.abs(d[0]) > .5, a = ex ? v.x : v.z, e = ex ? v.z : v.x, cte = ex ? p[1] : p[0]; if (cte < e[0] - .02 || cte > e[1] + .02) continue; const s = [(a[0] - (ex ? p[0] : p[1])) * (ex ? d[0] : d[1]), (a[1] - (ex ? p[0] : p[1])) * (ex ? d[0] : d[1])].sort((m, n) => m - n); if (s[1] > 0 && s[0] < L) V.push([s[0] - .05, s[1] + .05]); }
    V.push([L, L]); V.sort((m, n) => m[0] - n[0]); b.local(p[0], 0, p[1], Math.atan2(-d[1], d[0]) * 180 / Math.PI);
    for (let k = 0; k < V.length - 1; k++) { const a = V[k][1], e = V[k + 1][0]; if (e - a > .05) b.caixa('laca', (a + e) / 2, 0, .006, e - a, .07, .012, { bate: false }); }
  }); b.colide = true;
}
function esquadria(b, v) {
  const W = v.x[1] - v.x[0], D = v.z[1] - v.z[0], ex = W > D, l = ex ? W : D, e = ex ? D : W, [y0, y1] = v.y, h = y1 - y0;
  // eixo local: +x ao longo do vão (x ou z crescente), +z atravessando
  b.local((v.x[0] + v.x[1]) / 2, 0, (v.z[0] + v.z[1]) / 2, ex ? 0 : -90); const A = 'aluminio_preto', sz = ex ? 1 : -1;
  if (v.mat) { for (const q of [-1, 1]) { const z = q * (e / 2 + .005), k = .035; for (const s of [-1, 1]) b.caixa(v.mat, s * (l / 2 + k / 2), y0, z, k, h + k, .014, { bate: false }); b.caixa(v.mat, 0, y1, z, l, k, .014, { bate: false }); } if (!v.janela && !v.porta && !v.correr) return; } // vão aberto com moldura de pedra
  if (v.correr) {
    for (const s of [-1, 1]) b.caixa(A, s * (l / 2 - .02), 0, 0, .04, h, e + .02, { bate: false }); b.caixa(A, 0, y1 - .05, 0, l, .05, e + .02, { bate: false }); b.colide = true;
    const n = v.correr.folhas, w = l / n; // metade das folhas recolhidas sobre as outras
    const fixas = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) { const k = i % fixas, x = v.correr.abre * (-l / 2 + w * (k + .5)), z = i < fixas ? -.03 : .03; b.caixa('vidro', x, .04, z, w, h - .09, .008, { r: .001 }); for (const s of [-1, 1]) b.caixa(A, x + s * (w / 2 - .02), .02, z, .04, h - .06, .03, { bate: false }); b.caixa(A, x, .01, z, w, .05, .03, { bate: false }); }
  } else if (v.janela) {
    for (const s of [-1, 1]) b.caixa(A, s * (l / 2 - .02), y0, 0, .04, h, .06, { bate: false }); for (const y of [y0, y1 - .04]) b.caixa(A, 0, y, 0, l, .04, .06, { bate: false }); b.caixa(A, 0, y0 + h * .62, 0, l, .03, .04, { bate: false }); b.caixa('vidro', 0, y0, 0, l, h, .006, { bate: false, r: .001 }); b.caixa('granito', 0, y0 - .025, 0, l + .06, .025, e + .06, { bate: false });
  } else {
    if (v.porta) for (const s of [-1, 1]) { for (const q of [-1, 1]) b.caixa('laca', s * (l / 2 + .03), 0, q * (e / 2 + .006), .065, h + .06, .016, { bate: false }); b.caixa('laca', 0, y1, s * (e / 2 + .006), l, .06, .016, { bate: false }); }
    if (v.porta) {
      const P = v.porta, c = l - .02;
      if (P.fechada) { const z = P.z || 0; b.caixa('laca', 0, .01, z, c, h - .02, .04); for (const s of [-1, 1]) for (const [y, a] of [[.2, .7], [1.05, .85]]) b.caixa('laca', 0, y, z + s * .02, c - .28, a, .012, { r: .005, bate: false }); macaneta(b, -P.dobradica * (c / 2 - .07) , 1.0, z + .02 * sz, sz); macaneta(b, -P.dobradica * (c / 2 - .07), 1.0, z - .02 * sz, -sz); }
      else { const x = P.dobradica * (l / 2 - .022), para = P.para * (ex ? 1 : -1), z = para * (e / 2 + c / 2); b.caixa('laca', x, .01, z, .036, h - .03, c, { vert: true }); for (const s of [-1, 1]) b.tubo('cromado', [[x + s * .018, 1.02, para * (e / 2 + c - .07)], [x + s * .06, 1.02, para * (e / 2 + c - .07)], [x + s * .06, 1.02, para * (e / 2 + c - .18)]], .009, { seg: 7 }); }
    }
  }
}
function macaneta(b, x, y, z, s) { b.caixa('ferro', x, y - .1, z, .045, .2, .012 * 1, { bate: false }); b.tubo('ferro', [[x, y, z], [x, y, z + s * .05], [x + (x > 0 ? -.11 : .11), y, z + s * .05]], .01, { seg: 7 }); }
