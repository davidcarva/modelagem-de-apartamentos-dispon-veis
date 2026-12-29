// Modo de revisão: uma camada por cima da visita 3D para marcar o que está errado.
// Só existe quando o servidor roda com REVISAO=1 (revisar.bat). Grava em revisao/<slug>.json.
import { NOME_MOVEL } from '../nucleo/acabamentos.js';
const $ = s => document.querySelector(s), slug = document.body.dataset.imovel, API = '/api/revisao/' + slug;
const el = (t, p = {}, ...f) => { const e = Object.assign(document.createElement(t), p); for (const [k, v] of Object.entries(p.at || {})) e.setAttribute(k, v); e.append(...f.filter(x => x != null)); return e; };
const LUMINARIA = { lanterna: 'Luminária', plafon: 'Luminária de teto', plafon_redondo: 'Luminária de teto', ventilador: 'Ventilador de teto', pendente_franja: 'Luminária pendente' };
const m = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
document.body.classList.add('revisao');

const V = await new Promise((ok, falha) => { const t = setInterval(() => { if (window.visita) { clearInterval(t); ok(window.visita); } else if (!$('#bt-entrar')) { clearInterval(t); falha(new Error('O 3D não abriu neste aparelho.')); } }, 100); });
const P = V.planta, comodo = id => P.comodos.find(c => c.id === id), nome = id => comodo(id)?.nome || 'Apartamento';
let itens = [], rascunho = null, editando = null, escolhido = null;

async function pedir(metodo, id = '', corpo) {
  const r = await fetch(API + (id && '/' + id), { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo && JSON.stringify(corpo) }), j = await r.json();
  if (!r.ok) throw new Error(j.erro); return j;
}

// ── botões, painel e marcas
const palco = $('#palco'), pinos = el('div', { className: 'pinos' }), bMarcar = el('button', { className: 'mini mini-ocre', textContent: 'Marcar erro', at: { 'aria-pressed': 'false' } }), bLista = el('button', { className: 'mini', at: { 'aria-controls': 'revisao' } });
$('#rotulos').after(pinos); $('#h-agendar').replaceWith(bMarcar); $('#h-sair').before(bLista); $('#r-envia').remove();
const onde = el('p', { className: 'rev-onde' }), erro = el('p', { className: 'rev-erro', hidden: true, at: { role: 'alert' } }), lista = el('ol', { className: 'rev-lista' });
const bGeral = el('button', { className: 'leve', textContent: 'Anotar o cômodo inteiro' });
const alvo = el('strong'), dica = el('p', { className: 'ref-nota' }), texto = el('textarea', { rows: 4, maxLength: 2000, id: 'rev-texto' }), bSalvar = el('button', { className: 'mini mini-ocre', textContent: 'Salvar', type: 'submit' }), bCancela = el('button', { className: 'leve', textContent: 'Cancelar', type: 'button' });
const form = el('form', { className: 'rev-form', hidden: true, noValidate: true }, alvo, el('label', { htmlFor: 'rev-texto', textContent: 'O que está errado?' }), texto, dica, el('div', { className: 'ref-linha' }, bSalvar, bCancela));
const painel = el('aside', { className: 'rev-painel', id: 'revisao', at: { 'aria-label': 'Erros marcados' } }, onde, bGeral, form, erro, lista);
$('#hud').append(painel);

const avisar = e => { erro.textContent = e ? 'Não salvou: ' + e.message : ''; erro.hidden = !e; };
function abrirPainel(v) { painel.hidden = !v; bLista.setAttribute('aria-expanded', v); }
bLista.onclick = () => abrirPainel(painel.hidden);
function marcar(v) { V.anotando = v; bMarcar.setAttribute('aria-pressed', v); bMarcar.textContent = v ? 'Clique no ponto errado' : 'Marcar erro'; palco.classList.toggle('marcando', v); }
bMarcar.onclick = () => { if (V.anotando) return marcar(false); if (V.tirando) $('#r-tirar').click(); if (!$('#reforma').hidden) $('#r-fecha').click(); marcar(true); };

function nomeAlvo(a) { if (a.item != null) { const t = P.moveis[a.item].t; return NOME_MOVEL[t] || LUMINARIA[t] || 'Móvel'; } return a.alvo; }
function abrirForm(d, txt = '') { rascunho = d; abrirPainel(true); form.hidden = false; bGeral.hidden = true; alvo.textContent = nome(d.sala) + ': ' + d.alvo; if (txt) texto.value = txt; dica.hidden = !d.ponto || !!editando; dica.textContent = 'Errou o ponto? Clique em outro lugar no 3D.'; avisar(); texto.focus({ preventScroll: true }); form.scrollIntoView({ block: 'nearest' }); desenharPinos(); }
function fecharForm() { rascunho = editando = null; form.hidden = true; bGeral.hidden = false; texto.value = ''; avisar(); marcar(false); desenharPinos(); }
V.aoAnotar = a => { if (editando) return; abrirForm({ ...a, alvo: nomeAlvo(a), movel: a.item != null ? P.moveis[a.item].t : '' }); };
bGeral.onclick = () => { marcar(false); editando = null; abrirForm({ sala: V.estado.comodo || '', alvo: V.estado.comodo ? 'Cômodo inteiro' : 'Geral', ponto: null, item: null, vista: V.vistaAtual() }); };
bCancela.onclick = fecharForm;
form.addEventListener('submit', async e => {
  e.preventDefault(); const t = texto.value.trim(); if (!t) { erro.textContent = 'Escreva o que está errado.'; erro.hidden = false; texto.focus(); return; } bSalvar.disabled = true;
  try { const novo = editando ? await pedir('POST', editando, { texto: t }) : await pedir('POST', '', { ...rascunho, texto: t }); escolhido = novo.id; fecharForm(); await carregar(); lista.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); } catch (x) { avisar(x); }
  bSalvar.disabled = false;
});
texto.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) form.requestSubmit(); });
// Esc cancela a marcação antes de sair do 3D
addEventListener('keydown', e => { if (e.key === 'Escape' && (V.anotando || rascunho)) { e.stopImmediatePropagation(); if (rascunho && texto.value.trim()) marcar(false); else fecharForm(); } }, true);

function verNoLugar(i) { escolhido = i.id; $('#foto-lado').hidden = true; marcar(false); if (i.vista) V.verDe(i.vista); desenharLista(); desenharPinos(); }
const tentar = async (f) => { try { await f(); avisar(); await carregar(); } catch (x) { avisar(x); } };
function desenharLista() {
  const faltam = itens.filter(i => !i.corrigido).length; bLista.textContent = `Erros (${faltam})`;
  lista.replaceChildren(...itens.map(i => {
    const apagar = el('button', { textContent: 'Apagar', onclick: () => { if (apagar.dataset.certeza) return tentar(() => pedir('DELETE', i.id)); apagar.dataset.certeza = 1; apagar.textContent = 'Apagar mesmo?'; } });
    return el('li', { value: i.numero, className: (i.id === escolhido ? 'on ' : '') + (i.corrigido ? 'ok' : '') },
      el('button', { className: 'rev-item', onclick: () => verNoLugar(i) }, el('b', { textContent: i.numero }), el('span', {}, el('strong', { textContent: nome(i.sala) + ': ' + i.alvo }), i.texto, i.resposta ? el('em', { textContent: 'Resposta: ' + i.resposta }) : null)),
      el('div', { className: 'rev-acoes' }, el('button', { textContent: 'Editar', onclick: () => { marcar(false); editando = i.id; texto.value = ''; abrirForm(i, i.texto); } }), el('button', { textContent: i.corrigido ? 'Reabrir' : 'Já corrigido', onclick: () => tentar(() => pedir('POST', i.id, { corrigido: !i.corrigido })) }), apagar));
  }));
  if (!itens.length) lista.append(el('li', { className: 'rev-vazia', textContent: 'Nenhum erro marcado. Entre em um cômodo, clique em Marcar erro e depois no ponto errado.' }));
}
let marcas = [];
function desenharPinos() {
  marcas = itens.filter(i => i.ponto).map(i => ({ i, e: el('button', { className: 'pino' + (i.corrigido ? ' ok' : '') + (i.id === escolhido ? ' on' : ''), textContent: i.numero, title: i.texto, onclick: () => { escolhido = i.id; abrirPainel(true); desenharLista(); desenharPinos(); lista.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, at: { 'aria-label': `Erro ${i.numero}: ${i.texto}` } }) }));
  if (rascunho?.ponto && !editando) marcas.push({ i: rascunho, e: el('i', { className: 'pino novo' }) });
  pinos.replaceChildren(...marcas.map(x => x.e)); posicionar();
}
function posicionar() {
  const st = V.estado; for (const { i, e } of marcas) { const [x, y, frente] = V.projetar(...i.ponto), v = V.imersivo && frente && (st.modo === 'maquete' || i.sala === st.comodo || i.id === escolhido || i === rascunho); e.style.display = v ? '' : 'none'; if (v) e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
}
let ultima; function lugar() {
  const id = V.estado.modo === 'maquete' ? null : V.estado.comodo; if (id === ultima) return; ultima = id; const c = comodo(id); if (!c) { onde.textContent = 'Na maquete, dá para marcar qualquer ponto do apartamento.'; bGeral.textContent = 'Anotar sem marcar ponto'; return; }
  const xs = c.pol.map(p => p[0]), zs = c.pol.map(p => p[1]); onde.textContent = `${c.nome} no 3D: até ${m(Math.max(...xs) - Math.min(...xs))} × ${m(Math.max(...zs) - Math.min(...zs))} m, pé-direito ${m(c.altura || P.pe_direito)} m. ${c.suposto ? 'Este cômodo não tem foto: foi suposto por inteiro.' : 'Medidas deduzidas das fotos.'}`; bGeral.textContent = 'Anotar o cômodo inteiro';
}
V.aoQuadro = () => { posicionar(); lugar(); };

async function carregar() { itens = await pedir('GET'); desenharLista(); desenharPinos(); }
abrirPainel(innerWidth > 900); lugar(); $('#bt-entrar').click();
try { await carregar(); } catch (x) { erro.textContent = 'Não consegui abrir os erros já marcados: ' + x.message; erro.hidden = false; }
