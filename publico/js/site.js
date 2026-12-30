// Página do imóvel: planta, fotos, ficha, formulário e controles da visita 3D.
import { criarVisita } from './visita.js';
import { textura } from './texturas.js';
import { MAT } from '../nucleo/materiais.js';
import { ACABAMENTOS, PAPEL } from '../nucleo/acabamentos.js';
const $ = s => document.querySelector(s), slug = document.body.dataset.imovel, base = `/i/${slug}/`;
const el = (t, p = {}, ...f) => { const e = Object.assign(document.createElement(t), p); for (const [k, v] of Object.entries(p.at || {})) e.setAttribute(k, v); e.append(...f.filter(x => x != null)); return e; };
const im = (nome, alt, peq) => el('img', { src: `${base}fotos/${nome}${peq ? '-p' : ''}.webp`, alt, loading: 'lazy', decoding: 'async' });
const real = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const [I, P] = await Promise.all([fetch('/api/imovel/' + slug).then(r => r.json()), fetch(base + 'planta.json').then(r => r.json())]);
const nome = id => P.comodos.find(c => c.id === id)?.nome || '';

// ── medição do funil (sem cookies: vale só enquanto a aba está aberta)
const guarda = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch { } } };
let sessao = guarda.get('sessao'); if (!sessao) guarda.set('sessao', sessao = Math.random().toString(36).slice(2) + Date.now().toString(36));
const visitados = new Map(), unicos = new Set(), inicio = Date.now();
function evento(tipo, detalhe = '') { const k = tipo + detalhe; if (unicos.has(k)) return; unicos.add(k); fetch('/api/evento', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessao, imovel: slug, tipo, detalhe }) }).catch(() => { }); }
evento('abriu');

// ── textos vindos do imovel.json
for (const [n, t] of I.fatos) $('#fatos').append(el('li', {}, el('b', { textContent: n }), t));
for (const g of I.ficha) $('#ficha').append(el('div', { className: 'grupo' }, el('h3', { textContent: g.grupo }), el('ul', {}, ...g.itens.map(i => el('li', { textContent: i })))));
{ const L = (a, b) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b })), dl = el('dl'); if (I.preco) dl.append(L('Valor de venda', real(I.preco))); I.custos.forEach(([a, v]) => dl.append(L(a, real(v)))); dl.append(L('Total por mês', real(I.custos.reduce((s, c) => s + c[1], 0)))); $('#custos').append(el('h3', { textContent: I.preco ? 'Valores' : 'Custos por mês' }), dl, I.preco ? null : el('p', { textContent: 'O valor de venda é informado no contato.' })); if (I.preco) dl.firstChild.style.marginBottom = '14px'; }
{ const c = I.contato, t = [c.responsavel, c.creci && 'CRECI ' + c.creci].filter(Boolean).join(', '); $('#resp').textContent = t; $('#resp').hidden = !t; }

// ── planta em SVG (mesmo arquivo que gera o 3D)
const QP = (() => { const T = [...P.contorno, ...P.comodos.flatMap(c => c.pol)], x = T.map(p => p[0]), z = T.map(p => p[1]), m = .45, a = Math.min(...x) - m, b = Math.min(...z) - m; return [a, b, Math.max(...x) + m - a, Math.max(...z) + m - b].map(v => +v.toFixed(2)); })(); // quadro da planta: esquerda, topo, largura, altura
function desenharPlanta(alvo, aoEscolher, curto) {
  const NS = 'http://www.w3.org/2000/svg', s = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; }, svg = s('svg', { viewBox: QP.join(' '), role: 'group', 'aria-label': 'Planta do apartamento' }), pts = p => p.map(q => q.join()).join(' ');
  const fundo = s('image', { x: QP[0], y: QP[1], width: QP[2], height: QP[3], class: 'fundo' }); svg.append(s('polygon', { points: pts(P.contorno), class: 'p' })); for (const c of P.comodos) if (c.altura) svg.append(s('polygon', { points: pts(c.pol), class: 'p', stroke: '#34383a', 'stroke-width': .26, 'stroke-linejoin': 'round' }));
  svg.append(fundo); for (const c of P.comodos) { const g = s('polygon', { points: pts(c.pol), class: 'c' + (c.altura ? ' v' : ''), 'data-id': c.id, tabindex: curto ? -1 : 0, role: 'button', 'aria-label': c.nome }); g.append(s('title', {})); g.firstChild.textContent = c.nome; g.addEventListener('click', () => aoEscolher(c.id)); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoEscolher(c.id); } }); svg.append(g); }
  for (const v of P.vaos) if (v.y[0] === 0 && v.id !== 'entrada') svg.append(s('rect', { x: v.x[0] - .01, y: v.z[0] - .01, width: v.x[1] - v.x[0] + .02, height: v.z[1] - v.z[0] + .02, fill: v.correr ? '#c9d2d3' : '#fff', class: 'vao', 'pointer-events': 'none' }));
  if (!curto) for (const [t, x, y] of P.rotulos || []) { const e = s('text', { x, y }); e.textContent = t; svg.append(e); }
  alvo.append(svg); return { marcar(id) { svg.querySelectorAll('.c').forEach(e => { const o = e.dataset.id === id; e.classList.toggle('on', o); if (!curto) e.setAttribute('aria-pressed', o); }); }, svg, s, renderizada(u) { fundo.setAttribute('href', u); svg.classList.add('viva'); } };
}
const planta = desenharPlanta($('#planta'), escolher);
let mostra = () => []; // foto que está à vista na ficha do cômodo
function escolher(id) {
  mostra = () => [];
  planta.marcar(id); const d = I.comodos[id] || { texto: '', fotos: [] }, F = $('#ficha-comodo'); F.replaceChildren(el('h3', { textContent: nome(id) }), el('p', { textContent: d.texto }));
  if (d.fotos.length) { let i = 0; const g = im(d.fotos[0], 'Foto: ' + nome(id)); mostra = () => [d.fotos[i], g]; const b = el('button', { className: 'grande', onclick: () => ampliar(d.fotos, i, nome(id)), at: { 'aria-label': 'Ampliar foto' } }, g), ts = d.fotos.map((f, k) => el('button', { onclick: () => { i = k; g.src = `${base}fotos/${f}.webp`; ts.forEach((t, q) => t.setAttribute('aria-current', q === k)); }, at: { 'aria-current': k === 0, 'aria-label': 'Foto ' + (k + 1) } }, im(f, '', true))); F.append(b); if (ts.length > 1) F.append(el('div', { className: 'tiras' }, ...ts)); }
  else F.append(el('p', { className: 'semfoto', textContent: 'Ainda não há foto deste cômodo. No 3D ele aparece como sugestão, sem confirmação do que existe no local.' }));
  F.append(el('button', { className: 'bt bt-azul', textContent: 'Ver em 3D', onclick: () => entrar3D(id, ...mostra()) }));
}
escolher('sala');
for (const p of I.predio) $('#predio').append(el('button', { onclick: () => ampliar(p.fotos, 0, p.nome) }, im(p.fotos[0], '', false), p.nome, el('span', { textContent: p.fotos.length > 1 ? p.fotos.length + ' fotos' : '1 foto' })));
const amp = $('#ampliada'); let ampL = [], ampI = 0, ampN = '';
function ampliar(l, i, n) { ampL = l; ampI = i; ampN = n; mostrarAmp(); amp.showModal(); evento('fotos'); }
function mostrarAmp() { const g = amp.querySelector('img'); g.src = `${base}fotos/${ampL[ampI]}.webp`; g.alt = ampN; amp.querySelector('span').textContent = `${ampN}, foto ${ampI + 1} de ${ampL.length}`; amp.querySelectorAll('[data-d]').forEach(b => b.disabled = ampL.length < 2); }
const passaAmp = d => { ampI = (ampI + d + ampL.length) % ampL.length; mostrarAmp(); }; amp.addEventListener('click', e => { if (e.target === amp || e.target.classList.contains('fecha')) amp.close(); else if (e.target.dataset.d) passaAmp(+e.target.dataset.d); }); amp.addEventListener('keydown', e => { if (e.key === 'ArrowRight') passaAmp(1); if (e.key === 'ArrowLeft') passaAmp(-1); });

// ── visita 3D
const palco = $('#palco'), hud = $('#hud'), rot = $('#rotulos'); let V = null, atual = null, guia = null, ajudou = false;
const mapa = desenharPlanta($('#mapa'), id => { pararGuia(); V?.irPara(id); }, true), seta = mapa.s('path', { d: 'M0,-.62 L.4,.42 L0,.2 L-.4,.42 Z', fill: '#b0271f', stroke: '#fff', 'stroke-width': .08, 'pointer-events': 'none' }); mapa.svg.append(seta);
const ROT = [['sala', 'Sala'], ['varanda', 'Varanda'], ['suite1', 'Suíte 1'], ['suite2', 'Suíte 2'], ['suite3', 'Suíte 3'], ['cozinha', 'Cozinha']].map(([id, t]) => { const c = P.comodos.find(c => c.id === id); return c && [id, t, c.sonda[0], c.sonda[2]]; }).filter(Boolean).map(([id, t, x, z]) => [el('button', { textContent: t, onclick: () => entrar3D(id) }), x, z]);
rot.append(...ROT.map(r => r[0])); rot.hidden = true;
try {
  V = await criarVisita({
    tela: $('#tela'), planta: P, base, aoCarregar: v => { $('#barra').style.width = v * 100 + '%'; },
    aoTrocarComodo: id => { atual = id; $('#nome-comodo').textContent = id ? nome(id) : 'Maquete'; mapa.marcar(id); $('#h-foto').disabled = !id || !I.comodos[id]?.fotos.length; $('#h-maquete').textContent = id ? 'Maquete' : 'Voltar para dentro'; if (id) { visitados.set(id, (visitados.get(id) || 0) + 1); evento('comodo', id); } if (id && !ref.hidden) opcoes(); if (!$('#foto-lado').hidden) id && I.comodos[id]?.fotos.length ? fotoLado() : $('#foto-lado').hidden = true; },
    aoMover: (st) => { const m = st.modo === 'maquete'; rot.hidden = !m; if (m && V) for (const [b, x, z] of ROT) { const [a, c] = V.projetar(x, .9, z); b.style.transform = `translate(${a}px,${c}px) translate(-50%,-50%)`; } seta.style.display = st.modo === 'dentro' ? '' : 'none'; seta.setAttribute('transform', `translate(${st.x.toFixed(2)},${st.z.toFixed(2)}) rotate(${(-st.yaw * 57.2958).toFixed(1)}) scale(1.25)`); }
  });
  { const c = V.retratoPlanta(1440, ...QP).toDataURL('image/webp', .9); planta.renderizada(c); mapa.renderizada(c); }
  V.aoClicarComodo = id => entrar3D(id); V.aoTirar = ({ item, nome }) => { opcoes(); const a = $('#ajuda'); a.replaceChildren(nome + ' fora. ', el('button', { className: 'desfaz', textContent: 'Desfazer', onclick: () => { V.devolver(item); opcoes(); a.style.opacity = 0; } })); a.style.opacity = 1; clearTimeout(a._t); a._t = setTimeout(() => a.style.opacity = 0, 5000); }; window.visita = V; $('#carga').style.opacity = 0; $('#bt-entrar').disabled = false;
} catch (e) { console.error(e); $('#carga').replaceChildren('Este aparelho não conseguiu abrir o 3D. As fotos e a planta continuam disponíveis abaixo.'); $('#bt-entrar').remove(); }
new IntersectionObserver(([e]) => { if (V && !V.imersivo) V.pausar(!e.isIntersecting); }).observe(palco);

// passagem: a foto cresce até encher a tela, o 3D se apronta atrás dela no mesmo ângulo e a foto se dissolve nele
const cel = matchMedia('(max-width:700px),(pointer:coarse) and (max-height:500px)'), quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, pas = $('#passagem'), esp = ms => new Promise(r => setTimeout(r, ms)), quadro = () => new Promise(r => requestAnimationFrame(r)); let vez = 0;
const some = (e, ms) => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: quieto ? 150 : ms, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => { });
async function cobrir(foto, de) {
  const W = innerWidth, H = innerHeight, A = { duration: quieto ? 1 : 620, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'both' }, r = (de || palco).getBoundingClientRect(), dur = { duration: 260, easing: 'ease-out', fill: 'both' };
  if (!foto) { pas.replaceChildren(); pas.hidden = false; await pas.animate([{ opacity: 0 }, { opacity: 1 }], dur).finished; return; }
  const g = el('img', { src: `${base}fotos/${foto}.webp`, alt: '' }); await Promise.race([g.decode().catch(() => { }), esp(2500)]); if (!g.naturalWidth) return cobrir();
  const w = g.naturalWidth, h = g.naturalHeight, cheia = Math.max(W / w, H / h), k = Math.max(r.width / w, r.height / h) / cheia; g.style.width = w * cheia + 'px'; g.style.height = h * cheia + 'px'; pas.replaceChildren(g); pas.hidden = false;
  const p = v => v.toFixed(1) + 'px', corte = q => `inset(${q.map(p).join(' ')})`; if (!de) pas.animate([{ opacity: 0 }, { opacity: 1 }], dur);
  g.animate([{ transform: `translate(-50%,-50%) translate(${p(r.x + r.width / 2 - W / 2)},${p(r.y + r.height / 2 - H / 2)}) scale(${k})` }, { transform: 'translate(-50%,-50%) translate(0px,0px) scale(1)' }], A);
  await pas.animate([{ clipPath: corte([r.top, W - r.right, H - r.bottom, r.left]) }, { clipPath: corte([0, 0, 0, 0]) }], A).finished;
}
async function entrar3D(id, foto, de) {
  if (!V || !pas.hidden) return; id ||= 'sala'; V.pausar(false); if (V.imersivo && V.estado.modo === 'dentro') return V.irPara(id);
  const F = I.comodos[id]?.fotos || [], T = I.tomadas || {}; foto ||= F.find(f => T[f]) || F[0]; const eu = ++vez; V.segura = true; await cobrir(foto, de); if (eu !== vez) return;
  if (!V.imersivo) { V.imersivo = true; palco.classList.add('imersivo'); document.body.classList.add('preso'); hud.hidden = false; history.pushState({ v: 1 }, ''); evento('entrou'); }
  await quadro(); await quadro(); if (eu !== vez) return; foto && T[foto] ? V.entrarNaFoto(T[foto], id) : V.entrar(id, true); $('#tela').focus({ preventScroll: true });
  const t0 = performance.now(); do { await quadro(); } while (eu === vez && performance.now() - t0 < 2500 && !(V.assentou() && performance.now() - t0 > 260)); if (eu !== vez) return;
  setTimeout(() => V.soltarFoto(), quieto ? 0 : 650); await some(pas, 1000); if (eu !== vez) return; pas.hidden = true; pas.getAnimations().forEach(a => a.cancel()); V.segura = false; ajudar();
}
function ajudar() {
  if (!ajudou) { ajudou = true; const a = $('#ajuda'); a.textContent = cel.matches || matchMedia('(pointer: coarse)').matches ? 'Toque no chão para andar. Arraste para olhar em volta.' : 'Arraste para olhar em volta. Clique onde quer ir, use W A S D, as setas ou a roda do mouse. Shift anda mais rápido.'; const some = () => { a.style.opacity = 0; }; setTimeout(() => { if (!$('#troca').classList.contains('chama')) return some(); a.textContent = 'Toque em “Sem nada” e veja o apartamento vazio'; a.style.opacity = 1; setTimeout(some, 6000); }, 6500); $('#tela').addEventListener('pointerdown', () => setTimeout(some, 900), { once: true }); }
}
function sair3D(volta = true) { if (!V.imersivo) return; vez++; V.segura = false; pas.getAnimations().forEach(a => a.cancel()); { const eu = vez; pas.replaceChildren(V.copia()); pas.hidden = false; some(pas, 420).then(() => { if (eu === vez) { pas.hidden = true; pas.getAnimations().forEach(a => a.cancel()); } }); } $('#ir-agendar').hidden = false; pararGuia(); V.imersivo = false; palco.classList.remove('imersivo'); document.body.classList.remove('preso'); hud.hidden = true; $('#foto-lado').hidden = true; abrirReforma(false); const rr = V.resumoReforma(); $('#leva').hidden = !rr; $('#leva').textContent = rr && 'Vai junto a reforma que você montou: ' + rr + '.'; V.maquete(); if (volta && history.state?.v) history.back(); }
addEventListener('popstate', () => V?.imersivo && sair3D(false)); addEventListener('keydown', e => { if (e.key === 'Escape' && V?.imersivo && !amp.open) sair3D(); });
$('#bt-entrar').onclick = () => entrar3D('sala'); $('#h-sair').onclick = () => sair3D();
$('#h-agendar').onclick = () => { sair3D(false); if (history.state?.v) history.replaceState(null, ''); $('#agendar').scrollIntoView(); $('#form').hidden || $('#form').nome.focus({ preventScroll: true }); evento('formulario'); };
$('#h-maquete').onclick = () => { pararGuia(); $('#foto-lado').hidden = true; V.estado.modo === 'maquete' ? V.entrar(V.ultimo || 'sala') : (V.ultimo = atual, V.maquete()); };
{ const v = new Set(), o = new IntersectionObserver(L => { for (const e of L) v[e.isIntersecting ? 'add' : 'delete'](e.target); $('#ir-agendar').classList.toggle('longe', v.size > 0); }); o.observe($('#agendar')); o.observe($('.acoes')); } // no celular, o botão fixo de agendar aparece depois da visita e some quando já há outro na tela
// ── móveis e reforma
const ref = $('#reforma'), marcaB = (g, f) => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', f(b))); let soAqui = true;
const AMOSTRA = { atual: 'linear-gradient(135deg,#f1efea 50%,#dcd3c3 50%)' };
function opcoes() { const F = $('#r-opcoes'); F.replaceChildren(...Object.entries(ACABAMENTOS).filter(([p]) => !atual || V.escolhas[p] && tem(p, atual)).map(([p, a]) => { const at = V.escolhas[p][atual] || 'atual'; return el('fieldset', {}, el('legend', { textContent: a.nome }), el('div', { className: 'amostras' }, ...a.opcoes.map(o => { const i = el('i'); i.style.background = o.cor || (o.mat ? '' : AMOSTRA.atual); if (o.mat) i.style.backgroundImage = `url(${amostra(o.mat)})`; return el('button', { onclick: () => { V.acabar(p, o.id, soAqui && atual ? atual : null); opcoes(); evento('reforma', p + ':' + o.id); }, at: { 'aria-pressed': at === o.id } }, i, o.nome); }))); })); }
const tem = (p, sala) => { const c = P.comodos.find(c => c.id === sala); return [c.piso, c.parede, ...Object.values(c.arestas || {}).map(a => a.mat || (a.guarda ? 'pintura' : ''))].some(m => PAPEL[m] === p); };
const am = {}; function amostra(mat) { return am[mat] ||= (() => { const g = textura(MAT[mat].tex, MAT[mat].esc, 1).image, c = document.createElement('canvas'); c.width = 120; c.height = 80; c.getContext('2d').drawImage(g, 0, 0, g.width * .6, g.height * .4, 0, 0, 120, 80); return c.toDataURL('image/jpeg', .8); })(); }
function abrirReforma(v) { ref.hidden = !v; $('#h-reforma').setAttribute('aria-expanded', v); if (v) { pararGuia(); $('#foto-lado').hidden = true; opcoes(); } }
// só duas opções, sempre à vista: como está hoje ou sem nada
function trocar(n) { V.nivelar(n); marcaB($('#troca'), b => +b.dataset.n === n); $('#troca').classList.remove('chama'); if (n) evento('vazio'); }
$('#troca').onclick = e => { if (e.target.dataset.n !== undefined && +e.target.dataset.n !== V.nivel()) trocar(+e.target.dataset.n); };
$('#h-reforma').onclick = () => abrirReforma(ref.hidden); $('#r-fecha').onclick = () => abrirReforma(false);
$('#r-onde').onclick = e => { if (e.target.dataset.o === undefined) return; soAqui = !!e.target.dataset.o; marcaB($('#r-onde'), b => b === e.target); };
$('#r-limpa').onclick = () => { const n = V.nivel(); V.limparReforma(); if (n) V.nivelar(n); opcoes(); };
$('#r-envia').onclick = () => $('#h-agendar').click();
function fotoLado() { const f = I.comodos[atual]?.fotos; if (!f?.length) return; const g = $('#foto-lado'); g.querySelector('img').src = `${base}fotos/${f[0]}.webp`; g.querySelector('img').alt = 'Foto real: ' + nome(atual); g.querySelector('figcaption').textContent = 'Foto real: ' + nome(atual); g.hidden = false; evento('fotos'); }
$('#h-foto').onclick = () => $('#foto-lado').hidden ? (abrirReforma(false), fotoLado()) : $('#foto-lado').hidden = true; $('#fl-fecha').onclick = () => $('#foto-lado').hidden = true;
function pararGuia() { if (!guia) return; clearTimeout(guia.t); guia = null; $('#legenda').hidden = true; $('#h-guia').textContent = 'Visita guiada'; }
$('#h-guia').onclick = () => { if (guia) return pararGuia(); guia = { i: 0 }; $('#h-guia').textContent = 'Parar visita guiada'; const passo = () => { if (!guia) return; const id = I.roteiro[guia.i++]; if (!id) { pararGuia(); return; } V.irPara(id); $('#legenda').textContent = I.comodos[id].texto; $('#legenda').hidden = false; guia.t = setTimeout(passo, 8200); }; passo(); }; $('#tela').addEventListener('pointerdown', pararGuia);

// ── formulário
const form = $('#form'); form.addEventListener('focusin', () => evento('formulario'), { once: true });
form.addEventListener('submit', async e => {
  e.preventDefault(); const d = Object.fromEntries(new FormData(form)), b = form.querySelector('[type=submit]'), er = $('#erro'); er.hidden = true; form.querySelectorAll('[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid')); b.disabled = true; b.textContent = 'Enviando';
  try {
    const q = new URLSearchParams(location.search), r = await fetch('/api/contato', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...d, aceite: d.aceite === 'on', imovel: slug, sessao, comodos: [...visitados.keys()].map(nome), reforma: V ? V.resumoReforma() : '', minutos: (Date.now() - inicio) / 6e4, origem: q.get('utm_source') ? [q.get('utm_source'), q.get('utm_campaign')].filter(Boolean).join(' / ') : (document.referrer && !document.referrer.startsWith(location.origin) ? new URL(document.referrer).hostname : 'direto') }) }), j = await r.json();
    if (!r.ok) throw Object.assign(new Error(j.erro), { conhecido: true }); form.hidden = true; const f = $('#feito'); f.replaceChildren(el('h3', { textContent: j.guardado ? 'Pedido recebido' : 'Falta um toque' }), el('p', { textContent: !j.guardado ? 'Seu pedido só chega quando você enviar a mensagem pronta pelo WhatsApp.' : j.whatsapp ? 'Para adiantar, mande a mensagem pronta pelo WhatsApp e combine o horário agora.' : 'Você vai receber a resposta pelo WhatsApp informado.' })); if (j.whatsapp) f.append(el('a', { className: 'bt bt-azul', href: j.whatsapp, target: '_blank', rel: 'noopener', textContent: 'Abrir WhatsApp', onclick: () => evento('whatsapp') })); f.hidden = false; f.focus();
  } catch (x) { er.textContent = x.conhecido ? x.message : 'Não foi possível enviar. Verifique sua conexão e tente de novo.'; er.hidden = false; const c = /nome/i.test(er.textContent) ? 'nome' : /DDD/.test(er.textContent) ? 'telefone' : /e-mail/.test(er.textContent) ? 'email' : null; if (c) { form[c].setAttribute('aria-invalid', true); form[c].focus(); } }
  b.disabled = false; b.textContent = 'Agendar visita';
});
