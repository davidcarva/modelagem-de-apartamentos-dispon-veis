// Biblioteca de móveis. Cada função desenha um móvel em coordenadas próprias:
// encostado na parede em z=0, frente voltada para +z, centro em x=0, chão em y=0.
// `fixo: true` = planejado/louça, continua no apartamento quando o visitante escolhe "Vazio".
const rnd = s => { const t = Math.sin(s * 127.1 + 11.7) * 43758.5453; return t - Math.floor(t); };

function puxador(b, x, y, z, h = .22, mat = 'cromado') { b.tubo(mat, [[x, y, z], [x, y, z + .028], [x, y + h, z + .028], [x, y + h, z]], .005, { seg: 6 }); }
function almofada(b, mat, x, y, z, s, o = {}) { b.caixa(mat, x, y, z, s, s, .13, { r: .06, fofo: .035, rx: o.rx ?? -14, ry: o.ry || 0, rz: o.rz || 0, bate: false, passo: .12, inteira: mat === 'almofada_preta' }); }
function portasArmario(b, mat, x0, y, z, l, a, n, o = {}) {
  const w = l / n;
  for (let i = 0; i < n; i++) {
    b.caixa(mat, x0 + w * (i + .5), y, z, w - .005, a, .018, { r: .003, bate: false, sem: ['-z'], vert: o.vert });
    const lado = o.par ? (i % 2 ? -1 : 1) : 1;
    if (o.pux) puxador(b, x0 + w * (i + .5) + lado * (w / 2 - .035), y + a * (o.puxy ?? .42), z + .009, o.pux, o.pmat);
  }
}
function cadeiraPes(b, mat, l, p, h, r = .014, ab = .03) { for (const sx of [-1, 1]) for (const sz of [0, 1]) b.tubo(mat, [[sx * (l / 2 - .03), h, sz ? p - .03 : .03], [sx * (l / 2 - .03 + ab), 0, sz ? p - .03 + ab : .03 - ab]], r, { seg: 7 }); }
function livros(b, x0, x1, y, z, h, s) { const M = ['livro_a', 'livro_b', 'livro_c', 'livro_d', 'livro_e']; let x = x0, i = s; while (x < x1 - .03) { const w = .018 + rnd(i) * .03, a = h * (.72 + rnd(i + 9) * .28); b.caixa(M[Math.floor(rnd(i + 3) * 5)], x + w / 2, y, z, w - .002, a, .14, { r: .001, bate: false, passo: 1 }); x += w; i++; } }
function folhas(b, x, y, z, n, alt, s, larg = .05) {
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + rnd(s + i) * .8, L = alt * (.65 + rnd(s + i * 3) * .5), ab = .25 + rnd(s + i * 7) * .55, c = Math.cos(a), t = Math.sin(a), w = larg * (.7 + rnd(s + i * 5) * .6);
    b.sup('folha', (u, v) => { const r = v * ab * L, h = L * (v - .55 * v * v * ab * 1.5), k = (u - .5) * w * Math.sin(Math.PI * Math.min(1, v * .92 + .08)) * 2; return [x + c * r - t * k, y + h - Math.abs(u - .5) * w * .5, z + t * r + c * k]; }, 2, 6);
  }
}

export const MOVEIS = {
  // ───────── sala
  sofa(b, o) {
    const l = o.l || 2.2, p = .92;
    b.caixa('capa_branca', 0, .06, p / 2, l, .34, p, { r: .05, passo: .2 });
    b.caixa('capa_branca', 0, .1, .13, l, .72, .26, { r: .1, passo: .2 });
    for (const s of [-1, 1]) b.caixa('capa_branca', s * (l / 2 - .1), .06, p / 2, .2, .54, p - .02, { r: .085, passo: .2 });
    const n = 3, w = (l - .4) / n;
    for (let i = 0; i < n; i++) { const x = -l / 2 + .2 + w * (i + .5); b.caixa('capa_branca', x, .38, .56, w - .01, .14, .7, { r: .055, fofo: .02, passo: .14 }); b.caixa('capa_branca', x, .47, .31, w - .02, .42, .2, { r: .085, fofo: .03, rx: -10, passo: .14, bate: false }); }
    almofada(b, 'almofada_preta', -l / 2 + .45, .5, .5, .42, { rx: -22, ry: 18 }); almofada(b, 'almofada_preta', -l / 2 + .78, .5, .52, .4, { rx: -24, ry: 8 });
    almofada(b, 'almofada_preta', l / 2 - .46, .5, .5, .42, { rx: -22, ry: -16 });
  },
  poltrona_branca(b) {
    b.caixa('capa_branca', 0, .2, .42, .78, .24, .78, { r: .08, fofo: .02, passo: .15 }); b.caixa('capa_branca', 0, .3, .12, .78, .58, .22, { r: .1, rx: -8, passo: .15 });
    for (const s of [-1, 1]) b.caixa('capa_branca', s * .36, .16, .42, .16, .44, .74, { r: .075, passo: .15 });
    b.cil('ferro', 0, .04, .42, .03, .18); for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.tubo('ferro', [[0, .06, .42], [Math.cos(a) * .28, .02, .42 + Math.sin(a) * .28]], .016, { seg: 6 }); }
    almofada(b, 'almofada_ocre', 0, .44, .33, .42, { rx: -20, rz: 6 });
  },
  estante_tv(b) {
    const M = 'mogno', l = 1.62;
    b.caixa(M, 0, 0, .27, l + .06, .08, .56, { r: .01 }); b.caixa(M, 0, .08, .27, l, .5, .52, { r: .006, sem: ['+z'] });
    b.caixa('madeira_escura', 0, .3, .5, l - .5, .26, .04, { bate: false }); b.caixa('preto', 0, .32, .515, l - .54, .22, .02, { bate: false });
    b.caixa(M, 0, .43, .5, l - .5, .018, .1, { bate: false });
    for (const s of [-1, 1]) b.caixa(M, s * (l / 2 - .13), .1, .525, .24, .46, .03, { r: .012, bate: false });
    for (const i of [-1, 0, 1]) { b.caixa(M, i * .37, .1, .525, .35, .17, .03, { r: .012, bate: false }); b.bola('dourado', i * .37, .185, .55, .014, .014, .014, { seg: 8, seg2: 5 }); }
    b.caixa(M, 0, .58, .28, l + .08, .045, .58, { r: .014 });
    b.caixa(M, 0, .62, .03, l, 1.42, .05, { sem: ['-z'] });
    for (const s of [-1, 1]) { b.caixa(M, s * (l / 2 - .06), .62, .2, .12, 1.42, .36, { r: .01 }); b.caixa(M, s * (l / 2 - .06), .66, .385, .07, 1.3, .015, { bate: false, r: .006 }); }
    for (const y of [1.5, 1.64, 1.78]) b.caixa(M, 0, y, .17, l - .24, .018, .26, { bate: false });
    b.caixa(M, 0, 1.88, .2, l, .16, .36, { r: .008 }); b.caixa(M, 0, 2.02, .22, l + .1, .05, .46, { r: .02 }); b.caixa(M, 0, 2.07, .23, l + .18, .035, .52, { r: .016 });
    b.caixa('preto', 0, .66, .2, .3, .03, .18, { bate: false }); b.caixa('preto', 0, .72, .2, 1.12, .66, .045, { r: .006, bate: false }); b.caixa('tela_preta', 0, .735, .2235, 1.09, .625, .004, { bate: false, r: .001 });
    for (let i = 0; i < 16; i++) { const y = [1.518, 1.658, 1.798][i % 3], x = -.62 + (i / 15) * 1.24, h = .05 + rnd(i) * .045; b.torno(['dourado', 'branco', 'terracota', 'ferro'][i % 4], x, y, .22, [[.018, 0], [.012, h * .4], [.02, h * .7], [0, h]], { seg: 8, bate: false }); }
    for (let i = 0; i < 3; i++) b.caixa(['preto', 'inox_escuro', 'preto'][i], -.38 + i * .36, .325, .42, .3, .07, .2, { bate: false });
  },
  caixas(b) { b.caixa('cafe', 0, 0, 0, .34, .22, .36, { r: .01 }); b.caixa('madeira_media', 0, .22, 0, .32, .18, .34, { r: .03 }); },
  mesa_orquidea(b) {
    b.torno('marmore', 0, .7, 0, [[0, 0], [.27, 0], [.28, .015], [.27, .03], [0, .03]], { seg: 28, bate: false });
    b.torno('madeira_escura', 0, .1, 0, [[.03, 0], [.045, .1], [.022, .2], [.04, .35], [.02, .48], [.06, .6]], { seg: 12 });
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; b.tubo('madeira_escura', [[0, .2, 0], [Math.cos(a) * .14, .16, Math.sin(a) * .14], [Math.cos(a) * .24, .01, Math.sin(a) * .24]], .018, { seg: 7 }); }
    b.torno('cafe', 0, .73, 0, [[.07, 0], [.095, .12], [.085, .12]], { bate: false }); b.cil('terra', 0, .83, 0, .085, .015, { bate: false });
    folhas(b, 0, .84, 0, 6, .2, 4, .06); b.tubo('folha', [[0, .84, 0], [.02, 1.05, .02], [.1, 1.16, .03]], .005, { seg: 5 });
    for (let i = 0; i < 6; i++) { const x = .02 + i * .022, y = 1.08 + i * .018; for (let k = 0; k < 4; k++) { const a = k * 1.57 + i; b.sup('flor', (u, v) => [x + Math.cos(a) * v * .032 + (u - .5) * .03 * Math.sin(v * 3), y + Math.sin(a) * v * .032 + (u - .5) * .03 * Math.cos(a), .03 + v * .012 + i * .004], 2, 3); } }
  },
  mesinha_canto(b) { b.cil('madeira_media', 0, .55, 0, .2, .03, { bate: false }); b.torno('madeira_escura', 0, 0, 0, [[.15, 0], [.15, .02], [.025, .06], [.025, .55]], { seg: 14 }); b.bola('ferro', 0, .66, 0, .07, .08, .07); },
  tapete(b, o) { b.colide = false; b.caixa(o.mat, 0, 0, 0, o.l, .012, o.p, { r: .005, inteira: true, passo: .15 }); },
  cortina(b, o) {
    b.colide = false; const y = 2.36;
    b.tubo('inox', [[-o.l / 2, y, .09], [o.l / 2, y, .09]], .014, { seg: 10 }); for (const s of [-1, 1]) { b.bola('inox', s * o.l / 2, y, .09, .03, .03, .03, { seg: 10, seg2: 6 }); b.tubo('inox', [[s * (o.l / 2 - .08), y, 0], [s * (o.l / 2 - .08), y, .09]], .01, { seg: 6 }); }
    for (const [mat, x, l] of o.panos) {
      const cx = x * (o.l > 3 ? 1.35 : 1), n = Math.max(4, Math.round(l / .105)), amp = mat === 'voile' ? .032 : .042;
      b.sup(mat, (u, v) => { const t = u * n * Math.PI * 2, k = 1 + (1 - v) * .25 * Math.sin(u * 9 + cx * 5); return [cx + (u - .5) * l * (1 + (1 - v) * .06), .02 + v * 2.38, .09 + Math.sin(t) * amp * k]; }, n * 8, 6, { uv: [l * 2, 2.4], inv: true });
      for (let i = 0; i < n * 2; i++) b.torno('inox', cx - l / 2 + (i + .5) * l / n / 2, y - .02, .09, [[.022, 0], [.022, .012]], { seg: 8, bate: false });
    }
  },
  mesa_jantar(b) {
    const l = 1.7, p = .92;
    b.caixa('mogno', 0, .735, 0, l, .04, p, { r: .014 }); b.caixa('mogno', 0, .63, 0, l - .16, .105, p - .16, { bate: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.torno('mogno', sx * (l / 2 - .12), 0, sz * (p / 2 - .12), [[.03, 0], [.045, .05], [.03, .12], [.05, .22], [.056, .4], [.034, .52], [.048, .55], [.048, .72]], { seg: 14 });
    b.sup('flor_branca', (u, v) => { const x = (u - .5) * 1.86, z = (v - .5) * .5, q = Math.max(0, Math.abs(x) - .85); return [Math.sign(x) * Math.min(Math.abs(x), .855), .779 - q * 1.6 - Math.max(0, .02 * Math.sin(u * 60) * (q ? 1 : 0)), -z]; }, 40, 6);
    b.torno('estofado_azul', 0, .78, 0, [[.05, 0], [.055, .02], [.055, .14], [.045, .17]], { seg: 16, bate: false });
    for (let i = 0; i < 26; i++) { const a = rnd(i) * 6.28, r = .13 * Math.sqrt(rnd(i + 40)); b.bola(i % 5 ? 'flor_branca' : 'folha', Math.cos(a) * r, 1.0 + rnd(i + 80) * .1 - r * .3, Math.sin(a) * r, .024, .02, .024, { seg: 7, seg2: 5 }); }
    folhas(b, 0, .93, 0, 9, .16, 70, .035);
    for (const sx of [-.42, .42]) for (const s of [-1, 1]) { const m = b.m; b.m = compor(m, sx, 0, s * .66, s > 0 ? 180 : 0); cadeiraWindsor(b); b.m = m; }
  },
  console(b) {
    b.caixa('madeira_escura', 0, .84, .18, 1.35, .035, .37, { r: .008 }); b.caixa('madeira_escura', 0, .72, .17, 1.2, .12, .3, { r: .004 });
    for (const sx of [-1, 1]) for (const z of [.05, .3]) b.torno('madeira_escura', sx * .56, 0, z, [[.028, 0], [.036, .1], [.022, .2], [.034, .4], [.022, .6], [.03, .72]], { seg: 10 });
    b.caixa('madeira_escura', 0, .14, .17, 1.12, .025, .28);
    b.torno('flor_branca', -.42, .875, .18, [[.05, 0], [.06, .1], [.03, .19], [.035, .22]], { seg: 14, bate: false }); b.torno('estofado_azul', -.22, .875, .17, [[.035, 0], [.045, .06], [.02, .15]], { seg: 12, bate: false });
    b.caixa('madeira_media', .1, .875, .17, .2, .2, .12, { r: .01, bate: false }); b.torno('dourado', .42, .875, .18, [[.06, 0], [.02, .03], [.015, .2], [.05, .24]], { seg: 14, bate: false });
  },
  aparador(b, o) {
    const M = 'madeira_media', l = o.l || 1.3, p = .42;
    b.caixa(M, 0, .82, p / 2, l, .03, p, { r: .006 }); b.caixa(M, 0, .64, p / 2, l - .04, .18, p - .03, { r: .004 });
    for (const i of [-1, 0, 1]) { b.caixa('madeira_media', i * l * .315, .66, p - .01, l * .3, .14, .012, { bate: false }); b.bola('dourado', i * l * .315, .73, p + .005, .012, .012, .012, { seg: 8, seg2: 5 }); }
    for (const sx of [-1, 1]) for (const z of [.03, p - .03]) b.caixa(M, sx * (l / 2 - .03), 0, z, .045, .82, .045, { r: .004 });
    b.caixa(M, 0, .16, p / 2, l - .06, .02, p - .04);
    const G = ['folha', 'preto', 'cafe', 'vidro_fosco', 'preto', 'folha']; for (let i = 0; i < 6; i++) b.torno(G[i], .12 + i * l * .065, .18, .2 + (i % 2) * .08, [[.034, 0], [.036, .17], [.013, .23], [.013, .29]], { seg: 10, bate: false });
    b.torno('vidro_fosco', -.42, .85, .2, [[.1, 0], [.12, .02], [.03, .05], [.09, .13]], { seg: 16, bate: false });
    b.torno('ferro', -.12, .85, .17, [[.05, 0], [.06, .02], [.04, .04], [.04, .17], [.06, .19], [.01, .26]], { seg: 12, bate: false });
    b.torno('cafe', .14, .85, .17, [[.045, 0], [.06, .1], [.04, .16]], { seg: 12, bate: false }); folhas(b, .14, 1, .17, 10, .22, 21, .03);
    for (let i = 0; i < 9; i++) b.bola('terracota', .14 + (rnd(i) - .5) * .2, 1.12 + rnd(i + 5) * .1, .17 + (rnd(i + 9) - .5) * .16, .022, .02, .022, { seg: 7, seg2: 5 });
    b.caixa('dourado', .42, .85, .18, .16, .2, .015, { rx: -12, bate: false }); b.caixa('tela_cinza', .42, .865, .188, .13, .17, .008, { rx: -12, bate: false, inteira: true });
  },
  espelho_oval(b) {
    b.colide = false; b.sup('espelho', (u, v) => { const a = u * 6.2832; return [Math.cos(a) * v * .2, 1.52 + Math.sin(a) * v * .31, .02]; }, 32, 3, { inv: true, polo: () => [0, 0, 1] });
    const P = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * 6.2832; P.push([Math.cos(a) * .22, 1.52 + Math.sin(a) * .33, .025]); } b.tubo('madeira_escura', P, .026, { seg: 8 });
  },
  estante_canto(b) { for (const y of [.12, .72]) b.cil('madeira_escura', 0, y, 0, .2, .03, { bate: false }); b.torno('madeira_escura', 0, 0, 0, [[.17, 0], [.17, .12], [.03, .15], [.03, .72]], { seg: 14 }); livros(b, -.1, .1, .15, .02, .16, 60); b.torno('branco', -.06, .75, 0, [[.03, 0], [.02, .06], [.028, .1], [0, .2]], { seg: 10, bate: false }); b.caixa('livro_c', .07, .75, .02, .1, .05, .14, { bate: false }); },
  teclado(b) {
    b.caixa('preto', 0, .74, .2, 1.28, .1, .3, { r: .012 }); b.caixa('branco', 0, .835, .27, 1.18, .012, .14, { bate: false, r: .001 }); for (let i = 0; i < 36; i++) if (![2, 6].includes(i % 7)) b.caixa('tela_preta', -.575 + i * .0328, .846, .24, .014, .01, .085, { bate: false, r: .001, passo: 1 });
    for (const s of [-1, 1]) b.tubo('preto', [[s * .45, .02, .02], [-s * .3, .74, .2]], .016, { bate: true }); for (const s of [-1, 1]) b.tubo('preto', [[s * .45, .02, .38], [-s * .3, .74, .2]], .016);
    b.caixa('branco', .05, .86, .08, .24, .3, .01, { rx: -12, bate: false });
    b.cil('almofada_preta', .15, .46, .62, .17, .07, { bate: false }); b.torno('preto', .15, 0, .62, [[.16, 0], [.16, .02], [.022, .06], [.022, .46]], { seg: 14 });
  },
  violao(b) { const f = v => { const t = v; return .07 + .1 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.5)), .7) * (t < .66 ? 1 - .22 * Math.exp(-Math.pow((t - .38) / .07, 2)) : 0); }; b.sup('preto', (u, v) => { const a = -u * 6.2832, r = v <= 0 || v >= 1 ? 0 : f(v); return [Math.cos(a) * r, .02 + v * 1.12, .16 + Math.sin(a) * Math.min(r, .075) + (1 - v) * .05]; }, 18, 26); b.bate(-.18, 0, 0, .18, 1.1, .3); },
  quadro(b, o) {
    b.colide = false; const { l, a, y } = o, m = o.m || .025, M = { dourado: 'dourado', branco: 'branco' }[o.moldura] || 'madeira_escura', L = l + m * 2, A = a + m * 2;
    for (const s of [-1, 1]) { b.caixa(M, 0, y + (s > 0 ? A - m : 0), .014, L, m, .028, { r: .005 }); b.caixa(M, s * (L - m) / 2, y + m, .014, m, a, .028, { r: .005 }); }
    b.caixa(o.mat, 0, y + m, .009, l, a, .008, { inteira: true, r: .0005 });
  },
  lanterna(b) {
    b.tubo('ferro', [[.35, 2.58, 0], [.3, 2.5, 0], [.12, 2.44, 0], [0, 2.52, 0], [0, 2.1, 0]], .008, { seg: 6 }); b.cil('ferro', .35, 2.575, 0, .05, .025);
    b.torno('ferro', 0, 1.98, 0, [[.085, 0], [.03, .07], [.012, .13]], { seg: 6 }); b.torno('ferro', 0, 1.74, 0, [[.05, 0], [.075, .02], [.075, .035]], { seg: 6 });
    for (let i = 0; i < 6; i++) { const a = i * 1.0472; b.tubo('ferro', [[Math.cos(a) * .07, 1.77, Math.sin(a) * .07], [Math.cos(a) * .078, 1.98, Math.sin(a) * .078]], .005, { seg: 5 }); } b.bola('luz_quente', 0, 1.88, 0, .035, .045, .035);
  },
  plafon(b) { b.caixa('madeira_media', 0, 2.53, 0, .42, .07, .42, { r: .008 }); b.caixa('luz_quente', 0, 2.522, 0, .34, .012, .34, {}); },
  plafon_redondo: Object.assign(b => { b.cil('branco', 0, 2.56, 0, .15, .04, { seg: 28 }); b.torno('luz_quente', 0, 2.545, 0, [[0, 0], [.13, 0], [.13, .016]], { seg: 28 }); }, { fixo: true }),
  // ───────── varandas
  mesa_varanda(b) {
    b.torno('marmore', 0, .72, 0, [[0, 0], [.49, 0], [.5, .015], [.49, .03], [0, .03]], { seg: 36, nv: 2 }); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .78; b.tubo('vime', [[Math.cos(a) * .3, .72, Math.sin(a) * .3], [Math.cos(a) * .16, .4, Math.sin(a) * .16], [Math.cos(a) * .32, .01, Math.sin(a) * .32]], .017); }
    const m = b.m; for (const [a, d] of [[20, .66], [165, .66], [-60, .55]]) { const t = a * Math.PI / 180; b.m = compor(m, Math.cos(t) * d * 1.25, 0, Math.sin(t) * d * .8, -90 - a); cadeiraVime(b, ''); } b.m = m;
  },
  cadeira_vime(b, o) { cadeiraVime(b, o.almofada); },
  rede(b) {
    b.colide = false; const P0 = [-1.15, 1.98, -.42], P1 = [1.34, 1.74, .72];
    b.sup('rede_algodao', (u, v) => { const t = .16 + .68 * u, w = Math.pow(Math.sin(Math.PI * u), .55) * .42 + .02, s = (v - .5) * 2, base = P0.map((c, i) => c + (P1[i] - c) * t); const y = 1.98 - (1 - Math.pow(2 * t - 1, 2)) * 1.12 - .24 * t; return [base[0], y + Math.abs(s) ** 1.7 * w * .55, base[2] + s * w * .62]; }, 34, 12, { uv: [2.6, 1] });
    const pe = (P, t) => { const x = P0[0] + (P1[0] - P0[0]) * t, z = P0[2] + (P1[2] - P0[2]) * t, y = 1.98 - (1 - Math.pow(2 * t - 1, 2)) * 1.12 - .24 * t; for (let i = -3; i <= 3; i++) b.tubo('rede_algodao', [P, [x, y + .004 * i * i, z + i * .02]], .004, { seg: 4 }); };
    pe(P0, .165); pe(P1, .835); for (const P of [P0, P1]) b.bola('ferro', ...P, .025, .025, .025, { seg: 8, seg2: 5 });
  },
  mesa_azul(b) { b.caixa('azul', 0, .7, .16, .85, .06, .3, { r: .006 }); b.caixa('marmore', 0, .76, .16, .92, .022, .33, { r: .005 }); for (const sx of [-1, 1]) for (const z of [.04, .28]) b.torno('azul', sx * .38, 0, z, [[.016, 0], [.024, .3], [.03, .7]], { seg: 10 }); b.torno('branco', 0, .782, .16, [[.05, 0], [.07, .1], [.06, .1]], { seg: 14, bate: false }); folhas(b, 0, .87, .16, 14, .13, 33, .05); },
  nicho_azul(b) { b.colide = false; const y = 1.12, l = .34, a = .74; b.caixa('azul', 0, y, .008, l, a, .016); for (const s of [-1, 1]) { b.caixa('azul', s * l / 2, y, .06, .016, a, .12); } for (let i = 0; i <= 3; i++) b.caixa('azul', 0, y + i * a / 3 - (i === 3 ? .016 : 0), .06, l, .016, .12); for (let i = 0; i < 9; i++) b.torno(['terracota', 'dourado', 'cafe', 'branco'][i % 4], -.1 + (i % 3) * .1, y + .016 + Math.floor(i / 3) * a / 3, .07, [[.022, 0], [.016, .05], [.022, .08], [0, .13]], { seg: 8, bate: false }); },
  planta(b, o) { const h = .3; if (o.vaso === 'terracota') b.caixa('terracota', 0, 0, 0, .34, h, .34, { r: .02 }); else b.torno('branco', 0, 0, 0, [[.12, 0], [.18, h], [.16, h]], { seg: 18 }); b.cil('terra', 0, h - .03, 0, .15, .012, { bate: false }); folhas(b, 0, h - .02, 0, 16, o.alt || .6, 90 + (o.x || 0), .085); },
  mesa_l(b) {
    b.caixa('laca', -1.05, .72, -.28, 1.35, .03, .5, { r: .006 }); b.caixa('laca', -.22, .72, -.33, .42, .03, .62, { r: .006 }); b.caixa('laca', -1.68, 0, -.28, .025, .72, .46);  b.caixa('laca_sombra', -1.05, .32, -.06, 1.2, .4, .015, { bate: false });
    b.caixa('branco', -.4, .75, -.22, .2, .14, .035, { bate: false, r: .01 });
  },
  estante_fina(b) { const l = .3, a = 1.7; b.caixa('laca', 0, 0, .01, l, a, .02); for (const s of [-1, 1]) b.caixa('laca', s * l / 2, 0, .13, .018, a, .26); for (let i = 0; i <= 5; i++) b.caixa('laca', 0, i * (a - .02) / 5, .13, l, .018, .25); },
  persiana(b, o) { b.colide = false; const h = 1.02, y = 2.4; b.caixa('branco', 0, y, 0, o.l, .03, .04); b.sup('persiana_palha', (u, v) => { const n = 34, t = v * n; return [(u - .5) * o.l, y - v * h, .0 + (Math.abs((t % 1) - .5) - .25) * .05]; }, 8, 68, { uv: [o.l, h], inv: true }); b.caixa('branco', 0, y - h - .025, 0, o.l, .025, .03); },
  luminaria_mesa(b) { b.colide = false; b.cil('preto', 0, 0, .1, .08, .02, { seg: 20 }); b.tubo('preto', [[0, .02, .06], [0, .3, .03], [0, .42, .06]], .01); b.torno('preto', 0, .41, .13, [[.09, 0], [.095, .012], [.08, .025]], { seg: 20 }); },
  // ───────── quartos
  cama(b, o) {
    const { l, c } = o, q = o.colcha, z0 = o.cabeceira ? .06 : 0;
    b.caixa('branco', 0, .1, z0 + c / 2, l - .04, .2, c - .04, { r: .01 }); for (const sx of [-1, 1]) for (const z of [.12, c - .12]) b.cil('preto', sx * (l / 2 - .1), 0, z0 + z, .025, .1, { bate: false });
    b.caixa(q, 0, .3, z0 + c / 2, l, .26, c, { r: .07, fofo: .012, passo: .16 });
    const queda = q === 'colcha_flor' ? .16 : .1; // colcha caindo nas laterais
    const lado = (s) => b.sup(q, (u, v) => { const z = z0 + .02 + u * (c - .0); const d = Math.sin(u * 40) * .006 * (1 - v) + .012 * (1 - v); return [s * (l / 2 + .006 + d), queda + v * (.5 - queda), z]; }, 40, 4, { uv: [c, .4], inv: s > 0 });
    lado(1); lado(-1); b.sup(q, (u, v) => { const d = Math.sin(u * 30) * .006 * (1 - v) + .012 * (1 - v); return [(u - .5) * (l + .02), queda + v * (.5 - queda), z0 + c + .006 + d]; }, 30, 4, { uv: [l, .4] });
    if (o.cabeceira === 'ripada') { const L = l + .1; b.caixa('branco', 0, .98, .03, L, .05, .04, { r: .008 }); b.caixa('branco', 0, .45, .03, L, .05, .035); for (const s of [-1, 1]) b.caixa('branco', s * L / 2, 0, .03, .05, 1.03, .05, { r: .006 }); for (let i = 1; i < 22; i++) b.caixa('branco', -L / 2 + i * L / 22, .5, .03, .022, .48, .016, { bate: false }); }
    if (o.cabeceira === 'painel') { b.caixa('madeira_clara', 0, .3, .015, 2.0, .3, .03, { bate: false }); b.caixa('madeira_clara', 0, .62, .015, 2.0, .3, .03, { bate: false }); }
    if (!o.cabeceira) return;
    const n = l > 1.3 ? 2 : 1, w = l > 1.3 ? .62 : .68; for (let i = 0; i < n; i++) b.caixa(q, (n === 1 ? 0 : (i - .5) * .7), .54, z0 + .3, w, .13, .42, { r: .06, fofo: .03, rx: 10, passo: .12, bate: false });
  },
  painel_cama(b) { for (const y of [.3, .62]) b.caixa('madeira_clara', 0, y, .015, 2.0, .3, .03, { bate: false }); },
  criado(b) { b.caixa('laca', 0, .0, .2, .46, .05, .36); b.caixa('laca', 0, .05, .2, .48, .3, .38, { sem: ['+z'] }); for (const y of [.06, .21]) b.caixa('laca', 0, y, .395, .46, .135, .016, { bate: false }); for (const s of [-1, 1]) b.caixa('laca', s * .23, .35, .2, .02, .2, .38); b.caixa('laca', 0, .55, .2, .5, .025, .4); },
  prateleira(b, o) { b.colide = false; b.caixa('laca', 0, o.y, .09, o.l, .025, .18, { r: .003 }); },
  roupeiro: Object.assign((b, o) => {
    const { l, a, p, portas: n, mat } = o; b.caixa(mat, 0, 0, p / 2 - .01, l, a, p - .02, { vert: mat !== 'laca' }); b.caixa('laca_sombra', 0, 0, p - .012, l - .02, .06, .012, { bate: false });
    portasArmario(b, mat, -l / 2, .07, p, l, a - (p > .2 ? .2 : .08), n, { par: true, pux: p > .2 ? .32 : .26, vert: mat !== 'laca' }); if (p > .2) b.caixa(mat, 0, a - .12, p, l, .12, .018, { bate: false }); if (a < 2.6 && p > .2) { b.caixa('pintura', 0, a, p / 2, l, 2.59 - a, p, { sem: ['+y'] }); b.caixa('topo', 0, 2.588, p / 2, l, .004, p, { r: .001, bate: false }); }
  }, { fixo: true }),
  painel_tv: Object.assign(b => { b.colide = true; for (let i = 0; i < 5; i++) b.caixa('laca', 0, .12 + i * .36, .018, 1.7, .352, .03, { bate: false, r: .003 }); b.caixa('laca', 0, .72, .17, 1.7, .03, .3); b.caixa('laca', 0, .98, .17, 1.7, .03, .3); for (const x of [-.84, .1, .84]) b.caixa('laca', x, .74, .17, .025, .25, .29); b.caixa('preto', .05, 1.5, .05, .16, .08, .05, { bate: false }); }, { fixo: true }),
  ar: Object.assign(b => { b.colide = false; b.caixa('esmalte', 0, 2.12, .11, .84, .28, .21, { r: .035 }); b.caixa('laca_sombra', 0, 2.135, .19, .74, .03, .05, { r: .004 }); }, { fixo: true }),
  ventilador: Object.assign((b, o) => {
    b.cil('esmalte', 0, 2.53, 0, .07, .07); b.cil('esmalte', 0, 2.36, 0, .014, .2); b.torno('esmalte', 0, 2.24, 0, [[.1, 0], [.12, .04], [.12, .1], [.05, .13]], { seg: 24 }); b.bola('luz_quente', 0, 2.22, 0, .085, .08, .085);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + (o.x || 0), c = Math.cos(a), t = Math.sin(a); for (const s of [1, -1]) b.sup('esmalte', (u, v) => { const r = .11 + v * .44, w = .035 + .06 * Math.sin(Math.PI * Math.min(1, v * .8 + .12)), k = (u - .5) * 2 * w; return [c * r - t * k, 2.31 + k * .18 + s * .003, t * r + c * k]; }, 3, 8, { inv: s > 0 }); }
  }, { fixo: true }),
  mesa_trabalho(b) {
    b.caixa('madeira_clara', 0, .72, .33, 1.35, .04, .6, { r: .004 }); for (const s of [-1, 1]) b.caixa('preto', s * .64, 0, .33, .035, .72, .56); b.caixa('preto', 0, .4, .06, 1.24, .32, .02);
    monitor(b, -.2, .76, .2, .62, .37, 4); monitor(b, .42, .76, .2, .44, .27, -14); b.caixa('preto', -.15, .76, .46, .42, .018, .14, { bate: false }); b.caixa('preto', .38, .76, .46, .36, .018, .12, { bate: false, ry: -8 }); b.caixa('preto', .14, .76, .48, .06, .03, .1, { r: .014, bate: false });
    b.caixa('preto', -.55, .76, .3, .16, .012, .16, { bate: false }); b.tubo('preto', [[-.55, .77, .28], [-.6, 1.05, .22], [-.5, 1.2, .3]], .01); b.torno('preto', -.46, 1.19, .32, [[.08, 0], [.07, .02]], { seg: 16, bate: false });
  },
  bancada_canto(b) { b.caixa('laca', 0, .7, .24, 1.3, .03, .48, { r: .004 }); b.caixa('preto', .35, .73, .22, .42, .15, .34, { r: .012, bate: false }); b.caixa('branco', .35, .88, .1, .24, .16, .01, { rx: -14, bate: false }); },
  estante_livros(b) { b.colide = false; const l = 1.25, y = 1.32; b.caixa('laca', 0, y, .14, l, .02, .28); b.caixa('laca', 0, y + .34, .14, l, .02, .28); for (const x of [-l / 2, 0, l / 2]) b.caixa('laca', x, y, .14, .02, .36, .28); livros(b, -.58, -.05, y + .02, .15, .26, 3); livros(b, .05, .58, y + .02, .15, .28, 31); b.caixa('preto', -.34, y + .36, .15, .4, .24, .24, { r: .03 }); b.caixa('preto', .42, y + .36, .14, .28, .12, .2, { r: .03 }); },
  cadeira_escritorio(b) {
    b.torno('preto', 0, .06, 0, [[.03, 0], [.03, .34]], { seg: 10 }); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + .3; b.tubo('preto', [[0, .1, 0], [Math.cos(a) * .29, .06, Math.sin(a) * .29]], .02, { seg: 7 }); b.bola('preto', Math.cos(a) * .29, .028, Math.sin(a) * .29, .028, .028, .028, { seg: 8, seg2: 5 }); }
    b.caixa('preto', 0, .4, 0, .44, .03, .42, { r: .014 }); b.caixa('estofado_vinho', 0, .43, .01, .46, .08, .44, { r: .035, fofo: .015, passo: .14 }); b.tubo('preto', [[0, .42, -.18], [0, .5, -.27], [0, .7, -.27]], .018); b.caixa('preto', 0, .6, -.275, .42, .4, .035, { r: .017, rx: -6 }); b.caixa('estofado_vinho', 0, .605, -.245, .4, .38, .045, { r: .022, rx: -6, fofo: .012, passo: .14, bate: false });
    for (const s of [-1, 1]) { b.tubo('preto', [[s * .22, .43, 0], [s * .27, .5, 0], [s * .27, .64, 0]], .012); b.caixa('preto', s * .27, .64, .02, .05, .025, .22, { r: .012, bate: false }); }
  },
  mesa_branca(b) { b.caixa('laca', 0, .72, .27, 1.3, .035, .52); for (const s of [-1, 1]) b.caixa('laca', s * .635, 0, .27, .03, .72, .5); monitor(b, -.1, .755, .17, .56, .33, 0); monitor(b, .42, .755, .24, .46, .28, -32); b.caixa('preto', -.52, .755, .24, .2, .42, .42, { r: .01 }); b.caixa('preto', -.05, .755, .42, .42, .018, .13, { bate: false }); b.caixa('preto', .28, .755, .43, .06, .03, .1, { r: .014, bate: false }); },
  nichos(b) { b.colide = false; const N = (x, y, l, a, s) => { b.caixa('laca', x, y, .006, l, a, .012); for (const q of [-1, 1]) b.caixa('laca', x + q * l / 2, y, .1, .016, a, .2); b.caixa('laca', x, y, .1, l, .016, .2); b.caixa('laca', x, y + a - .016, .1, l, .016, .2); for (let i = 0; i < 3; i++) b.torno(['branco', 'ferro', 'cafe'][(i + s) % 3], x - .09 + i * .09, y + .016, .1, [[.016, 0], [.012, .05], [.018, .08], [0, .11 + rnd(i + s) * .03]], { seg: 8, bate: false }); }; N(-.1, 1.52, .36, .3, 0); N(.28, 1.42, .3, .28, 2); b.caixa('laca', .06, 1.16, .1, .7, .025, .2); },
  // ───────── banheiros
  gabinete: Object.assign((b, o) => {
    const l = o.l; b.caixa('laca', 0, .08, .25, l - .02, .62, .46, { sem: ['+y'] }); const g = .2; portasArmario(b, 'laca', -l / 2 + .01, .1, .485, l - .02 - g, .58, 2, { par: true }); for (let i = 0; i < 4; i++) { b.caixa('laca', l / 2 - .01 - g / 2, .1 + i * .147, .485, g - .006, .14, .018, { bate: false }); b.tubo('cromado', [[l / 2 - .03 - g * .65, .175 + i * .147, .5], [l / 2 - .03 - g * .35, .175 + i * .147, .5]], .008, { seg: 6 }); }
    b.caixa('granito', 0, .7, .27, l, .13, .54, { r: .006 }); b.caixa('granito', 0, .83, .012, l, .09, .022, { bate: false }); cuba(b, 0, .83, .28); torneira(b, 0, .83, .08);
    b.caixa('branco', 0, 1.15, .015, .62, .5, .025, { r: .004, bate: false }); b.caixa('espelho', 0, 1.18, .029, .56, .44, .004, { bate: false, r: .0005 });
  }, { fixo: true }),
  bancada_lavabo: Object.assign(b => {
    b.caixa('granito', 0, .74, .16, 1.45, .13, .32, { r: .006 }); b.caixa('granito', -.32, .74, .27, .5, .13, .4, { r: .05 }); b.caixa('granito', 0, .87, .012, 1.45, .12, .022, { bate: false }); cuba(b, -.32, .87, .27, .19, .15); torneira(b, -.18, .87, .07);
    b.torno('madeira_escura', .4, .87, .17, [[.12, 0], [.14, .08]], { seg: 16, ez: .7, bate: false }); b.cil('folha', .33, .88, .17, .035, .2, { bate: false }); folhas(b, .46, .92, .17, 10, .16, 12, .04); for (let i = 0; i < 16; i++) b.bola('flor_azul', .46 + (rnd(i) - .5) * .2, 1.06 + rnd(i + 7) * .1, .17 + (rnd(i + 3) - .5) * .16, .018, .015, .018, { seg: 6, seg2: 4 });
    for (const s of [-1, 1]) { b.caixa('dourado', 0, 1.18 + (s > 0 ? .5 : 0), .025, .82, .06, .04, { r: .015, bate: false }); b.caixa('dourado', s * .38, 1.24, .025, .06, .44, .04, { r: .015, bate: false }); } b.caixa('espelho', 0, 1.24, .02, .7, .44, .006, { bate: false, r: .0005 });
  }, { fixo: true }),
  vaso: Object.assign(b => {
    b.torno('louca', 0, 0, .34, [[.12, 0], [.11, .1], [.13, .22], [.185, .36], [.19, .4], [0, .4]], { seg: 26, ez: 1.3, nv: 2 }); b.torno('louca', 0, .405, .35, [[0, 0], [.19, 0], [.195, .02], [.17, .035], [0, .04]], { seg: 26, ez: 1.22, bate: false, nv: 2 }); b.caixa('louca', 0, .1, .07, .2, .3, .14, { r: .03 });
    b.caixa('cromado', 0, .98, .01, .1, .1, .015, { r: .004, bate: false });
  }, { fixo: true }),
  box_reto: Object.assign((b, o) => { const { l, p } = o, z = p; b.caixa('aluminio', 0, 1.88, z, l, .05, .045, { bate: false }); b.caixa('granito', 0, 0, z, l, .05, .06, { bate: false }); b.caixa('vidro_box', -l / 4 + .03, .05, z - .012, l / 2 + .04, 1.83, .008, { r: .001 }); b.caixa('vidro_box', l / 4, .05, z + .012, l / 2, 1.83, .008, { r: .001, bate: false }); chuveiroEm(b, l / 2 - .02, p / 2, -1); }, { fixo: true }),
  box_canto: Object.assign((b, o) => { const { l, p } = o, x0 = l / 2;
    b.caixa('aluminio', x0, 1.88, p, l, .05, .045, { bate: false }); b.caixa('aluminio', x0 + l / 2, 1.88, p / 2, .045, .05, p, { bate: false }); b.caixa('aluminio', x0 + l / 2, .04, p, .035, 1.86, .035, { bate: false }); b.caixa('granito', x0, 0, p, l, .05, .06, { bate: false }); b.caixa('granito', x0 + l / 2, 0, p / 2, .06, .05, p, { bate: false });
    b.caixa('vidro_box', x0, .05, p, l - .04, 1.83, .008, { r: .001 }); b.caixa('vidro_box', x0 + l / 2, .05, p / 2, .008, 1.83, p - .04, { r: .001 }); chuveiroEm(b, l * .45, .02, 0); }, { fixo: true }),
  chuveiro: Object.assign(b => { b.colide = false; chuveiroEm(b, 0, .02, 0); }, { fixo: true }),
  pia_parede: Object.assign(b => { b.caixa('louca', 0, .72, .16, .36, .13, .3, { r: .04 }); torneira(b, 0, .84, .05); }, { fixo: true }),
  persiana_madeira(b) { b.colide = false; for (let i = 0; i < 26; i++) b.caixa('madeira_persiana', 0, 1.4 + i * .032, .03, .78, .004, .026, { rx: 38, r: .001, passo: 1 }); b.caixa('madeira_persiana', 0, 2.24, .03, .8, .05, .04); b.caixa('madeira_persiana', 0, 1.375, .03, .78, .018, .03); },
  pendente_franja(b) { b.cil('cromado', .18, 2.55, 0, .07, .04); b.tubo('cromado', [[.18, 2.56, 0], [0, 2.58, 0], [0, 1.98, 0]], .004, { seg: 5 }); b.caixa('luz_quente', 0, 1.72, 0, .11, .24, .11, { r: .006 }); },
  lixeira(b) { b.torno('inox', 0, 0, 0, [[.09, 0], [.095, .24], [.08, .27], [0, .285]], { seg: 20 }); },
  // ───────── cozinha
  geladeira(b) { b.caixa('inox_escuro', 0, .04, .33, .7, 1.78, .62, { r: .01 }); b.caixa('inox', 0, .06, .665, .7, 1.12, .06, { r: .02, passo: .2 }); b.caixa('inox', 0, 1.2, .665, .7, .62, .06, { r: .02, passo: .2 }); for (const [y, h] of [[.72, .46], [1.24, .3]]) b.tubo('cromado', [[-.26, y, .69], [-.26, y, .73], [-.26, y + h, .73], [-.26, y + h, .69]], .013); b.caixa('preto', .18, 1.185, .697, .24, .035, .01, { bate: false }); },
  freezer(b) { b.caixa('inox_escuro', 0, .03, .3, .52, 1.36, .56, { r: .01 }); b.caixa('inox_escuro', 0, .05, .595, .52, 1.3, .04, { r: .012, passo: .2 }); b.caixa('branco', 0, 1.36, .31, .53, .04, .6, { r: .012 }); },
  armario_micro: Object.assign(b => {
    b.colide = false; b.caixa('laca', -.42, 1.88, .17, .78, .02, .34); b.caixa('laca', -.42, 2.08, .14, .6, .02, .28); b.caixa('laca', 0, 2.38, .18, 1.62, .04, .36); b.caixa('laca', .4, 1.8, .16, .8, .58, .32); portasArmario(b, 'laca', 0, 1.81, .33, .8, .56, 2, { par: true });
    b.caixa('laca', .4, 1.42, .16, .8, .02, .32); b.caixa('laca', .79, 1.1, .16, .02, .7, .32); b.caixa('laca', .62, 1.1, .16, .34, .02, .32); b.caixa('laca', .46, 1.1, .16, .02, .32, .32); b.caixa('inox_escuro', .2, 1.44, .19, .48, .28, .32, { r: .01 }); b.caixa('tela_preta', .17, 1.46, .353, .36, .24, .004); b.torno('preto', .62, 1.12, .17, [[.06, 0], [.07, .1], [.05, .16]], { seg: 14 });
    b.torno('inox', -.5, 2.1, .16, [[.1, 0], [.11, .02], [.11, .16], [.08, .2], [0, .22]], { seg: 18 }); b.torno('terracota', -.62, 1.9, .18, [[.08, 0], [.13, .05], [.12, .08], [.02, .13]], { seg: 18 });
  }, { fixo: true }),
  pia_cozinha: Object.assign((b, o) => {
    const l = o.l; b.caixa('laca', 0, .1, .27, l, .72, .5, { sem: ['+y'] }); b.caixa('laca_sombra', 0, 0, .24, l, .1, .42); portasArmario(b, 'laca', -l / 2, .12, .53, l * .3, .68, 1, {}); for (let i = 0; i < 2; i++) { b.caixa('laca', -l * .02, .12 + i * .345, .53, l * .355, .335, .018, { bate: false }); b.caixa('inox', -l * .02, .435 + i * .345, .542, l * .3, .012, .014, { bate: false }); } portasArmario(b, 'laca', l * .16, .12, .53, l * .34, .68, 2, { par: true });
    b.caixa('granito_marrom', 0, .82, .28, l, .045, .56, { r: .008 }); b.caixa('granito_marrom', 0, .865, .012, l, .08, .022, { bate: false });
    for (const x of [-.42, .02]) { b.caixa('inox_escuro', x, .862, .29, .4, .006, .34, { r: .002, bate: false }); b.caixa('preto', x, .8665, .29, .35, .002, .29, { r: .0005, bate: false }); torneira(b, x, .865, .08, 1.35); }
    b.caixa('branco', .68, .865, .26, .5, .46, .46, { r: .012 }); b.caixa('laca_sombra', .68, 1.26, .492, .46, .008, .004, { bate: false });
    b.caixa('preto', -.86, .865, .24, .3, .1, .3, { r: .02, bate: false });
  }, { fixo: true }),
  aereos_cozinha: Object.assign((b, o) => {
    b.colide = false; const l = o.l, y = 1.5, h = .82, x0 = -l / 2; const C = (a, w) => b.caixa('laca', x0 + a + w / 2, y, .16, w, h, .32); C(0, .28); portasArmario(b, 'laca', x0, y, .33, .28, h, 1, {});
    b.caixa('laca_sombra', x0 + .28 + .55, y, .02, 1.1, h, .03); for (const q of [0, .27, .55, h - .02]) b.caixa('laca', x0 + .83, y + q, .16, 1.1, .018, .3); for (let i = 0; i < 10; i++) b.torno(['branco', 'inox', 'cafe'][i % 3], x0 + .4 + i * .098, y + [.018, .288, .568][i % 3], .16, [[.035, 0], [.045, .1 + rnd(i) * .06]], { seg: 10 });
    for (let i = 0; i < 2; i++) { const x = x0 + .28 + .275 + i * .55; b.caixa('vidro_fosco', x, y + .03, .327, .49, h - .06, .006, { r: .001 }); for (const s of [-1, 1]) { b.caixa('aluminio', x + s * .26, y, .33, .03, h, .022); b.caixa('aluminio', x, y + (s > 0 ? h - .03 : 0), .33, .52, .03, .022); } }
    for (const q of [0, .2, .4, .6, h - .018]) b.caixa('laca', x0 + 1.53, y + q, .16, .3, .018, .32); b.caixa('laca', x0 + 1.53, y, .01, .3, h, .02); for (let i = 0; i < 6; i++) b.torno(['folha', 'vidro_fosco', 'terracota'][i % 3], x0 + 1.46 + (i % 2) * .13, y + .02 + Math.floor(i / 2) * .2, .17, [[.03, 0], [.034, .09], [.014, .14]], { seg: 10 });
    b.caixa('laca', x0 + 1.68 + (l - 1.68) / 2, y + .16, .16, l - 1.68, h - .16, .32); portasArmario(b, 'laca', x0 + 1.68, y + .16, .33, l - 1.68, h - .16, 1, {}); b.caixa('laca', x0 + 1.68 + (l - 1.68) / 2, y, .16, l - 1.68, .018, .32);
  }, { fixo: true }),
  fogao(b) { b.caixa('inox', 0, .06, .3, .74, .8, .58, { r: .008 }); b.caixa('tela_preta', 0, .2, .594, .56, .4, .006, { bate: false }); b.tubo('cromado', [[-.28, .66, .6], [-.28, .66, .64], [.28, .66, .64], [.28, .66, .6]], .01); for (let i = 0; i < 5; i++) { b.sup('preto', (u, v) => { const a = u * 6.2832; return [-.24 + i * .12 + Math.cos(a) * .02, .78 + Math.sin(a) * .02, .59 + v * .03]; }, 10, 1); b.bola('preto', -.24 + i * .12, .78, .62, .02, .02, .006, { seg: 10, seg2: 4 }); } b.caixa('vidro_fosco', 0, .862, .3, .74, .006, .56, { r: .002, bate: false }); for (const [x, z] of [[-.22, .18], [.22, .18], [-.22, .42], [.22, .42], [0, .3]]) { b.cil('preto', x, .868, z, .045, .015, { bate: false }); for (const a of [0, 90]) b.caixa('ferro', x, .885, z, .2, .008, .01, { ry: a + 45, bate: false }); } },
  bancada_cozinha: Object.assign((b, o) => { const l = o.l; b.caixa('granito_marrom', -.05, .74, .24, l - .1, .045, .48, { r: .012 }); b.cil('granito_marrom', l / 2 - .1, .7405, .24, .238, .044, { seg: 28 }); { const x = -l / 2 + .28; b.caixa('laca', x, .12, .23, .52, .62, .42); for (let i = 0; i < 4; i++) { b.caixa('laca', x, .125 + i * .153, .448, .51, .145, .018, { bate: false }); b.caixa('inox', x, .255 + i * .153, .46, .16, .01, .014, { bate: false }); } } }, { fixo: true }),
  aereo_pequeno: Object.assign(b => { b.colide = false; b.caixa('laca', -.2, 1.42, .16, .4, .78, .32); portasArmario(b, 'laca', -.4, 1.42, .33, .4, .78, 1, {}); b.caixa('laca', .27, 1.42, .15, .54, .02, .3); b.caixa('laca', .27, 1.74, .15, .54, .02, .3); b.caixa('laca', .53, 1.42, .15, .02, .34, .3); b.caixa('inox_escuro', .16, 1.44, .17, .3, .2, .26, { r: .01 }); b.caixa('tela_preta', .13, 1.46, .302, .2, .15, .004); b.torno('inox', .42, 1.44, .17, [[.06, 0], [.06, .1], [.03, .13]], { seg: 14 }); }, { fixo: true }),
  cadeira_branca(b) { b.caixa('esmalte', 0, .43, .02, .4, .03, .4, { r: .014 }); cadeiraPes(b, 'esmalte', .4, .4, .44, .014, .02); const f = (y, w) => b.sup('esmalte', (u, v) => { const x = (u - .5) * w; return [x, y + v * .08, -.17 - (1 - (2 * u - 1) ** 2) * .035 - (y - .4) * .16]; }, 10, 1); for (const y of [.74]) { f(y, .4); b.sup('esmalte', (u, v) => { const x = (u - .5) * .4; return [x, y + v * .08, -.185 - (1 - (2 * u - 1) ** 2) * .035 - (y - .4) * .16]; }, 10, 1, { inv: true }); } for (const s of [-1, 1]) b.tubo('esmalte', [[s * .19, .44, -.16], [s * .195, .82, -.24]], .013); },
  // ───────── serviço
  // fora do apartamento, ao lado da varanda da suíte 2: laje com mureta e as condensadoras dos splits (centro em x, z)
  area_tecnica: Object.assign((b, o) => {
    b.colide = false; const { l, p } = o; b.caixa('granito', 0, -.12, 0, l, .12, p); b.caixa('pastilha_azul', -l / 2 + .05, 0, 0, .1, 2.5, p); b.caixa('pastilha_azul', 0, 0, -p / 2 + .05, l, .85, .1);
    { const c = b.camada; b.camada = 'teto'; b.caixa('branco', 0, 2.5, 0, l, .06, p, { bate: false }); b.camada = c; }
    for (const z of [-.22, .38]) { b.caixa('esmalte', .12, .08, z, .8, .55, .3, { r: .02 }); b.torno('laca_sombra', -.06, .634, z, [[0, 0], [.1, 0], [.1, .006], [0, .006]], { seg: 18 }); for (const s of [-1, 1]) b.caixa('ferro', .12 + s * .28, 0, z, .05, .08, .3); }
  }, { fixo: true }),
  armario_simples: Object.assign((b, o) => { const { l, a, p } = o; b.caixa('laca', 0, .05, p / 2, l, a - .05, p - .02); b.caixa('laca_sombra', 0, 0, p / 2 - .02, l - .04, .05, p - .06, { bate: false }); b.caixa('laca', 0, .06, p, l - .008, a - .07, .018, { bate: false }); b.tubo('cromado', [[l / 2 - .06, a * .55, p + .01], [l / 2 - .06, a * .55, p + .035], [l / 2 - .06, a * .55 + .1, p + .035], [l / 2 - .06, a * .55 + .1, p + .01]], .006, { seg: 6 }); }, { fixo: true }),
  lavadora(b) {
    b.caixa('branco', 0, .03, .31, .62, .86, .6, { r: .025, passo: .2 }); b.caixa('tela_preta', 0, .888, .36, .54, .022, .46, { r: .01, bate: false }); b.caixa('laca_sombra', 0, .89, .08, .58, .1, .12, { r: .02, bate: false }); b.cil('cromado', .02, .985, .08, .03, .02, { bate: false });
    b.tubo('cromado', [[-.12, 1.12, 0], [-.12, 1.12, .07], [-.12, 1.06, .07]], .012, { seg: 8 });
  },
  secadora(b) {
    b.caixa('branco', 0, .02, .3, .6, .83, .58, { r: .02, passo: .2 }); b.caixa('laca_sombra', 0, .72, .592, .4, .09, .012, { r: .005, bate: false });
    const disco = (mat, r, z) => b.sup(mat, (u, v) => { const a = u * 6.2832; return [Math.cos(a) * r * v, .4 + Math.sin(a) * r * v, z]; }, 28, 2, { polo: () => [0, 0, 1], inv: true }); disco('inox_escuro', .22, .597); disco('tela_preta', .165, .601); b.bola('branco', 0, .765, .6, .028, .028, .014, { seg: 14, seg2: 5 });
  },
  tanque: Object.assign(b => { b.caixa('louca', 0, .5, .24, .54, .32, .46, { r: .04 }); b.caixa('laca_sombra', 0, .815, .26, .42, .006, .32, { bate: false }); b.torno('louca', 0, 0, .2, [[.12, 0], [.09, .5]], { seg: 16 }); torneira(b, 0, .95, .04); }, { fixo: true }),
  mesa_apoio(b) { b.caixa('branco', 0, .82, .22, .9, .03, .42); for (const sx of [-1, 1]) for (const z of [.04, .4]) b.caixa('branco', sx * .42, 0, z, .035, .82, .035); b.caixa('branco', 0, .4, .22, .84, .02, .38); b.caixa('estofado_azul', -.12, .85, .22, .5, .1, .3, { r: .04, bate: false }); },
  armario_dep: Object.assign(b => {
    // vista de quem entra: armário suspenso à esquerda, alto no canto direito, conjunto baixo+alto na parede da direita
    b.caixa('laca', -.42, .85, .16, .62, 1.7, .3, {}); for (const [y, h] of [[.86, 1.08], [1.96, .58]]) portasArmario(b, 'laca', -.73, y, .315, .62, h, 2, { par: true, pux: .11, puxy: y < 1 ? .05 : .08 });
    b.caixa('laca', .51, 0, .4, .5, 2.4, .8, {});
    for (const z of [.2, .6]) { b.caixa('laca', .252, .03, z, .012, 2.34, .39, { bate: false }); } for (const z of [.36, .44]) b.tubo('cromado', [[.25, 1.05, z], [.22, 1.05, z], [.22, 1.2, z], [.25, 1.2, z]], .006, { seg: 6 });
    b.caixa('laca', .53, 0, 1.48, .46, .85, 1.32, {}); b.caixa('madeira_escura', .52, .85, 1.48, .5, .03, 1.34, { bate: false }); b.caixa('laca', .57, .9, 1.48, .38, 1.4, 1.32, {}); for (const [i, z] of [1.04, 1.48, 1.92].entries()) { b.caixa('laca', .297, .04, z, .012, .78, .43, { bate: false }); b.caixa('laca', .377, .92, z, .012, 1.36, .43, { bate: false }); const p = z + (i === 2 ? -.17 : .17); b.tubo('cromado', [[.372, 1.4, p], [.345, 1.4, p], [.345, 1.55, p], [.372, 1.55, p]], .006, { seg: 6 }); }
  }, { fixo: true }),
  poltrona_azul(b) { const M = 'estofado_azul'; b.caixa(M, 0, .08, .36, .7, .32, .62, { r: .05, passo: .15 }); b.sup(M, (u, v) => { const a = Math.PI * (1.04 - u * 1.08), e = v < .5 ? 0 : 1, r = .37; return [Math.cos(a) * r, .1 + v * (.42 + .24 * Math.sin(Math.max(0, a))), .36 - Math.sin(a) * .33 + (Math.abs(Math.cos(a)) > .98 ? .1 : 0)]; }, 20, 4, { inv: false }); for (const s of [-1, 1]) b.caixa(M, s * .33, .08, .38, .14, .46, .62, { r: .065, passo: .15 }); b.caixa(M, 0, .1, .1, .74, .62, .18, { r: .085, passo: .15 }); b.caixa(M, 0, .38, .4, .5, .11, .54, { r: .045, fofo: .015, passo: .14 }); for (const s of [-1, 1]) for (const z of [.14, .6]) b.cil('preto', s * .28, 0, z, .025, .08, { bate: false }); almofada(b, 'almofada_amarela', 0, .48, .3, .32, { rx: -20, rz: 8 }); }
};

function compor(m, x, y, z, r) { const a = r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [c * m[0] - s * m[1], s * m[0] + c * m[1], x * m[0] + z * m[1] + m[2], -x * m[1] + z * m[0] + m[3], y + m[4]]; }
function cadeiraWindsor(b) {
  const M = 'madeira_escura'; b.caixa(M, 0, .42, 0, .42, .035, .42, { r: .016 }); b.caixa('estofado_cru', 0, .455, .01, .4, .04, .39, { r: .018, bate: false, passo: .14 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tubo(M, [[sx * .15, .42, sz * .15], [sx * .2, 0, sz * .2]], .016, { seg: 7 }); b.tubo(M, [[-.17, .2, 0], [.17, .2, 0]], .01, { seg: 6 });
  const P = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; P.push([-Math.cos(a) * .2, .5 + Math.sin(a) ** .8 * .44, -.19 - .11 * Math.sin(a)]); } b.tubo(M, P, .013, { seg: 7 }); for (let i = 1; i < 7; i++) { const x = -.2 + i * .4 / 7, a = Math.acos(-x / .2); b.tubo(M, [[x * .85, .44, -.18], [x, .5 + Math.sin(a) ** .8 * .44, -.19 - .11 * Math.sin(a)]], .006, { seg: 5 }); }
}
function cadeiraVime(b, alm) {
  const M = 'vime'; b.caixa(M, 0, .4, 0, .48, .045, .46, { r: .02, passo: .16 }); b.caixa('estofado_cru', 0, .445, .01, .44, .04, .42, { r: .018, bate: false, passo: .14 });
  b.sup(M, (u, v) => [(u - .5) * .46, .46 + v * .4, -.22 - v * .1 - (1 - (2 * u - 1) ** 2) * .05], 10, 5, { uv: [.46, .4] }); b.sup(M, (u, v) => [(u - .5) * .46, .46 + v * .4, -.235 - v * .1 - (1 - (2 * u - 1) ** 2) * .05], 10, 5, { uv: [.46, .4], inv: true });
  for (const s of [-1, 1]) { b.tubo(M, [[s * .23, 0, .22], [s * .24, .42, .2], [s * .26, .64, .16], [s * .25, .66, -.1], [s * .23, .86, -.33]], .014, { seg: 7 }); b.tubo(M, [[s * .22, .42, -.2], [s * .24, 0, -.26]], .014, { seg: 7 }); } b.tubo(M, [[-.23, .87, -.33], [0, .89, -.38], [.23, .87, -.33]], .015, { seg: 7 });
  if (alm) { almofada(b, 'almofada_azul', .06, .47, -.08, .36, { rx: -22, ry: 10 }); almofada(b, 'estofado_cru', -.06, .47, .02, .32, { rx: -26, ry: -14 }); }
}
function monitor(b, x, y, z, l, a, ry) { b.caixa('preto', x, y, z, .2, .012, .16, { bate: false, ry }); b.caixa('preto', x, y, z - .03, .04, .16, .03, { bate: false }); b.caixa('preto', x, y + .1, z, l, a, .03, { r: .005, ry }); const t = ry * Math.PI / 180; b.caixa('tela_preta', x + Math.sin(t) * .0155, y + .108, z + Math.cos(t) * .0155, l - .016, a - .018, .003, { r: .0005, ry, bate: false }); }
function cuba(b, x, y, z, rx = .21, rz = .16) { b.sup('louca', (u, v) => { const a = u * 6.2832, k = v < .25 ? 1 + v * .16 : (1 - v) / .75 * 1.04, h = v < .25 ? .016 * Math.sin(v * 4 * Math.PI / 2) : .016 - .07 * Math.sin((v - .25) / .75 * Math.PI / 2) * 0; return [x + Math.cos(a) * rx * k, y + h + (v >= .25 ? -(1 - k) * .012 : 0), z - Math.sin(a) * rz * k]; }, 28, 8, { polo: () => [0, 1, 0] }); b.cil('cromado', x, y + .004, z, .02, .004, { bate: false, seg: 12 }); }
function torneira(b, x, y, z, k = 1) { b.cil('cromado', x, y, z, .022, .03, { bate: false, seg: 12 }); b.tubo('cromado', [[x, y + .02, z], [x, y + .15 * k, z], [x, y + .19 * k, z + .03], [x, y + .19 * k, z + .09], [x, y + .15 * k, z + .115]], .011, { seg: 8 }); }
function chuveiroEm(b, x, z, s) { const P = s ? [[x, 2.02, z], [x + s * .22, 2.04, z], [x + s * .26, 1.98, z]] : [[x, 2.02, 0], [x, 2.04, .22], [x, 1.98, .26]]; b.tubo('cromado', P, .01); const q = P[2]; b.torno('cromado', q[0], q[1] - .06, q[2], [[.055, 0], [.05, .015], [.012, .06]], { seg: 16, bate: false }); }
