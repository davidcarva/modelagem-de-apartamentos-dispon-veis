// Motor da visita 3D: monta a cena, cuida da luz, da caminhada e da maquete.
import * as THREE from '../vendor/three.min.js';
import { montarCena } from '../nucleo/montagem.js';
import { dentro, areaPol } from '../nucleo/estrutura.js';
import { MAT } from '../nucleo/materiais.js';
import { ACABAMENTOS, PAPEL, NOME_MOVEL } from '../nucleo/acabamentos.js';
import { textura, texturaPredio } from './texturas.js';

const V3 = THREE.Vector3, lerp = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t), CEL = .1;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function criarVisita({ tela, planta, base, aoTrocarComodo = () => { }, aoMover = () => { }, aoCarregar = () => { } }) {
  const celular = matchMedia('(pointer: coarse)').matches, fraco = semPlaca();
  const render = new THREE.WebGLRenderer({ canvas: tela, antialias: !fraco, alpha: true, powerPreference: 'high-performance' });
  render.toneMapping = THREE.AgXToneMapping; render.toneMappingExposure = 1.95; render.setClearColor(0, 0);
  let dpr = Math.min(devicePixelRatio || 1, fraco ? .8 : celular ? 1.75 : 2); render.setPixelRatio(dpr);
  const aniso = Math.min(8, render.capabilities.getMaxAnisotropy()), cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, .05, 400); cam.rotation.order = 'YXZ';

  aoCarregar(.05); const buf = await (await fetch(base + 'luz.bin')).arrayBuffer(); aoCarregar(.45); await pausa();
  const nc = new DataView(buf).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nc))); let o = 4 + nc; const partes = cab.partes.map(n => { const p = new Uint8Array(buf, o, n); o += n; return p; });
  const G = montarCena(planta); aoCarregar(.6); await pausa();
  const mapaLuz = p => { const [w, h] = cab.mapa, d = new Uint8Array(w * h * 4); for (let i = 0, j = 0; i < p.length; i += 3, j += 4) { d[j] = p[i]; d[j + 1] = p[i + 1]; d[j + 2] = p[i + 2]; d[j + 3] = 255; } const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const luz = [mapaLuz(partes[0]), mapaLuz(partes[2]), mapaLuz(partes[4])], uLuz = { value: luz[0] }, uLuzA = { value: luz[0] }, uMix = { value: 1 }, uPiso = { value: 0 };
  if (cab.mapa[0] !== G.mapa[0] || cab.mapa[1] !== G.mapa[1]) console.warn('A planta mudou depois do cálculo da luz. Rode: npm run assar');

  // ── materiais: luz pré-calculada (mapa ou por vértice) + reflexo do próprio cômodo
  const pmrem = new THREE.PMREMGenerator(render), vazia = new THREE.Scene(); vazia.background = new THREE.Color('#9a9a98');
  const sondaPadrao = pmrem.fromScene(vazia, 0, .1, 10, { size: 128 }).texture, sondas = {}, mats = new Map();
  const caixa = {}; for (const c of planta.comodos) { const xs = c.pol.map(p => p[0]), zs = c.pol.map(p => p[1]); caixa[c.id] = [new V3(Math.min(...xs), 0, Math.min(...zs)), new V3(Math.max(...xs), c.altura || planta.pe_direito, Math.max(...zs)), new V3(...c.sonda)]; } caixa.fora = [new V3(-50, -9, -50), new V3(50, 30, 50), new V3(0, 5, 0)];
  function material(nome, sala, comMapa, passa) { // passa: '' normal, 'cor' e 'casca' só enquanto o móvel some ou volta
    const k = nome + '|' + sala + '|' + comMapa + (passa ? '|' + passa : ''); if (mats.has(k)) return mats.get(k); const d = MAT[nome];
    let m; if (d.emite) m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...d.emite) }); else {
      m = new THREE.MeshStandardMaterial({ color: d.tex && !['tecido', 'matelasse'].includes(d.tex) ? '#fff' : d.cor, roughness: d.rug, metalness: d.met || 0, side: d.dupla ? THREE.DoubleSide : THREE.FrontSide, envMap: sondas[sala]?.texture || sondaPadrao });
      if (d.tex) m.map = textura(d.tex, d.esc, aniso); if (d.opac) { m.transparent = true; m.opacity = d.opac; m.depthWrite = false; if (d.vidro) m.side = THREE.FrontSide; }
      const [mn, mx, ps] = caixa[sala] || caixa.fora;
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, { uLuz, uLuzA, uMix, uPiso, uMin: { value: mn }, uMax: { value: mx }, uPos: { value: ps } });
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo;\n${comMapa ? 'attribute vec2 uvl; varying vec2 vUvl;' : 'attribute vec4 irr; attribute vec4 irrA; uniform float uMix; varying vec3 vIrr;'}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvMundo = position;\n${comMapa ? 'vUvl = uvl;' : `vec3 li = mix( irrA.rgb, irr.rgb, uMix ); vIrr = li * li * ${cab.escala.toFixed(1)};`}`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; uniform vec3 uMin, uMax, uPos; uniform float uPiso;\n${comMapa ? 'uniform sampler2D uLuz, uLuzA; uniform float uMix; varying vec2 vUvl;' : 'varying vec3 vIrr;'}`)
          .replace('#include <clipping_planes_fragment>', comMapa || d.vidro ? '#include <clipping_planes_fragment>' : `#include <clipping_planes_fragment>
            if ( length( vViewPosition ) < mix( .2, .5, fract( sin( dot( floor( gl_FragCoord.xy ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) ) ) discard; // ao passar por um móvel ou porta, ele se desfaz perto da câmera`)
          .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
            { vec3 q = clamp( vMundo, uMin + .01, uMax - .01 ); vec3 iv = 1. / ( reflectVec + step( abs( reflectVec ), vec3( 1e-5 ) ) * 1e-4 ); vec3 a = ( uMax - q ) * iv, b = ( uMin - q ) * iv, m = max( a, b ); reflectVec = normalize( q + reflectVec * min( min( m.x, m.y ), m.z ) - uPos ); }`))
          .replace('#include <lights_fragment_maps>', `vec3 luzAqui = ${comMapa ? `mix( texture2D( uLuzA, vUvl ).rgb, texture2D( uLuz, vUvl ).rgb, uMix ); luzAqui *= luzAqui * ${cab.escala.toFixed(1)}` : (d.vidro ? 'vec3( .35 )' : 'vIrr')};
            luzAqui = max( luzAqui, vec3( uPiso ) ); irradiance += luzAqui * PI; radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix( .3, 1., clamp( dot( luzAqui, vec3( .5 ) ), 0., 1. ) );`);
      }; m.customProgramCacheKey = () => 'v' + comMapa + !!d.vidro;
    } m.userData.sala = sala; if (passa) { m.transparent = true; m.userData.opac = d.opac || 1; if (passa === 'casca') m.colorWrite = false; } mats.set(k, m); return m;
  }
  // ── estrutura
  const grupos = { base: new THREE.Group(), teto: new THREE.Group(), movel: new THREE.Group(), fixo: new THREE.Group(), fora: new THREE.Group(), corte: new THREE.Group(), pele: new THREE.Group() }; Object.values(grupos).forEach(g => cena.add(g));
  const porMat = new Map(), trocaveis = [], pecas = [], lustres = []; for (const f of G.faces) { const k = [f.mat, f.sala, f.tipo === 'teto' ? 'teto' : f.tipo === 'fora' ? 'pele' : 'base', f.tipo === 'piso'].join('|'); if (!porMat.has(k)) porMat.set(k, []); porMat.get(k).push(f); }
  for (const [k, fs] of porMat) {
    const [mat, sala, gr] = k.split('|'), P = [], N = [], U = [], L = []; const [W, H] = cab.mapa;
    for (const f of fs) { const n = [f.u[1] * f.v[2] - f.u[2] * f.v[1], f.u[2] * f.v[0] - f.u[0] * f.v[2], f.u[0] * f.v[1] - f.u[1] * f.v[0]], du = f.o[0] * f.u[0] + f.o[2] * f.u[2], dv = f.tipo === 'piso' ? -f.o[2] : 0; for (const [s, t] of f.tri) { P.push(...f.o.map((c, i) => c + f.u[i] * s + f.v[i] * t)); N.push(...n); U.push(s + du, t + dv); L.push((f.lm[0] + s / f.w * f.lm[2]) / W, (f.lm[1] + t / f.h * f.lm[3]) / H); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('uvl', new THREE.Float32BufferAttribute(L, 2));
    const me = new THREE.Mesh(g, material(mat, sala, true)); grupos[gr].add(me); if (gr === 'base' && PAPEL[mat]) trocaveis.push({ me, mat, sala, papel: PAPEL[mat] });
  }
  // ── móveis e esquadrias
  const fixos = []; let ia = 0, ib = 0; const irr4 = (p, i, n) => { const a = new Uint8Array(n * 4); for (let q = 0; q < n; q++) { a[q * 4] = p[i + q * 3]; a[q * 4 + 1] = p[i + q * 3 + 1]; a[q * 4 + 2] = p[i + q * 3 + 2]; } return new THREE.BufferAttribute(a, 4, true); };
  for (const l of G.lotes) {
    const n = l.pos.length / 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(l.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(l.uv, 2)); g.setIndex(l.idx);
    const a = irr4(partes[1], ia, n); ia += n * 3; g.setAttribute('irr', a); g.setAttribute('irrA', a); const m = new THREE.Mesh(g, material(l.mat, l.sala, false)); if (MAT[l.mat].opac) m.renderOrder = MAT[l.mat].vidro ? 2 : 1;
    if (l.camada !== 'movel') { fixos.push([g, a, irr4(partes[3], ib, n), l.sala]); ib += n * 3; } m.userData.itens = l.itens; m.userData.lote = [l.mat, l.sala]; m.userData.idx = l.idx; if (l.itens.length && l.camada !== 'teto') pecas.push(m); if (l.camada === 'teto') lustres.push(m); grupos[{ movel: 'movel', fixo: 'fixo', teto: 'teto', obra: 'base' }[l.camada]].add(m);
  }
  // ── topo das paredes na maquete
  let sombra; const PX = [...planta.contorno, ...planta.comodos.flatMap(c => c.pol)].map(p => p[0]), PZ = [...planta.contorno, ...planta.comodos.flatMap(c => c.pol)].map(p => p[1]), CX = (Math.min(...PX) + Math.max(...PX)) / 2, CZ = (Math.min(...PZ) + Math.max(...PZ)) / 2; // centro da planta
  { const s = new THREE.Shape(planta.contorno.map(p => new THREE.Vector2(p[0], -p[1]))); for (const c of planta.comodos) if (!c.altura) s.holes.push(new THREE.Path(c.pol.map(p => new THREE.Vector2(p[0], -p[1])))); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, planta.pe_direito, 0); grupos.corte.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#34383a', toneMapped: false })));
    const L = [], lin = (P, y) => P.forEach((p, i) => { const q = P[(i + 1) % P.length]; L.push(p[0], y, p[1], q[0], y, q[1]); }); for (const c of planta.comodos) if (!c.altura) lin(c.pol, planta.pe_direito + .004); lin(planta.contorno, planta.pe_direito + .004); const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); grupos.corte.add(new THREE.LineSegments(gl, new THREE.LineBasicMaterial({ color: '#fff', toneMapped: false })));
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), k = 512 / 24; x.filter = 'blur(20px)'; x.fillStyle = 'rgba(38,36,32,.62)'; const F = P => { x.beginPath(); P.forEach(p => x.lineTo((p[0] - CX + 12) * k, (p[1] - CZ + 12) * k)); x.fill(); }; F(planta.contorno); planta.comodos.forEach(c => F(c.pol)); sombra = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); sombra.position.set(CX, -.5, CZ); grupos.corte.add(sombra); }
  const vista = await exterior(grupos.fora, planta, base, aniso); aoCarregar(.8); await pausa();

  // ── grade de caminhada
  const xs = planta.comodos.flatMap(c => c.pol.map(p => p[0])), zs = planta.comodos.flatMap(c => c.pol.map(p => p[1])), X0 = Math.min(...xs) - .3, Z0 = Math.min(...zs) - .3, NX = Math.ceil((Math.max(...xs) + .3 - X0) / CEL), NZ = Math.ceil((Math.max(...zs) + .3 - Z0) / CEL);
  const passagens = planta.vaos.filter(v => v.y[0] === 0 && !(v.porta && v.porta.fechada)); let nivel = 0, livre; const fora_ = new Set();
  const noAr = (x, z) => planta.comodos.some(c => dentro(c.pol, x, z)) || passagens.some(v => x > v.x[0] - .06 && x < v.x[1] + .06 && z > v.z[0] - .06 && z < v.z[1] + .06);
  const nMov = G.colisoes; // caixas de todos os móveis
  const escondido = (camada, item) => (nivel > 0 && camada === 'movel') || (nivel > 1 && camada === 'fixo') || fora_.has(item);
  function montarGrade() {
    const ar = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) ar[j * NX + i] = noAr(X0 + (i + .5) * CEL, Z0 + (j + .5) * CEL) ? 1 : 0;
    livre = new Uint8Array(NX * NZ); for (let j = 2; j < NZ - 2; j++) for (let i = 2; i < NX - 2; i++) { let ok = 1; for (let b = -2; b <= 2 && ok; b++) for (let a = -2; a <= 2; a++) if (a * a + b * b <= 5 && !ar[(j + b) * NX + i + a]) { ok = 0; break; } livre[j * NX + i] = ok; }
    const r = .11; for (const c of nMov) { if (escondido(c[4], c[5])) continue; for (let j = Math.max(0, Math.floor((c[1] - r - Z0) / CEL)); j <= Math.min(NZ - 1, Math.floor((c[3] + r - Z0) / CEL)); j++) for (let i = Math.max(0, Math.floor((c[0] - r - X0) / CEL)); i <= Math.min(NX - 1, Math.floor((c[2] + r - X0) / CEL)); i++) livre[j * NX + i] = 0; }
    // só vale a maior área ligada (evita ilhas atrás de móveis)
    let maior = null, tamM = 0; const visto = new Uint8Array(NX * NZ); for (let s = 0; s < livre.length; s++) { if (!livre[s] || visto[s]) continue; const v = [s], f = [s]; visto[s] = 1; while (f.length) { const k = f.pop(); for (const d of [1, -1, NX, -NX]) if (livre[k + d] && !visto[k + d]) { visto[k + d] = 1; f.push(k + d); v.push(k + d); } } if (v.length > tamM) { tamM = v.length; maior = v; } } livre = new Uint8Array(NX * NZ); for (const k of maior || []) livre[k] = 1;
  }
  // caminhada solta: só as paredes seguram; móveis e folhas de porta não
  const RAIO = .14, VOLTA = [...Array(12)].map((_, i) => [Math.cos(i * Math.PI / 6) * RAIO, Math.sin(i * Math.PI / 6) * RAIO]), semParede = (x, z) => noAr(x, z) && VOLTA.every(([a, b]) => noAr(x + a, z + b));
  const solta = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) solta[j * NX + i] = semParede(X0 + (i + .5) * CEL, Z0 + (j + .5) * CEL) ? 1 : 0;
  function perto(x, z, sala, M = livre) { const i0 = Math.floor((x - X0) / CEL), j0 = Math.floor((z - Z0) / CEL); let m = -1, d = 1e9; for (let r = 0; r < 40; r++) { for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= NX || j >= NZ || !M[j * NX + i] || (sala && !dentro(sala.pol, X0 + (i + .5) * CEL, Z0 + (j + .5) * CEL))) continue; const q = (i - i0) ** 2 + (j - j0) ** 2; if (q < d) { d = q; m = j * NX + i; } } if (m >= 0 && r * r > d) break; } return m; }
  const pt = k => [X0 + (k % NX + .5) * CEL, Z0 + (Math.floor(k / NX) + .5) * CEL], eLivre = (x, z, M = livre) => M === solta ? semParede(x, z) : M[Math.floor((z - Z0) / CEL) * NX + Math.floor((x - X0) / CEL)];
  function rota(a, b, M = livre) { // A* com atalho em linha reta
    if (a < 0 || b < 0) return null; const g = new Float32Array(NX * NZ).fill(1e9), de = new Int32Array(NX * NZ).fill(-1), F = [[0, a]], bx = b % NX, bz = Math.floor(b / NX); g[a] = 0; const feito = new Uint8Array(NX * NZ);
    while (F.length) { let m = 0; for (let i = 1; i < F.length; i++) if (F[i][0] < F[m][0]) m = i; const [, k] = F[m]; F[m] = F[F.length - 1]; F.pop(); if (feito[k]) continue; feito[k] = 1; if (k === b) break; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const q = k + dz * NX + dx; if (!M[q] || feito[q] || (dx && dz && (!M[k + dx] || !M[k + dz * NX]))) continue; const c = g[k] + Math.hypot(dx, dz); if (c < g[q]) { g[q] = c; de[q] = k; F.push([c + Math.hypot(q % NX - bx, Math.floor(q / NX) - bz), q]); } } }
    if (a !== b && de[b] < 0) return null; let P = [b], k = b; while (k !== a) { k = de[k]; P.push(k); } P = P.reverse().map(pt); const S = [P[0]]; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && !reto(P[i], P[j], M)) j--; S.push(P[j]); i = j; } return S;
  }
  function reto(a, b, M = livre) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05); for (let i = 0; i <= n; i++) if (!eLivre(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), M)) return false; return true; }
  montarGrade();

  // ── estado
  const V = { imersivo: false, nSondas: 0 };
  const alt = 1.56, st = { modo: 'maquete', x: 0, z: 0, yaw: 0, pitch: -.06, comodo: null, rota: null, alvo: null, trans: null }, orb = { az: .55, pol: .72, dist: 28, cx: CX, cz: CZ - .2, gira: !quieto && !fraco }, teclas = {};
  let sujo = 3, ativo = true, larg = 1, altu = 1; const pedir = (n = 2) => { sujo = Math.max(sujo, n); };
  const comodoEm = (x, z) => { const c = planta.comodos.find(c => dentro(c.pol, x, z)); return c ? c.id : null; };
  const camInterior = () => { cam.position.set(st.x, alt, st.z); cam.rotation.set(st.pitch, st.yaw, 0); };
  const DESLOCA = .205, recuo = (a, lado) => Math.max(1, (lado ? 1.86 : 1.22) / a); // na página larga, a maquete fica à direita do texto
  const camOrbita = (f = recuo(cam.aspect, cam.view?.enabled)) => { const s = Math.sin(orb.pol); cam.position.set(orb.cx + Math.sin(orb.az) * s * orb.dist * f, Math.cos(orb.pol) * orb.dist * f, orb.cz + Math.cos(orb.az) * s * orb.dist * f); cam.lookAt(orb.cx, orb.alvoY ?? 0, orb.cz); };
  function mostrar(m) { const d = m === 'dentro', nv = anima ? Math.min(anima.de, nivel) : nivel; grupos.teto.visible = grupos.fora.visible = grupos.pele.visible = d; grupos.corte.visible = !d; uPiso.value = d ? .02 : .3; grupos.movel.visible = nv < 1; grupos.fixo.visible = nv < 2; for (const m of lustres) m.visible = nv < 2; }
  function atualizarComodo() { const c = comodoEm(st.x, st.z); if (c && c !== st.comodo) { st.comodo = c; vista(c); sondar(); aoTrocarComodo(c); } }
  function fov() { cam.fov = st.modo === 'maquete' ? 34 : (cam.aspect < 1 ? 80 : 68); cam.updateProjectionMatrix(); }
  function medir() { cam.clearViewOffset(); const r = tela.parentElement.getBoundingClientRect(); larg = Math.max(1, r.width); altu = Math.max(1, r.height); render.setSize(larg, altu, false); cam.aspect = larg / altu; fov(); if (!V.imersivo && larg > 900) cam.setViewOffset(larg, altu, -larg * DESLOCA, 0, larg, altu); pedir(3); }
  medir(); new ResizeObserver(() => { const r = tela.parentElement.getBoundingClientRect(); if (Math.max(1, r.width) === larg && Math.max(1, r.height) === altu) return; medir(); desenharJa(); }).observe(tela.parentElement);
  function desenharJa() { st.trans ? aplicarVoo() : st.modo === 'maquete' ? camOrbita() : camInterior(); render.render(cena, cam); } // redesenha no mesmo instante em que o tamanho muda, sem quadro vazio

  // ── voo entre a maquete e a primeira pessoa: uma curva só (s: 0 maquete, 1 dentro), percorrida nos dois sentidos
  // o véu esconde a paisagem com a cor do fundo e se abre durante a descida; o teto e as paredes de fora entram quando a câmera cruza a altura do teto, de perfil, sem aparecer de repente
  const ALTO = planta.pe_direito, veu = new THREE.Mesh(new THREE.SphereGeometry(13, 32, 20).scale(1, .55, 1), new THREE.MeshBasicMaterial({ color: '#ebeae7', side: THREE.BackSide, transparent: true, depthWrite: false, toneMapped: false })); veu.position.set(CX, 1.3, CZ); veu.renderOrder = .5; veu.visible = false; cena.add(veu);
  const degrau = (a, b, s) => suave(Math.min(1, Math.max(0, (s - a) / (b - a)))), frente = (p, q, d) => new V3(0, 0, -d).applyQuaternion(q).add(p);
  // r: onde a maquete aparece na tela; sem r, na tela inteira
  function tracarVoo(r) {
    const W = innerWidth, H = innerHeight, q = r || { x: 0, y: 0, width: W, height: H }, lado = !!r && q.width > 900, a = q.width / q.height;
    camInterior(); cam.updateMatrixWorld(); const p1 = cam.position.clone(), q1 = cam.quaternion.clone(); cam.clearViewOffset(); camOrbita(recuo(a, lado)); const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), chao = p0.y - frente(p0, q0, 1).y;
    const a0 = frente(p0, q0, chao > .05 ? (p0.y - 1) / chao : orb.dist), a1 = frente(p1, q1, 2.5), e0 = new THREE.Spherical().setFromVector3(p0.clone().sub(a0)), e1 = new THREE.Spherical().setFromVector3(p1.clone().sub(a1)); e1.theta = e0.theta + Math.atan2(Math.sin(e1.theta - e0.theta), Math.cos(e1.theta - e0.theta));
    const desce = q => Math.asin(-frente(new V3(), q, 1).y); return { p1, a0, a1, e0, e1, y0: desce(q0), y1: desce(q1), alt0: q.height, cx0: q.x + q.width * (lado ? .5 + DESLOCA : .5), cy0: q.y + q.height / 2 };
  }
  function poseVoo(T, s, c = cam) {
    const giro = lerp(T.e0.theta, T.e1.theta, s), cai = lerp(T.y0, T.y1, degrau(.35, 1, s)), g = alvoT.lerpVectors(T.a0, T.a1, degrau(0, .8, s)), R = T.e0.radius * (T.e1.radius / T.e0.radius) ** s, m = degrau(.2, .7, s), y = g.y + Math.sin(cai) * R - T.p1.y;
    c.position.set(lerp(g.x + Math.sin(giro) * Math.cos(cai) * R, T.p1.x, m), T.p1.y + (1 + Math.max(0, y)) ** (1 - s ** 3) - 1, lerp(g.z + Math.cos(giro) * Math.cos(cai) * R, T.p1.z, m)); c.rotation.set(-cai, giro, 0); return c;
  }
  function aplicarVoo() {
    const T = st.trans, s = suave(T.t); poseVoo(T, s); const k = degrau(0, 1, s), t0 = Math.tan(17 * Math.PI / 180) * altu / T.alt0, t1 = Math.tan((cam.aspect < 1 ? 80 : 68) * Math.PI / 360); cam.fov = Math.atan(t0 * (t1 / t0) ** k) * 360 / Math.PI;
    const j = 1 - degrau(0, .7, s); cam.setViewOffset(larg, altu, (larg / 2 - T.cx0) * j, (altu / 2 - T.cy0) * j, larg, altu);
    const d = cam.position.y < ALTO; if (d !== T.dentro) { T.dentro = d; mostrar(d ? 'dentro' : 'maquete'); } uPiso.value = lerp(.3, .02, degrau(.2, 1, s)); sombra.material.opacity = 1 - degrau(.2, .6, s); veu.visible = d; veu.material.opacity = 1 - degrau(T.corte, 1, s);
  }
  function partir(T, t, sentido, fim) {
    let s = 0; while (s < 1 && poseVoo(T, s).position.y > ALTO) s += .01; T.corte = Math.min(s, .9); // ponto em que cruza o teto
    Object.assign(T, { t, sentido, fim, dentro: null }); st.trans = T; st.modo = 'transicao'; vel.x = vel.z = vel.g = 0; marca.visible = false; st.rota = st.alvo = null;
  }
  function chegar() { const T = st.trans; st.trans = null; veu.visible = false; sombra.material.opacity = 1; cam.clearViewOffset(); if (T.sentido > 0) { st.modo = 'dentro'; mostrar('dentro'); fov(); camInterior(); st.comodo = null; atualizarComodo(); } else { T.fim?.(); maquete(); medir(); desenharJa(); return; } T.fim?.(); }
  function voar(id, r, arrumar, fim) {
    if (st.trans) return; despir(); const c = planta.comodos.find(c => c.id === id) || planta.comodos[0]; postar(c); if (!comSonda.has(c.id)) { fila = [c.id]; passoSonda(); } // o reflexo do cômodo sai antes de a câmera se mexer
    const T = tracarVoo(r); vista(c.id); arrumar?.(); medir(); if (quieto) { entrar(id, true); fim?.(); return; } partir(T, 0, 1, fim); aplicarVoo(); render.render(cena, cam); pedir(3);
  }
  function subir(r, fim) { if (st.trans) { st.trans.sentido = -1; st.trans.fim = fim; return; } despir(); const T = tracarVoo(r); medir(); if (quieto) { fim?.(); maquete(); medir(); desenharJa(); return; } partir(T, 1, -1, fim); aplicarVoo(); render.render(cena, cam); pedir(3); }


  function olharPara(x, z) { return Math.atan2(-(x - st.x), -(z - st.z)); }
  const inclina = c => c.altura ? -.05 : Math.abs(areaPol(c.pol)) < 4.2 ? -.3 : -.1; let alvoP = null;
  const alvoT = new THREE.Vector3();
  function entrar(id, imediato) {
    if (st.modo === 'maquete' && !imediato && !quieto) return voar(id);
    postar(planta.comodos.find(c => c.id === id) || planta.comodos[0]); st.modo = 'dentro'; st.trans = null; mostrar('dentro'); fov(); camInterior(); st.comodo = null; atualizarComodo(); pedir(3);
  }
  function postar(c) { const k = c.camera; let q = perto(k[0], k[1], c, solta); if (q < 0) q = perto(k[0], k[1], null, solta); [st.x, st.z] = pt(q); st.yaw = olharPara(k[2], k[3]); st.pitch = inclina(c); st.rota = null; st.alvo = null; }
  function maquete() { cam.clearViewOffset(); vel.x = vel.z = vel.g = 0; st.modo = 'maquete'; st.trans = null; st.rota = null; st.comodo = null; mostrar('maquete'); fov(); aoTrocarComodo(null); pedir(3); }
  // indo a um cômodo, contorna os móveis; no clique, vai direto ao ponto, passando por cima deles
  function andarAte(x, z, olhar, depressa) {
    const aqui = planta.comodos.find(c => c.id === comodoEm(st.x, st.z)), de = M => { const k = aqui ? perto(st.x, st.z, aqui, M) : -1; return k < 0 ? perto(st.x, st.z, null, M) : k; }, la = planta.comodos.find(c => c.id === comodoEm(x, z)), ate = M => { const k = la ? perto(x, z, la, M) : -1; return k < 0 ? perto(x, z, null, M) : k; };
    let r = olhar && (!la || perto(x, z, la) >= 0) && rota(de(livre), ate(livre)); if (r && semParede(x, z) && reto(r.at(-1), [x, z], solta)) r.push([x, z]); if (!r) { r = rota(de(solta), ate(solta), solta); if (r) { if (semParede(x, z) && reto(r.at(-2) || r[0], [x, z], solta)) r[r.length - 1] = [x, z]; if (r.length === 1) r.unshift([st.x, st.z]); else if (reto([st.x, st.z], r.at(-1), solta)) r = [[st.x, st.z], r.at(-1)]; } } if (!r) return false; vel.x = vel.z = 0; const L = r.reduce((s, p, i) => i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0, 0); if (quieto) { [st.x, st.z] = r[r.length - 1]; if (olhar) st.yaw = olharPara(...olhar); atualizarComodo(); pedir(3); return true; } if (olhar) alvoP = inclina(planta.comodos.find(c => c.id === comodoEm(...r[r.length - 1])) || planta.comodos[0]); st.rota = { r, i: 1, v: depressa ? Math.max(2.2, L / 3.6) : Math.max(1.7, L / 3), L, olhar }; st.alvo = null; pedir(3); return true; }
  function irPara(id) { const c = planta.comodos.find(c => c.id === id); if (!c) return; if (st.modo !== 'dentro') return entrar(id); if (!andarAte(c.camera[0], c.camera[1], [c.camera[2], c.camera[3]], true)) entrar(id, true); }
  // ── reforma: esvaziar, tirar móveis um a um e trocar acabamentos
  const caixaItem = new Map(); for (const c of G.colisoes) if (c[5] >= 0) { const k = caixaItem.get(c[5]); caixaItem.set(c[5], k ? [Math.min(k[0], c[0]), Math.min(k[1], c[1]), Math.max(k[2], c[2]), Math.max(k[3], c[3])] : c.slice(0, 4)); }
  for (const m of pecas) for (const [it, a, b] of m.userData.itens) if (!caixaItem.has(it)) { const p = m.geometry.attributes.position, k = [1e9, 1e9, -1e9, -1e9]; for (let i = a; i < b; i++) { const v = m.userData.idx[i], x = p.getX(v), z = p.getZ(v); k[0] = Math.min(k[0], x); k[1] = Math.min(k[1], z); k[2] = Math.max(k[2], x); k[3] = Math.max(k[3], z); } caixaItem.set(it, k); }
  function refazerLuz() { // onde um móvel saiu, a sombra dele sai junto
    const base = [partes[0], partes[2], partes[4]], t = luz[nivel], d = t.image.data, p = base[nivel]; for (let i = 0, j = 0; i < p.length; i += 3, j += 4) { d[j] = p[i]; d[j + 1] = p[i + 1]; d[j + 2] = p[i + 2]; }
    const W = cab.mapa[0]; for (const it of fora_) { const m = planta.moveis[it], fixo = pecas.some(q => grupos.fixo === q.parent && q.userData.itens.some(i => i[0] === it)), alvo = base[fixo ? 2 : Math.max(1, nivel)], k = caixaItem.get(it); if (!k || alvo === p) continue;
      for (const f of G.faces) { if (f.sala !== m.s) continue; const [x0, y0, w, h] = f.lm; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (x + .5) / w * f.w, q = (y + .5) / h * f.h, px = f.o[0] + f.u[0] * s + f.v[0] * q, pz = f.o[2] + f.u[2] * s + f.v[2] * q, dd = Math.hypot(Math.max(k[0] - px, 0, px - k[2]), Math.max(k[1] - pz, 0, pz - k[3])), a = 1 - Math.min(1, Math.max(0, (dd - .25) / .7)); if (a <= 0) continue; const i = (y0 + y) * W + x0 + x; for (let e = 0; e < 3; e++) d[i * 4 + e] = Math.max(d[i * 4 + e], lerp(d[i * 4 + e], alvo[i * 3 + e], a)); } } }
    t.needsUpdate = true; uLuz.value = t;
  }
  function refazerPecas() { for (const m of pecas) { const alg = m.userData.itens.some(i => fora_.has(i[0])); if (!alg && !m.userData.mexida) continue; m.userData.mexida = alg; const a = m.geometry.index.array; a.set(m.userData.idx); if (alg) for (const [it, i0, i1] of m.userData.itens) if (fora_.has(it)) a.fill(0, i0, i1); m.geometry.index.needsUpdate = true; } }
  function mudou() { refazerPecas(); refazerLuz(); for (const [g, a, b, sala] of fixos) {
      const R = nivel ? [] : [...fora_].filter(i => planta.moveis[i].s === sala).map(i => caixaItem.get(i)).filter(Boolean); if (!R.length) { g.setAttribute('irr', nivel ? b : a); continue; }
      const n = a.array.slice(), p = g.attributes.position; for (let i = 0; i < p.count; i++) for (const k of R) { const d = Math.hypot(Math.max(k[0] - p.getX(i), 0, p.getX(i) - k[2]), Math.max(k[1] - p.getZ(i), 0, p.getZ(i) - k[3])), t = 1 - Math.min(1, Math.max(0, (d - .25) / .7)); if (t > 0) for (let e = 0; e < 3; e++) n[i * 4 + e] = Math.max(n[i * 4 + e], lerp(n[i * 4 + e], b.array[i * 4 + e], t)); } g.setAttribute('irr', new THREE.BufferAttribute(n, 4, true)); } mostrar(st.modo === 'maquete' ? 'maquete' : 'dentro'); montarGrade(); refazerSondas(); pedir(3); }
  // ── sumir e voltar: os móveis descem perdendo a opacidade, e a luz do cômodo muda junto
  // cada peça é desenhada duas vezes: a casca marca a profundidade e a cor entra por cima, para não se ver o miolo do móvel
  const DESCE = .55, DURA = .6, VOO = 1.35; let anima = null;
  const emCena = (a, b) => { const x = Math.min(a, b), y = Math.max(a, b); return [...(x < 1 && y > 0 ? grupos.movel.children : []), ...(x < 2 && y > 1 ? [...grupos.fixo.children, ...lustres] : [])]; };
  function vestir(m) { const [mat, sala] = m.userData.lote, cor = material(mat, sala, false, 'cor'), u = m.userData; if (u.rasa === undefined) { m.geometry.computeBoundingBox(); u.rasa = m.geometry.boundingBox.max.y < .09; } u.antes = [m.material, m.renderOrder]; m.material = cor; if (!MAT[mat].opac) { m.renderOrder = .2; u.casca ||= Object.assign(new THREE.Mesh(m.geometry, material(mat, sala, false, 'casca')), { renderOrder: .1 }); m.add(u.casca); } }
  function despir() { if (!anima) return; for (const m of anima.L) { [m.material, m.renderOrder] = m.userData.antes; if (m.userData.casca) m.remove(m.userData.casca); m.position.y = 0; } uMix.value = 1; anima = null; }
  function passoAnima(dt) { const A = anima; A.t = Math.min(1, Math.max(0, A.t + (A.some ? dt : -dt) / DURA)); const e = suave(A.t), l = suave(Math.min(1, A.t * 1.6)); uMix.value = A.some ? l : 1 - l; /* a sombra sai um pouco antes do móvel */ for (const m of A.L) { m.position.y = m.userData.rasa ? 0 : -DESCE * e; m.material.opacity = m.material.userData.opac * (1 - e); } if (A.t === (A.some ? 1 : 0)) { despir(); mostrar(st.modo === 'maquete' ? 'maquete' : 'dentro'); sondar(); } }
  function nivelar(n, suavemente) {
    if (!suavemente || quieto || n === nivel) { despir(); nivel = n; mudou(); return; }
    const de = nivel, t = anima ? anima.t : n > de ? 0 : 1, la = uLuz.value, ia = fixos.map(f => f[0].attributes.irr); despir(); nivel = n; mudou(); if (fila.length && st.modo === 'dentro') passoSonda(); // o reflexo novo sai antes de começar, para não travar no meio
    uLuzA.value = la; fixos.forEach((f, i) => f[0].setAttribute('irrA', ia[i])); anima = { de, t, some: n > de, L: emCena(de, n) }; anima.L.forEach(vestir); passoAnima(0); mostrar(st.modo === 'maquete' ? 'maquete' : 'dentro'); pedir(3);
  }
  // deixa prontos os programas da placa de vídeo usados só na animação
  // desenha uma vez a vista de dentro (some no mesmo instante) e faz os reflexos aos poucos, para o voo não engasgar
  function aquecer() { if (st.modo !== 'maquete') return; mostrar('dentro'); const L = []; cena.traverse(m => { if (m.frustumCulled) { m.frustumCulled = false; L.push(m); } }); render.render(cena, cam); for (const m of L) m.frustumCulled = true; mostrar('maquete'); camOrbita(); render.render(cena, cam); }
  function adiantar() { if (st.modo !== 'maquete' || !ativo || ptr.size) return setTimeout(adiantar, 600); const c = ['sala', ...planta.comodos.map(c => c.id)].find(i => planta.comodos.some(c => c.id === i) && !comSonda.has(i)); if (!c) return; const t0 = performance.now(); fila = [c]; passoSonda(); fila = []; if (performance.now() - t0 < 120) setTimeout(adiantar, 350); }
  const ensaiar = () => { if (anima || quieto) return; const g = new THREE.Group(); for (const m of emCena(0, 2)) { const [mat, sala] = m.userData.lote; g.add(new THREE.Mesh(m.geometry, material(mat, sala, false, 'cor'))); } render.compileAsync(g, cam, cena).catch(() => { }); };
  function remover(it) { fora_.add(it); mudou(); return { item: it, nome: NOME_MOVEL[planta.moveis[it].t] || 'Móvel' }; }
  function devolver(it) { it === undefined ? fora_.clear() : fora_.delete(it); mudou(); }
  const escolhas = { piso: {}, parede: {}, revest: {} };
  function acabar(papel, id, sala) { const op = ACABAMENTOS[papel].opcoes.find(o => o.id === id); for (const t of trocaveis) { if (t.papel !== papel || (sala && t.sala !== sala)) continue; escolhas[papel][t.sala] = id; let mat = op.mat || t.mat; if (op.cor) { mat = 'tinta_' + id; MAT[mat] ||= { cor: op.cor, rug: .92 }; } t.me.material = material(mat, t.sala, true); } refazerSondas(); pedir(3); }
  function limparReforma() { fora_.clear(); nivel = 0; for (const p in escolhas) acabar(p, 'atual'); mudou(); }
  function resumoReforma() {
    const R = []; if (nivel) R.push(['', 'só os planejados', 'tudo vazio'][nivel]); if (fora_.size && nivel < 2) R.push('sem: ' + [...new Set([...fora_].map(i => NOME_MOVEL[planta.moveis[i].t]))].join(', ').toLowerCase());
    for (const p in escolhas) { const g = {}, tot = new Set(trocaveis.filter(t => t.papel === p).map(t => t.sala)).size; for (const [s, id] of Object.entries(escolhas[p])) if (id !== 'atual') (g[id] ||= []).push(planta.comodos.find(c => c.id === s)?.nome); for (const id in g) R.push(`${ACABAMENTOS[p].nome.toLowerCase()}: ${ACABAMENTOS[p].opcoes.find(o => o.id === id).nome.toLowerCase()} (${g[id].length === tot ? 'em tudo' : g[id].join(', ')})`); } return R.join('; ');
  }

  // ── reflexos: uma sonda por cômodo, feita aos poucos
  let fila = [], veloz = null; const tam = fraco ? 64 : celular ? 128 : 256;
  const comSonda = new Set();
  function sondar() { if (st.comodo && !comSonda.has(st.comodo) && !fila.includes(st.comodo)) fila.unshift(st.comodo); if (veloz) for (const c of planta.comodos) if (!comSonda.has(c.id) && !fila.includes(c.id)) fila.push(c.id); }
  function refazerSondas() { comSonda.clear(); fila = []; sondar(); }
  function passoSonda() {
    const t0 = performance.now(), id = fila.shift(), c = planta.comodos.find(c => c.id === id); if (!c) return; comSonda.add(id); const antes = [grupos.teto.visible, grupos.fora.visible, grupos.pele.visible, grupos.corte.visible], tm = render.toneMapping; mostrar('dentro'); vista(id); render.toneMapping = THREE.NoToneMapping;
    const t = pmrem.fromScene(cena, 0, .05, 300, { size: tam, position: new V3(...c.sonda) }); render.toneMapping = tm;[grupos.teto.visible, grupos.fora.visible, grupos.pele.visible, grupos.corte.visible] = antes; uPiso.value = antes[0] ? .02 : .3; vista(st.comodo);
    for (const m of mats.values()) if (m.userData.sala === id && m.envMap) m.envMap = t.texture; sondas[id]?.dispose(); sondas[id] = t; if (veloz === null && ++V.nSondas > 1) { veloz = !fraco && performance.now() - t0 < 90; sondar(); } pedir(2);
  }

  // ── entrada do usuário
  let ptr = new Map(), arrasto = null, pinca = 0; const raio = new THREE.Raycaster();
  tela.addEventListener('pointerdown', e => { tela.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); arrasto = { x: e.clientX, y: e.clientY, d: 0, t: performance.now() }; if (ptr.size === 2) pinca = distP(); tela.focus({ preventScroll: true }); });
  const distP = () => { const [a, b] = [...ptr.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  tela.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId) || !arrasto) return; const a = ptr.get(e.pointerId), dx = e.clientX - a[0], dy = e.clientY - a[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); arrasto.d += Math.abs(dx) + Math.abs(dy);
    if (ptr.size === 2) { const d = distP(); if (st.modo === 'maquete') orb.dist = Math.min(30, Math.max(8, orb.dist * pinca / d)); else if (st.modo === 'dentro' && pinca) impulso((d - pinca) / 45); pinca = d; arrasto.d = 99; pedir(); return; }
    if (st.modo === 'maquete') { orb.gira = false; orb.az -= dx * .008; orb.pol = Math.min(1.25, Math.max(.05, orb.pol - dy * .0066)); } else if (st.modo === 'dentro') { const k = cam.fov / altu * Math.PI / 180 * 1.55; st.yaw += dx * k; st.pitch = Math.min(1.1, Math.max(-1.2, st.pitch + dy * k)); if (st.rota) st.rota.livre = true; st.alvo = null; } pedir();
  });
  const largar = e => { if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); if (e.type === 'pointerup' && arrasto && arrasto.d < 8 && performance.now() - arrasto.t < 600) clique(e); if (!ptr.size) arrasto = null; }; tela.addEventListener('pointerup', largar); tela.addEventListener('pointercancel', largar);
  tela.addEventListener('wheel', e => { if (st.modo === 'maquete') { if (!V.imersivo) return; orb.dist = Math.min(30, Math.max(8, orb.dist * (1 + e.deltaY * .0008))); } else if (st.modo === 'dentro') { impulso(-Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 60)); } e.preventDefault(); pedir(); }, { passive: false });
  function clique(e) {
    const r = tela.getBoundingClientRect(); raio.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
    if (V.anotando) { const a = apontar(); if (a) V.aoAnotar?.(a); return; }
    if (st.modo === 'maquete') { const t = -(cam.position.y - .3) / raio.ray.direction.y, id = comodoEm(raio.ray.origin.x + raio.ray.direction.x * t, raio.ray.origin.z + raio.ray.direction.z * t); if (id) V.aoClicarComodo?.(id); return; }
    if (st.modo !== 'dentro') return; const h = raio.intersectObjects([...grupos.base.children, ...(nivel < 1 ? grupos.movel.children : []), ...(nivel < 2 ? grupos.fixo.children : [])].filter(m => !MAT_TRANSP(m)), false)[0]; if (!h) return; if (V.tirando) { const it = h.object.userData.itens?.find(i => h.faceIndex * 3 >= i[1] && h.faceIndex * 3 < i[2]); if (it) V.aoTirar?.(remover(it[0])); return; } const p = h.point.clone().addScaledVector(raio.ray.direction, -.15); if (andarAte(p.x, p.z)) { marca.position.set(...(q => [q[0], .02, q[1]])(st.rota?.r.at(-1) || [p.x, p.z])); marca.visible = !!st.rota; }
  }
  // ── modo de revisão (revisao.js): diz o que está sob o clique e volta à mesma vista depois
  const vistaAtual = () => st.modo === 'maquete' ? { modo: 'maquete', az: orb.az, pol: orb.pol, dist: orb.dist } : { modo: 'dentro', x: st.x, z: st.z, yaw: st.yaw, pitch: st.pitch };
  function verDe(v) { if (v.modo === 'maquete') { Object.assign(orb, { az: v.az, pol: v.pol, dist: v.dist, gira: false }); if (st.modo !== 'maquete') maquete(); } else { st.modo = 'dentro'; st.trans = st.rota = st.alvo = null; marca.visible = false; mostrar('dentro'); fov(); st.x = v.x; st.z = v.z; st.yaw = v.yaw; st.pitch = v.pitch; st.comodo = null; camInterior(); atualizarComodo(); } pedir(3); }
  function apontar() {
    if (st.trans) return null; const T = raio.intersectObjects(Object.values(grupos).filter(g => g.visible && g !== grupos.fora && g !== grupos.corte).flatMap(g => g.children), false), h = T.find(t => !MAT_TRANSP(t.object)) || T[0], vista = vistaAtual();
    if (!h) return st.modo === 'dentro' ? { sala: st.comodo, alvo: 'Vista de fora', item: null, ponto: null, vista } : null;
    const p = h.point, q = p.clone().addScaledVector(raio.ray.direction, -.06), u = h.object.userData, sala = comodoEm(q.x, q.z) || comodoEm(p.x, p.z) || h.object.material.userData.sala, it = u.itens?.find(i => h.faceIndex * 3 >= i[1] && h.faceIndex * 3 < i[2]); let alvo = 'Móvel', vao = '';
    if (!it && !u.itens) alvo = h.face.normal.y > .9 ? 'Piso' : h.face.normal.y < -.9 ? 'Teto' : 'Parede';
    else if (!it) { const d = v => Math.hypot(Math.max(v.x[0] - p.x, 0, p.x - v.x[1]), Math.max(v.z[0] - p.z, 0, p.z - v.z[1])), v = planta.vaos.reduce((a, b) => d(b) < d(a) ? b : a); if (p.y < .08) alvo = 'Rodapé'; else if (d(v) < .9) { vao = v.id; alvo = v.correr ? 'Porta de correr' : v.janela ? 'Janela' : 'Porta'; } else alvo = 'Fechamento da varanda'; }
    return { sala, alvo, vao, item: it ? it[0] : null, ponto: p.toArray(), vista };
  }
  const MAT_TRANSP = m => m.material.transparent; const marca = new THREE.Mesh(new THREE.RingGeometry(.11, .15, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, depthWrite: false })); marca.visible = false; marca.renderOrder = 3; cena.add(marca);
  const COD = { KeyW: 'f', ArrowUp: 'f', KeyS: 't', ArrowDown: 't', KeyA: 'e', KeyD: 'd', ArrowLeft: 'ge', ArrowRight: 'gd', KeyQ: 'ge', KeyE: 'gd', ShiftLeft: 'corre', ShiftRight: 'corre' };
  addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !V.imersivo || e.ctrlKey || e.metaKey) return; const k = COD[e.code]; if (k && st.modo === 'dentro') { teclas[k] = true; st.rota = null; marca.visible = false; e.preventDefault(); pedir(); } }); addEventListener('keyup', e => { delete teclas[COD[e.code]]; }); addEventListener('blur', () => { for (const k in teclas) delete teclas[k]; });
  // anda em passos curtos; ao encostar numa parede, desliza por ela em vez de parar
  const vel = { x: 0, z: 0, g: 0 };
  function impulso(f) { st.rota = null; marca.visible = false; vel.x -= Math.sin(st.yaw) * f * 3.4; vel.z -= Math.cos(st.yaw) * f * 3.4; const v = Math.hypot(vel.x, vel.z); if (v > 5) { vel.x *= 5 / v; vel.z *= 5 / v; } pedir(); }
  function tentar(dx, dz) {
    const L = Math.hypot(dx, dz), n = Math.ceil(L / .04), a0 = Math.atan2(dz, dx); let andou = false;
    for (let i = 0; i < n; i++) for (const g of [0, .26, -.26, .52, -.52, .79, -.79, 1.05, -1.05, 1.31, -1.31, 1.5, -1.5]) { const p = L / n * Math.cos(g), x = st.x + Math.cos(a0 + g) * p, z = st.z + Math.sin(a0 + g) * p; if (semParede(x, z) || (!semParede(st.x, st.z) && noAr(x, z))) { st.x = x; st.z = z; andou = true; break; } }
    if (andou) atualizarComodo(); return andou;
  }
  const angulo = (a, b) => ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;

  // ── laço: só desenha quando algo muda
  // parado, a imagem é refeita uma vez em resolução cheia (importa em máquina fraca)
  let ant = 0, lento = 0, nitido = false, repouso = 0; const cheio = Math.min(devicePixelRatio || 1, 2);
  const resolucao = v => { nitido = v; render.setPixelRatio(v ? cheio : dpr); render.setSize(larg, altu, false); };
  function quadro(t) {
    requestAnimationFrame(quadro); const dt = Math.min(.05, (t - ant) / 1000); const bruto = t - ant; ant = t; if (!ativo) return; let anda = false;
    if (st.trans) { const T = st.trans; T.t = Math.min(1, Math.max(0, T.t + T.sentido * dt / VOO)); if (T.t === (T.sentido > 0 ? 1 : 0)) chegar(); else aplicarVoo(); anda = true; }
    else if (st.modo === 'maquete') { if (orb.gira) { orb.az += dt * .07; anda = true; } camOrbita(); }
    else {
      const T = teclas, F = (T.f ? 1 : 0) - (T.t ? 1 : 0), D = (T.d ? 1 : 0) - (T.e ? 1 : 0), Q = Math.hypot(F, D) || 1, V0 = T.corre ? 4 : 2.4, s = Math.sin(st.yaw), c = Math.cos(st.yaw), k = 1 - Math.exp(-dt * 10);
      vel.x += ((-s * F + c * D) / Q * V0 - vel.x) * k; vel.z += ((-c * F - s * D) / Q * V0 - vel.z) * k; vel.g += (((T.ge ? 1 : 0) - (T.gd ? 1 : 0)) * 2.5 - vel.g) * k;
      if (Math.abs(vel.g) > .01) { st.yaw += vel.g * dt; st.alvo = null; anda = true; } else vel.g = 0; if (Math.hypot(vel.x, vel.z) > .02) { if (!tentar(vel.x * dt, vel.z * dt)) vel.x = vel.z = 0; anda = true; } else vel.x = vel.z = 0;
      const R = st.rota; if (R) { let p = R.v * dt; while (p > 0 && R.i < R.r.length) { const [a, b] = R.r[R.i], d = Math.hypot(a - st.x, b - st.z); if (d <= p) { st.x = a; st.z = b; p -= d; R.i++; } else { st.x += (a - st.x) / d * p; st.z += (b - st.z) / d * p; p = 0; } } if (R.i < R.r.length && !R.livre && (R.olhar || R.L > 2.2)) { const [a, b] = R.r[R.i]; st.yaw += angulo(st.yaw, olharPara(a, b)) * Math.min(1, dt * 4.2); st.pitch = lerp(st.pitch, -.08, Math.min(1, dt * 2)); } atualizarComodo(); if (R.i >= R.r.length) { if (R.olhar && !R.livre) st.alvo = olharPara(...R.olhar); st.rota = null; marca.visible = false; } anda = true; }
      if (st.alvo !== null) { const d = angulo(st.yaw, st.alvo); st.yaw += d * Math.min(1, dt * 4); if (alvoP !== null) st.pitch = lerp(st.pitch, alvoP, Math.min(1, dt * 4)); anda = true; if (Math.abs(d) < .01) st.alvo = null; } camInterior();
    }
    if (anima) { passoAnima(dt); anda = true; } if (anda) pedir(2); if (fila.length && !st.trans && !anima && st.modo === 'dentro') passoSonda(); if (sujo <= 0) { if (!nitido && dpr < cheio && !st.trans && !fila.length && ++repouso > 9) { resolucao(true); render.render(cena, cam); } return; } repouso = 0; if (nitido) resolucao(false); sujo--; render.render(cena, cam); aoMover(st, orb); V.aoQuadro?.();
    if (anda && bruto > 42 && bruto < 400 && !fila.length) { if (++lento > 40 && dpr > .6) { dpr = Math.max(.6, dpr - .3); render.setPixelRatio(dpr); medir(); lento = 0; } } else if (lento) lento -= .5;
  }
  mostrar('maquete'); requestAnimationFrame(quadro); aquecer(); aoCarregar(1); setTimeout(ensaiar, 900); setTimeout(adiantar, 300);
  const projetar = (x, y, z) => { const v = new V3(x, y, z).project(cam); return [(v.x + 1) / 2 * larg, (1 - v.y) / 2 * altu, v.z < 1]; };
  // planta humanizada: a própria cena vista de cima, sem perspectiva
  function retratoPlanta(l, x0, z0, w, h) {
    const a = Math.round(l * h / w), antes = [st.modo === 'dentro'], o = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, .1, 60); o.position.set(x0 + w / 2, 30, z0 + h / 2); o.up.set(0, 0, -1); o.lookAt(x0 + w / 2, 0, z0 + h / 2);
    mostrar('maquete'); render.setPixelRatio(1); render.setSize(l, a, false); render.render(cena, o); nitido = false; const c = document.createElement('canvas'); c.width = l; c.height = a; c.getContext('2d').drawImage(tela, 0, 0); render.setPixelRatio(dpr); medir(); mostrar(antes[0] ? 'dentro' : 'maquete'); render.render(cena, cam); return c;
  }
  // imagem do que está na tela agora, para dissolver uma vista na outra
  function copia() { render.render(cena, cam); const c = document.createElement('canvas'); c.width = tela.width; c.height = tela.height; c.getContext('2d').drawImage(tela, 0, 0); return c; }
  Object.assign(V, { copia, voar, subir, medir, _pose: poseVoo, retratoPlanta, vistaAtual, verDe, entrar, irPara, maquete, projetar, estado: st, orbita: orb, planta, andarAte, pedir, pausar: v => { ativo = !v; pedir(3); }, _cam: cam, _render: render, _olhar(x, z, yaw, pitch, y) { st.x = x; st.z = z; st.yaw = yaw; st.pitch = pitch; pedir(3); }, nivelar, remover, devolver, acabar, resumoReforma, tirados: () => fora_.size, animando: () => anima ? anima.t : null, nivel: () => nivel, escolhas, limparReforma, pronto: () => !fila.length && !st.trans && !st.rota && sujo <= 0, _grade: () => { let o = ''; for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) o += livre[j * NX + i] ? '#' : noAr(X0 + (i + .5) * CEL, Z0 + (j + .5) * CEL) ? '.' : ' '; o += '\n'; } return o; } }); return V;
}
// computador sem placa de vídeo: começa com menos resolução
function semPlaca() { try { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return /swiftshader|llvmpipe|software|basic render/i.test(n); } catch { return false; } }
const pausa = () => new Promise(r => setTimeout(r));

// ── paisagem: volumes genéricos parecidos com os das fotos; na suíte 2, a foto real da vista
async function exterior(g, planta, base, aniso) {
  const B = (c, m) => new THREE.MeshBasicMaterial({ color: c, map: m || null }), ceu = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 p; void main(){ float h = normalize(p).y; vec3 c = mix(vec3(1.25,1.42,1.6), vec3(.34,.66,1.35), smoothstep(0.,.55,h)); c = mix(vec3(.62,.72,.6), c, smoothstep(-.04,.02,h)); gl_FragColor = vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' })); g.add(ceu);
  const vol = new THREE.Group(); g.add(vol); if (planta.paisagem) { const a = planta.paisagem.gira * Math.PI / 180, cx = 7.7, cz = 6.6, C = Math.cos(a), S = Math.sin(a); vol.rotation.y = a; vol.position.set(cx - (cx * C + cz * S), 0, cz - (-cx * S + cz * C)); } // lado para onde a sala olha
  const chao = new THREE.Mesh(new THREE.CircleGeometry(160, 40).rotateX(-Math.PI / 2), B('#7d8a72')); chao.position.y = -9; vol.add(chao);
  const rua = new THREE.Mesh(new THREE.PlaneGeometry(200, 8).rotateX(-Math.PI / 2), B('#75777b')); rua.position.set(0, -8.9, -13); vol.add(rua); const muro = new THREE.Mesh(new THREE.BoxGeometry(70, 4.2, .4), B('#bdb8ac')); muro.position.set(10, -7, -18); vol.add(muro);
  const P = (x, z, w, d, h, c, j, nx, ny, f) => { const t = texturaPredio(c, j, nx, ny, f), l = B('#fff', t), s = B('#c9ccd2', t), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [s, s, B('#aaa'), B('#aaa'), l, l]); m.position.set(x, h / 2 - 9, z); vol.add(m); };
  P(1, -44, 17, 15, 74, '#a7a39b', '#33414c', 5, 24, '#c9c4ba'); P(19, -52, 14, 13, 40, '#c98436', '#3c4350', 4, 13, '#e8e2d6'); P(33, -78, 14, 14, 76, '#5d6675', '#232c3a', 5, 26); P(48, -66, 13, 13, 62, '#e6e6e4', '#56636f', 5, 22, '#cfcfcc'); P(-24, -84, 15, 15, 78, '#e9e9e8', '#53616e', 6, 27); P(-46, -62, 14, 14, 66, '#dcdcd9', '#4b5864', 5, 22, '#33466f'); P(66, -100, 18, 16, 92, '#f0efec', '#5b6875', 6, 30); P(14, -112, 16, 16, 88, '#b34a3c', '#e4ded6', 5, 28);
  P(-4, 44, 24, 14, 62, '#e8e8e6', '#4f5c68', 7, 20, '#d2d3d2'); P(24, 56, 16, 16, 78, '#d9d6cf', '#46535f', 5, 26); P(-34, 50, 15, 15, 70, '#eceae5', '#55616c', 5, 24, '#c48f3b'); P(-58, 10, 16, 16, 74, '#e4e3df', '#4d5a66', 5, 25); P(-52, -24, 14, 14, 58, '#c79344', '#efe9dd', 4, 19);
  const ico = new THREE.IcosahedronGeometry(1, 4), n = 170, im = new THREE.InstancedMesh(ico, new THREE.ShaderMaterial({ vertexShader: 'varying vec3 n; varying vec3 c; varying vec3 pp; void main(){ n = normal; c = instanceColor; vec3 w = position; vec3 q = w * (1. + .12*sin(w.x*9.+w.y*7.)+.09*sin(w.z*13.+w.x*5.)+.06*sin(w.y*23.+w.z*19.)); pp = q; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(q,1.); }', fragmentShader: 'varying vec3 n; varying vec3 c; varying vec3 pp; float h(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9,78.2,37.7)))*43758.5); } void main(){ float f = .62*h(pp*24.)+.38*h(pp*55.); float l = (.55+.7*f)*( .42 + .62*max(0., dot(normalize(n), normalize(vec3(.42,.8,-.3))))); gl_FragColor = vec4(c*l,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), r = i => { const t = Math.sin(i * 91.7) * 43758.5; return t - Math.floor(t); };
  for (let i = 0; i < n; i++) { const tras = i % 4 === 0, x = -48 + r(i) * 104, z = tras ? 22 + r(i + 500) * 14 : -20 - r(i + 500) * 16, s = 1.6 + r(i + 900) * 2.4; M.compose(new V3(x, -8.6 + s * .9 + r(i + 77) * 2, z), q, new V3(s, s * (.8 + r(i + 3) * .4), s)); im.setMatrixAt(i, M); im.setColorAt(i, new THREE.Color().setHSL(.27 + r(i + 40) * .06, .42, .13 + r(i + 20) * .09)); } vol.add(im);
  // foto real tirada da janela da suíte 2
  const V = planta.vista; let foto = null; if (V) { try { const t = await new THREE.TextureLoader().loadAsync(base + V.foto); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; const d = 90, tm = d * Math.tan(V.abertura / 2 * Math.PI / 180) * 2, AMP = 3.4; foto = new THREE.Mesh(new THREE.PlaneGeometry(tm * AMP, tm * AMP), new THREE.ShaderMaterial({ uniforms: { t: { value: t } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ vec2 q = (u-.5)*3.4+.5; float m = 1.-abs(mod(q.x,2.)-1.); float b = max(max(-q.x, q.x-1.), max(-q.y, 0.)); vec3 c = textureLod(t,vec2(clamp(m,.02,.98),clamp(q.y,.004,.985)), smoothstep(-.03,.1,b)*7.).rgb; c = mix(c, vec3(.78,.86,.92), smoothstep(0.,.5,b)*.55); float a = (1.-smoothstep(1.02,1.5,q.y))*(1.-smoothstep(1.2,1.5,abs(q.x-.5))); gl_FragColor = vec4(c, a);\n#include <colorspace_fragment>\n }' })); foto.position.set(V.de[0], 1.6, V.de[1]); foto.rotation.order = 'YXZ'; foto.rotation.set(V.inclina * Math.PI / 180, V.gira * Math.PI / 180, 0); foto.translateZ(-d); g.add(foto); } catch { } }
  return id => { const f = !!foto && V.comodos.includes(id); if (foto) foto.visible = f; vol.visible = !f; };
}
