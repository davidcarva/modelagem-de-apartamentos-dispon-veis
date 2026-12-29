// Construtor de peças: caixas com quina arredondada, cilindros e superfícies curvas,
// agrupadas por cômodo + material + camada. O mesmo código roda no navegador e no Node (cálculo da luz),
// por isso a ordem dos vértices é sempre idêntica.
export class Construtor {
  constructor() { this.lotes = new Map(); this.colisoes = []; this.m = [1, 0, 0, 0]; this.sala = ''; this.camada = 'movel'; this.colide = true; }
  // posiciona o próximo móvel: x, y, z, rotação em graus
  local(x, y, z, r) { const a = r * Math.PI / 180; this.m = [Math.cos(a), Math.sin(a), x, z, y]; }
  p(x, y, z) { const [c, s, tx, tz, ty] = this.m; return [x * c + z * s + tx, y + ty, -x * s + z * c + tz]; }
  d(x, y, z) { const [c, s] = this.m; return [x * c + z * s, y, -x * s + z * c]; }
  lote(mat) {
    const k = this.sala + '|' + mat + '|' + this.camada;
    let l = this.lotes.get(k);
    if (!l) this.lotes.set(k, l = { sala: this.sala, mat, camada: this.camada, pos: [], nor: [], uv: [], idx: [], itens: [] });
    return l;
  }
  v(l, p, n, u, w) { const q = this.p(...p), m = this.d(...n); l.pos.push(q[0], q[1], q[2]); l.nor.push(m[0], m[1], m[2]); l.uv.push(u, w); return l.pos.length / 3 - 1; }
  bate(x0, y0, z0, x1, y1, z1) {
    if (!this.colide || y1 < .12 + (this.m[4] || 0) * 0 || this.camada === 'teto') return;
    const c = [this.p(x0, y0, z0), this.p(x1, y1, z1), this.p(x0, y0, z1), this.p(x1, y0, z0)];
    const xs = c.map(q => q[0]), zs = c.map(q => q[2]);
    const yy0 = c[0][1], yy1 = c[1][1];
    if (yy1 < .12 || yy0 > 1.75) return;
    this.colisoes.push([Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), this.camada, this.item ?? -1]);
  }
  // caixa: centro x,z e base y; w largura, h altura, d profundidade; o.r raio da quina; o.ry/o.rx rotação própria (graus)
  caixa(mat, x, y, z, w, h, d, o = {}) {
    const l = this.lote(mat), r = Math.min(o.r ?? .004, w / 2.01, h / 2.01, d / 2.01), n = r > .02 ? 3 : 1, passo = o.passo ?? .32;
    const eixo = L => { const a = []; for (let i = 0; i < n; i++) a.push(-L / 2 + r * i / n); const k = Math.max(1, Math.round((L - 2 * r) / passo)); for (let i = 0; i <= k; i++) a.push(-L / 2 + r + (L - 2 * r) * i / k); for (let i = n - 1; i >= 0; i--) a.push(L / 2 - r * i / n); return a; };
    const E = [eixo(w), eixo(h), eixo(d)], H = [w / 2, h / 2, d / 2];
    const ry = (o.ry || 0) * Math.PI / 180, rx = (o.rx || 0) * Math.PI / 180, rz = (o.rz || 0) * Math.PI / 180;
    const gira = ([a, b, c]) => {
      let t; if (rz) { t = a * Math.cos(rz) - b * Math.sin(rz); b = a * Math.sin(rz) + b * Math.cos(rz); a = t; }
      if (rx) { t = b * Math.cos(rx) - c * Math.sin(rx); c = b * Math.sin(rx) + c * Math.cos(rx); b = t; }
      if (ry) { t = a * Math.cos(ry) + c * Math.sin(ry); c = -a * Math.sin(ry) + c * Math.cos(ry); a = t; } return [a, b, c];
    };
    const uv0 = o.uv0 || [0, 0], inteira = o.inteira;
    for (let e = 0; e < 3; e++) for (const s of [1, -1]) {
      if (o.sem && o.sem.includes((s > 0 ? '+' : '-') + 'xyz'[e])) continue;
      const [a, b] = e === 0 ? [2, 1] : e === 1 ? [0, 2] : [0, 1];
      const A = E[a], B = E[b], base = l.pos.length / 3;
      for (const pb of B) for (const pa of A) {
        const q = [0, 0, 0]; q[e] = s * H[e]; q[a] = pa; q[b] = pb;
        const c = q.map((t, i) => Math.max(-H[i] + r, Math.min(H[i] - r, t)));
        let nn = q.map((t, i) => t - c[i]); const L = Math.hypot(...nn) || 1; nn = nn.map(t => t / L);
        let f = c.map((t, i) => t + nn[i] * r);
        if (o.fofo) { const u = pa / H[a], w2 = pb / H[b]; f[e] += s * o.fofo * (1 - u * u) * (1 - w2 * w2); }
        const g = gira(f), gn = gira(nn);
        const U = inteira ? (pa * (e === 2 ? s : e === 0 ? -s : 1) / H[a] + 1) / 2 : pa + H[a] + uv0[0], V = inteira ? (pb / H[b] + 1) / 2 : pb + H[b] + uv0[1];
        this.v(l, [x + g[0], y + h / 2 + g[1], z + g[2]], gn, o.vert ? V : U, o.vert ? U : V);
      }
      const na = A.length; const inv = (e === 0 ? 1 : e === 1 ? 1 : -1) * s > 0;
      for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < na - 1; i++) {
        const p0 = base + j * na + i, p1 = p0 + 1, p2 = p0 + na, p3 = p2 + 1;
        inv ? l.idx.push(p0, p2, p1, p1, p2, p3) : l.idx.push(p0, p1, p2, p1, p3, p2);
      }
    }
    if (o.bate !== false) { const R = Math.abs(ry) > .1 ? Math.max(w, d) / 2 * .85 : 0; this.bate(x - (R || w / 2), y, z - (R || d / 2), x + (R || w / 2), y + h, z + (R || d / 2)); }
    return this;
  }
  // superfície paramétrica f(u,v) -> [x,y,z]
  sup(mat, f, nu, nv, o = {}) {
    const l = this.lote(mat), base = l.pos.length / 3, e = 1e-3, k = o.uv || [1, 1], s = o.inv ? -1 : 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v);
      const a = f(Math.min(1, u + e), v), b = f(Math.max(0, u - e), v), c = f(u, Math.min(1, v + e)), d = f(u, Math.max(0, v - e));
      const A = a.map((t, q) => t - b[q]), C = c.map((t, q) => t - d[q]);
      let n = [A[1] * C[2] - A[2] * C[1], A[2] * C[0] - A[0] * C[2], A[0] * C[1] - A[1] * C[0]]; const L = Math.hypot(...n);
      n = L > 1e-12 ? n.map(t => s * t / L) : (o.polo ? o.polo(u, v) : [0, 1, 0]);
      this.v(l, p, n, u * k[0], v * k[1]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; s > 0 ? l.idx.push(a, b, c, b, d, c) : l.idx.push(a, c, b, b, c, d); }
    return this;
  }
  // sólido de revolução: perfil [[raio, altura], ...] de baixo para cima
  torno(mat, x, y, z, perfil, o = {}) {
    const seg = o.seg ?? 20, ex = o.ex ?? 1, ez = o.ez ?? 1;
    for (let i = 0; i < perfil.length - 1; i++) {
      const [r0, h0] = perfil[i], [r1, h1] = perfil[i + 1];
      this.sup(mat, (u, v) => { const a = -u * 2 * Math.PI, r = r0 + (r1 - r0) * v; return [x + Math.cos(a) * r * ex, y + h0 + (h1 - h0) * v, z + Math.sin(a) * r * ez]; }, seg, o.nv ?? 1, { uv: [2 * Math.PI * Math.max(r0, r1), Math.hypot(r1 - r0, h1 - h0)], polo: () => [0, r1 < r0 ? 1 : -1, 0] });
    }
    const R = Math.max(...perfil.map(p => p[0])), h = Math.max(...perfil.map(p => p[1]));
    if (o.bate !== false) this.bate(x - R * ex, y, z - R * ez, x + R * ex, y + h, z + R * ez);
    return this;
  }
  cil(mat, x, y, z, r, h, o = {}) { return this.torno(mat, x, y, z, [[0, 0], [r, 0], [o.r2 ?? r, h], [0, h]], o); }
  bola(mat, x, y, z, rx, ry, rz, o = {}) { return this.sup(mat, (u, v) => { const a = -u * 2 * Math.PI, b = (v - .5) * Math.PI; return [x + Math.cos(a) * Math.cos(b) * rx, y + Math.sin(b) * ry, z + Math.sin(a) * Math.cos(b) * rz]; }, o.seg ?? 14, o.seg2 ?? 8, { uv: [rx * 6, ry * 3], polo: (u, v) => [0, v > .5 ? 1 : -1, 0] }); }
  // tubo ao longo de pontos
  tubo(mat, pts, r, o = {}) {
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], D = b.map((t, q) => t - a[q]), L = Math.hypot(...D) || 1, d = D.map(t => t / L);
      const h = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
      let e1 = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]]; const l1 = Math.hypot(...e1); e1 = e1.map(t => t / l1);
      const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
      this.sup(mat, (u, v) => { const t = u * 2 * Math.PI; return a.map((c, q) => c + D[q] * v + r * (Math.cos(t) * e1[q] + Math.sin(t) * e2[q])); }, o.seg ?? 8, Math.max(1, Math.round(L / .35)), { uv: [r * 6.3, L] });
    }
    if (o.bate) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), zs = pts.map(p => p[2]); this.bate(Math.min(...xs), Math.min(...ys), Math.min(...zs), Math.max(...xs), Math.max(...ys), Math.max(...zs)); }
    return this;
  }
}
