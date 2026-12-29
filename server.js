// Servidor da visita virtual. Sem dependências: basta ter Node.js 18+ e rodar "npm start".
import { createServer } from 'node:http';
import { readFile, writeFile, rename, appendFile, mkdir, stat } from 'node:fs/promises';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHmac, randomBytes, randomUUID, timingSafeEqual, createHash, scryptSync } from 'node:crypto';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
if (existsSync(path.join(RAIZ, '.env'))) for (const l of readFileSync(path.join(RAIZ, '.env'), 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2'); }
const E = process.env, PORTA = +(E.PORT || 3000), HOST = E.HOST || '127.0.0.1', DADOS = path.resolve(RAIZ, E.PASTA_DADOS || 'dados');
// No Vercel não há disco: contatos, visitas e clientes ficam num banco Redis (Upstash), lido por HTTP
const NUVEM = !!E.VERCEL, BU = (E.KV_REST_API_URL || E.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, ''), BT = E.KV_REST_API_TOKEN || E.UPSTASH_REDIS_REST_TOKEN || '', BANCO = !!(BU && BT), PROXY = NUVEM || E.ATRAS_DE_PROXY === '1', HTTPS = NUVEM || E.HTTPS === '1';
const ORIGEM = (E.URL_PUBLICA || (E.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + E.VERCEL_PROJECT_PRODUCTION_URL : '')).replace(/\/$/, ''), PAINEL = !NUVEM || !!(BANCO && E.PAINEL_SENHA);
const SENHA = E.PAINEL_SENHA || randomBytes(6).toString('hex'), CHAVE = createHash('sha256').update('sessao|' + SENHA + '|' + (E.PAINEL_CHAVE || BT || randomBytes(16).toString('hex'))).digest();
const IMOVEIS = path.join(RAIZ, 'imoveis'), slugs = readdirSync(IMOVEIS, { withFileTypes: true }).filter(d => d.isDirectory() && existsSync(path.join(IMOVEIS, d.name, 'imovel.json'))).map(d => d.name);
const PADRAO = E.IMOVEL_PADRAO && slugs.includes(E.IMOVEL_PADRAO) ? E.IMOVEL_PADRAO : slugs[0];
const REVISAO = E.REVISAO === '1' && !NUVEM, REVISOES = path.join(RAIZ, 'revisao'); // modo de revisão: só para uso neste computador
const ETAPAS = ['novo', 'conversando', 'visita', 'proposta', 'fechado', 'perdido'], EVENTOS = ['abriu', 'entrou', 'comodo', 'fotos', 'vazio', 'reforma', 'formulario', 'whatsapp'];
if (!NUVEM && !BANCO) await mkdir(DADOS, { recursive: true });

// ── dados em arquivo, com gravação em fila e troca atômica
const ARQ = path.join(DADOS, 'contatos.json'), EVT = path.join(DADOS, 'eventos.jsonl'), CLI = path.join(DADOS, 'clientes.json');
let clientes = existsSync(CLI) ? JSON.parse(await readFile(CLI, 'utf8')) : [];
let contatos = existsSync(ARQ) ? JSON.parse(await readFile(ARQ, 'utf8')) : [], eventos = existsSync(EVT) ? (await readFile(EVT, 'utf8')).split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } }) : [], fila = Promise.resolve();
const emFila = f => { const p = fila.then(f); fila = p.catch(e => console.error('Falha ao gravar:', e.message)); return p; };
const gravar = (arq, d) => emFila(async () => { await writeFile(arq + '.tmp', JSON.stringify(d(), null, 2)); await rename(arq + '.tmp', arq); }), salvar = c => BANCO ? banco(['HSET', 'contatos', c.id, JSON.stringify(c)]) : gravar(ARQ, () => contatos), salvarCliente = c => BANCO ? banco(['HSET', 'clientes', c.id, JSON.stringify(c)]) : gravar(CLI, () => clientes);
async function banco(...cmds) { const r = await fetch(BU + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + BT, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds), signal: AbortSignal.timeout(8000) }), j = await r.json().catch(() => null); const f = !r.ok ? r.status : Array.isArray(j) ? j.find(x => x.error)?.error : 'resposta inválida'; if (f) throw new Error('Banco: ' + f); return j.map(x => x.result); }
// cada pedido do painel relê o banco, porque no Vercel várias cópias do servidor rodam ao mesmo tempo
async function recarregar() { if (!BANCO) return; const [c, k, v] = await banco(['HVALS', 'contatos'], ['HVALS', 'clientes'], ['LRANGE', 'eventos', '0', '-1']); contatos = c.map(x => JSON.parse(x)).sort((a, b) => b.criado.localeCompare(a.criado)); clientes = k.map(x => JSON.parse(x)); eventos = v.map(x => JSON.parse(x)); }

// WHATSAPP e RESPONSAVEL (variáveis da hospedagem) valem para o imóvel principal e evitam deixar o número no repositório
const lerImovel = async s => { const i = JSON.parse(await readFile(path.join(IMOVEIS, s, 'imovel.json'), 'utf8')); if (s === PADRAO) { i.contato = { ...i.contato }; if (E.WHATSAPP) i.contato.whatsapp = E.WHATSAPP; if (E.RESPONSAVEL) i.contato.responsavel = E.RESPONSAVEL; } return i; };
const zap = im => { const n = String(im.contato?.whatsapp || '').replace(/\D/g, ''); return n.length === 10 || n.length === 11 ? '55' + n : n; };
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8' };
const comprimidos = new Map(), limites = new Map();
function limite(chave, max, seg) { const t = Date.now(), l = (limites.get(chave) || []).filter(x => t - x < seg * 1000); if (l.length >= max) return false; l.push(t); limites.set(chave, l); return true; }
setInterval(() => { for (const [k, l] of limites) if (Date.now() - l.at(-1) > 36e5) limites.delete(k); }, 6e5).unref();
const ip = q => (PROXY && (q.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || q.socket.remoteAddress || '';
const erro = (status, msg) => Object.assign(new Error(msg), { status });
function json(r, d, s = 200, h = {}) { r.writeHead(s, { 'Content-Type': TIPOS['.json'], 'Cache-Control': 'no-store', ...h }); r.end(JSON.stringify(d)); }
async function corpo(q, max = 16384) { if (!/^application\/json/.test(q.headers['content-type'] || '')) throw erro(415, 'Formato não aceito'); let t = 0; const p = []; for await (const c of q) { t += c.length; if (t > max) throw erro(413, 'Conteúdo grande demais'); p.push(c); } try { const o = JSON.parse(Buffer.concat(p).toString('utf8')); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch { } throw erro(400, 'Dados inválidos'); }
const txt = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n) : '';
const html = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function arquivo(q, r, abs, cache) {
  const s = await stat(abs).catch(() => null); if (!s?.isFile()) throw erro(404, 'Não encontrado'); const tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`, tipo = TIPOS[path.extname(abs).toLowerCase()] || TIPOS['.bin'];
  const h = { 'Content-Type': tipo, 'Cache-Control': cache || 'no-cache', ETag: tag, Vary: 'Accept-Encoding' }; if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); return r.end(); }
  let b = await readFile(abs); if (/text|json|octet|svg/.test(tipo)) { const ae = q.headers['accept-encoding'] || '', m = /\bbr\b/.test(ae) ? 'br' : /gzip/.test(ae) ? 'gzip' : ''; if (m) { const k = m + abs + tag; if (!comprimidos.has(k)) comprimidos.set(k, m === 'br' ? brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }) : gzipSync(b)); b = comprimidos.get(k); h['Content-Encoding'] = m; } }
  h['Content-Length'] = b.length; r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : b);
}
const seguro = (base, rel) => { const a = path.resolve(base, '.' + path.posix.normalize('/' + rel)); if (a !== base && !a.startsWith(base + path.sep)) throw erro(404, 'Não encontrado'); return a; };
async function pagina(r, nome, troca = {}, cabeca = '') {
  const nonce = randomBytes(12).toString('base64'); let h = await readFile(path.join(RAIZ, 'publico', nome), 'utf8'); h = h.replace(/\{\{(\w+)\}\}/g, (_, k) => k === 'nonce' ? nonce : html(troca[k])).replace('</head>', () => cabeca + '</head>');
  r.writeHead(200, { 'Content-Type': TIPOS['.html'], 'Cache-Control': 'no-cache', 'Content-Security-Policy': `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'self'${E.PODE_INCORPORAR ? ' ' + E.PODE_INCORPORAR : ''}; base-uri 'none'; form-action 'self'` }); r.end(h);
}
// ── painel: sessão assinada em cookie
const assinar = t => createHmac('sha256', CHAVE).update(String(t)).digest('base64url'), igual = (a, b) => { const x = createHash('sha256').update(a).digest(), y = createHash('sha256').update(b).digest(); return timingSafeEqual(x, y); };
// quem está no painel: { admin: true } ou o cliente, com a lista de imóveis que ele pode ver
function quem(q) { const m = /(?:^|;\s*)painel=(\d+)\.([\w-]+)\.([\w-]+)/.exec(q.headers.cookie || ''); if (!m || +m[1] < Date.now()) return null; const c = m[2] === 'admin' ? null : clientes.find(c => c.id === m[2]); if (m[2] !== 'admin' && !c) return null; if (!igual(m[3], assinar(m[1] + '.' + m[2] + '.' + (c ? c.senha : '')))) return null; return c ? { nome: c.nome, imoveis: c.imoveis.filter(s => slugs.includes(s)) } : { admin: true, nome: 'Administração', imoveis: slugs }; }
const embaralhar = (s, sal = randomBytes(16).toString('hex')) => sal + ':' + scryptSync(s, sal, 32).toString('hex'), confere = (s, h) => igual(embaralhar(s, h.split(':')[0]), h);

function resumo(pode) {
  const ev = eventos.filter(e => pode.includes(e.imovel)), ct = contatos.filter(c => pode.includes(c.imovel)), s = new Map(), com = {}; for (const e of ev) { if (!s.has(e.s)) s.set(e.s, { t: new Set(), c: new Set() }); const x = s.get(e.s); x.t.add(e.t); if (e.t === 'comodo' && e.d) x.c.add(e.d); }
  for (const x of s.values()) for (const c of x.c) com[c] = (com[c] || 0) + 1; const n = f => [...s.values()].filter(f).length, passou = i => ct.filter(c => c.etapa !== 'perdido' ? ETAPAS.indexOf(c.etapa) >= i : (c.maior || 0) >= i).length;
  return { funil: [['Abriram a página', s.size], ['Entraram no 3D', n(x => x.t.has('entrou'))], ['Viram 3 cômodos ou mais', n(x => x.c.size >= 3)], ['Testaram a reforma', n(x => x.t.has('reforma') || x.t.has('vazio'))], ['Abriram o formulário', n(x => x.t.has('formulario'))], ['Deixaram contato', ct.length], ['Marcaram visita', passou(2)], ['Fizeram proposta', passou(3)], ['Fecharam', passou(4)]], comodos: com };
}
async function avisar(c) { let ok = false; for (const u of new Set([E.WEBHOOK_URL, ...clientes.filter(k => k.imoveis.includes(c.imovel)).map(k => k.webhook)].filter(Boolean))) if (await chamar(u, c)) ok = true; return ok; }
async function chamar(url, c) { try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c), signal: AbortSignal.timeout(8000) }); if (!r.ok) console.error('Webhook respondeu', r.status); return r.ok; } catch (e) { console.error('Webhook falhou:', e.message); } }

// ── revisão: erros marcados por cima do 3D. O arquivo é lido a cada pedido, porque também é editado à mão
const num = (v, a = -1000, b = 1000) => Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v * 1000) / 1000)) : 0;
async function revisao(q, r, p) {
  const [, s, id] = p.match(/^\/api\/revisao\/([\w-]+)(?:\/([\w-]{36}))?$/) || []; if (!slugs.includes(s)) throw erro(404, 'Imóvel não encontrado');
  const arq = path.join(REVISOES, s + '.json'), ler = async () => existsSync(arq) ? JSON.parse(await readFile(arq, 'utf8')) : [];
  if (q.method === 'GET' && !id) return json(r, await ler()); if (!['POST', 'DELETE'].includes(q.method) || (q.method === 'DELETE' && !id)) throw erro(405, 'Método não aceito');
  const b = q.method === 'POST' ? await corpo(q) : null, t = b && txt(b.texto, 2000); if (b && (!id || b.texto !== undefined) && !t) throw erro(422, 'Escreva o que está errado.');
  const saida = await emFila(async () => {
    let L = await ler(), i;
    if (!id) { const v = b.vista && typeof b.vista === 'object' ? b.vista : null; i = { id: randomUUID(), numero: Math.max(0, ...L.map(x => x.numero)) + 1, criado: new Date().toISOString(), sala: txt(b.sala, 40), alvo: txt(b.alvo, 80), texto: t, movel: txt(b.movel, 40), item: Number.isInteger(b.item) ? b.item : null, vao: txt(b.vao, 40), ponto: Array.isArray(b.ponto) && b.ponto.length === 3 ? b.ponto.map(x => num(x)) : null, vista: v && { modo: v.modo === 'maquete' ? 'maquete' : 'dentro', ...Object.fromEntries(['x', 'z', 'yaw', 'pitch', 'az', 'pol', 'dist'].filter(k => k in v).map(k => [k, num(v[k])])) }, corrigido: false, resposta: '' }; L.push(i); }
    else { i = L.find(x => x.id === id); if (!i) throw erro(404, 'Anotação não encontrada'); if (!b) L = L.filter(x => x !== i); else { if (t) i.texto = t; if (typeof b.corrigido === 'boolean') i.corrigido = b.corrigido; } }
    await mkdir(REVISOES, { recursive: true }); await writeFile(arq + '.tmp', JSON.stringify(L, null, 2)); await rename(arq + '.tmp', arq); return i;
  }); return json(r, saida);
}

async function api(q, r, u) {
  const p = u.pathname, M = q.method;
  if (REVISAO && p.startsWith('/api/revisao/')) return await revisao(q, r, p); if (REVISAO && p === '/api/evento') return json(r, { ok: true }); // revisar não conta como visita
  if (M === 'GET' && p.startsWith('/api/imovel/')) { const s = p.slice(12); if (!slugs.includes(s)) throw erro(404, 'Imóvel não encontrado'); const im = await lerImovel(s); for (const k in im) if (k[0] === '_') delete im[k]; return json(r, im); }
  if (M === 'POST' && p === '/api/evento') { const b = await corpo(q, 2048); if (!limite('e' + ip(q), 240, 600)) throw erro(429, 'Muitas requisições'); const e = { q: new Date().toISOString(), s: txt(b.sessao, 40), imovel: b.imovel, t: b.tipo, d: txt(b.detalhe, 40) }; if (!e.s || !slugs.includes(e.imovel) || !EVENTOS.includes(e.t)) throw erro(400, 'Evento inválido'); if (BANCO) await banco(['RPUSH', 'eventos', JSON.stringify(e)], ['LTRIM', 'eventos', '-40000', '-1']); else if (!NUVEM) { eventos.push(e); await emFila(() => appendFile(EVT, JSON.stringify(e) + '\n')); } return json(r, { ok: true }); }
  if (M === 'POST' && p === '/api/contato') {
    const b = await corpo(q); if (txt(b.site, 200)) return json(r, { ok: true }); // campo-armadilha: só robô preenche
    if (!limite('t' + ip(q), 60, 3600)) throw erro(429, 'Muitas tentativas. Espere um pouco e tente de novo.');
    const nome = txt(b.nome, 80), tel = txt(b.telefone, 30).replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''), email = txt(b.email, 120); if (!slugs.includes(b.imovel)) throw erro(400, 'Imóvel inválido');
    if (nome.length < 2) throw erro(422, 'Escreva seu nome.'); if (!/^\d{10,11}$/.test(tel)) throw erro(422, 'Confira o WhatsApp: use DDD + número.'); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw erro(422, 'Confira o e-mail.'); if (b.aceite !== true) throw erro(422, 'Marque a autorização para podermos responder.');
    if (!limite('c' + ip(q), 8, 3600)) throw erro(429, 'Você já enviou vários pedidos. Tente de novo mais tarde.');
    const im = await lerImovel(b.imovel), c = { id: randomUUID(), criado: new Date().toISOString(), imovel: b.imovel, nome, telefone: tel, email, pagamento: txt(b.pagamento, 40), prazo: txt(b.prazo, 40), quando: txt(b.quando, 80), mensagem: txt(b.mensagem, 800), comodos: Array.isArray(b.comodos) ? b.comodos.map(x => txt(x, 40)).filter(Boolean).slice(0, 30) : [], reforma: txt(b.reforma, 400), minutos: Math.max(0, Math.min(600, Math.round(+b.minutos || 0))), origem: txt(b.origem, 120), sessao: txt(b.sessao, 40), aceite: new Date().toISOString(), etapa: 'novo', maior: 0, nota: '' };
    // só diz "recebido" se o pedido ficou guardado ou foi avisado; sem nenhum dos dois, depende de a pessoa enviar o WhatsApp
    const w = zap(im); let guardado = false; if (BANCO || !NUVEM) try { await salvar(c, contatos.unshift(c)); guardado = true; } catch (e) { console.error('Contato não gravado:', e.message); }
    const aviso = avisar(c); if (NUVEM && await aviso) guardado = true; if (!guardado && !w) throw erro(503, 'O agendamento está fora do ar. Tente de novo mais tarde.');
    return json(r, { ok: true, guardado, whatsapp: w ? `https://wa.me/${w}?text=${encodeURIComponent(`Olá! Sou ${nome}. Fiz a visita virtual do apartamento (${im.titulo}) e quero marcar uma visita${c.quando ? ', de preferência ' + c.quando.toLowerCase() : ''}.`)}` : null });
  }
  if (p.startsWith('/api/painel')) { if (!PAINEL) throw erro(503, 'O painel ainda não foi ligado: falta criar o banco e a PAINEL_SENHA no Vercel.'); await recarregar(); }
  if (M === 'POST' && p === '/api/painel/entrar') { if (!limite('l' + ip(q), 10, 900)) throw erro(429, 'Muitas tentativas. Espere 15 minutos.'); const b = await corpo(q, 1024), id = txt(b.acesso, 40).toLowerCase() || 'admin', c = clientes.find(c => c.id === id); if (!(id === 'admin' ? igual(String(b.senha || ''), SENHA) : c && confere(String(b.senha || ''), c.senha))) throw erro(401, 'Acesso ou senha incorretos.'); const t = Date.now() + 7 * 864e5; return json(r, { ok: true }, 200, { 'Set-Cookie': `painel=${t}.${id}.${assinar(t + '.' + id + '.' + (c ? c.senha : ''))}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800${HTTPS ? '; Secure' : ''}` }); }
  if (p.startsWith('/api/painel')) {
    const eu = quem(q); if (!eu) throw erro(401, 'Entre com a senha do painel.'); const m = p.match(/^\/api\/painel\/contato\/([\w-]{36})$/);
    if (M === 'GET' && p === '/api/painel') { const s = u.searchParams.get('imovel'), pode = s && eu.imoveis.includes(s) ? [s] : eu.imoveis; return json(r, { eu: { nome: eu.nome, admin: !!eu.admin }, imoveis: await Promise.all(eu.imoveis.map(async s => ({ slug: s, titulo: (await lerImovel(s)).titulo }))), contatos: contatos.filter(c => pode.includes(c.imovel)), ...resumo(pode), clientes: eu.admin ? clientes.map(({ senha, ...c }) => c) : undefined }); }
    if (M === 'POST' && p === '/api/painel/sair') return json(r, { ok: true }, 200, { 'Set-Cookie': 'painel=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0' });
    if (p.startsWith('/api/painel/cliente')) {
      if (!eu.admin) throw erro(403, 'Só a administração cuida dos clientes.'); const k = p.slice(20);
      if (M === 'POST' && !k) { const b = await corpo(q), nome = txt(b.nome, 80), id = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40); if (!id || id === 'admin') throw erro(422, 'Escreva o nome do cliente.'); if (clientes.some(c => c.id === id)) throw erro(422, 'Já existe um cliente com esse nome.'); const senha = randomBytes(6).toString('base64url'); const c = { id, nome, senha: embaralhar(senha), imoveis: (Array.isArray(b.imoveis) ? b.imoveis : []).filter(s => slugs.includes(s)), webhook: /^https?:\/\//.test(b.webhook || '') ? txt(b.webhook, 400) : '', criado: new Date().toISOString() }; clientes.push(c); await salvarCliente(c); return json(r, { ok: true, acesso: id, senha }); }
      const c = clientes.find(c => c.id === k); if (!c) throw erro(404, 'Cliente não encontrado');
      if (M === 'POST') { const b = await corpo(q); let senha; if (Array.isArray(b.imoveis)) c.imoveis = b.imoveis.filter(s => slugs.includes(s)); if (typeof b.webhook === 'string') c.webhook = /^https?:\/\//.test(b.webhook) ? txt(b.webhook, 400) : ''; if (b.novaSenha) c.senha = embaralhar(senha = randomBytes(6).toString('base64url')); await salvarCliente(c); return json(r, { ok: true, acesso: c.id, senha }); }
      if (M === 'DELETE') { clientes = clientes.filter(x => x !== c); if (BANCO) await banco(['HDEL', 'clientes', c.id]); else await salvarCliente(); return json(r, { ok: true }); }
    }
    if (M === 'POST' && m) { const c = contatos.find(c => c.id === m[1] && eu.imoveis.includes(c.imovel)); if (!c) throw erro(404, 'Contato não encontrado'); const b = await corpo(q); if (b.etapa !== undefined) { if (!ETAPAS.includes(b.etapa)) throw erro(400, 'Etapa inválida'); c.etapa = b.etapa; if (b.etapa !== 'perdido') c.maior = Math.max(c.maior || 0, ETAPAS.indexOf(b.etapa)); } if (b.nota !== undefined) c.nota = txt(b.nota, 2000); c.mudou = new Date().toISOString(); await salvar(c); return json(r, { ok: true, contato: c }); }
    if (M === 'DELETE' && m) { const fora = contatos.filter(c => c.id === m[1] && eu.imoveis.includes(c.imovel)); contatos = contatos.filter(c => !fora.includes(c)); if (!BANCO) await salvar(); else if (fora.length) await banco(['HDEL', 'contatos', m[1]]); return json(r, { ok: true }); }
    if (M === 'GET' && p === '/api/painel/contatos.csv') { const K = ['criado', 'imovel', 'nome', 'telefone', 'email', 'pagamento', 'prazo', 'quando', 'mensagem', 'comodos', 'reforma', 'minutos', 'origem', 'etapa', 'nota'], q1 = v => { let s = String(Array.isArray(v) ? v.join(', ') : v ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }; r.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="contatos.csv"', 'Cache-Control': 'no-store' }); return r.end('\ufeff' + [K.join(';'), ...contatos.filter(c => eu.imoveis.includes(c.imovel)).map(c => K.map(k => q1(c[k])).join(';'))].join('\r\n')); }
  }
  throw erro(404, 'Não encontrado');
}

export default async function atender(q, r) {
  r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  try {
    const u = new URL(q.url, 'http://x'), p = decodeURIComponent(u.pathname); if (p.startsWith('/api/')) return await api(q, r, u); if (!['GET', 'HEAD'].includes(q.method)) throw erro(405, 'Método não aceito');
    if (p === '/painel') return await pagina(r, 'painel.html'); if (p === '/saude') return json(r, { ok: true });
    const rev = REVISAO && (p === '/revisar' ? PADRAO : slugs.find(x => p === `/${x}/revisar`)); if (rev) { const im = await lerImovel(rev); return await pagina(r, 'index.html', { slug: rev, titulo: 'Revisão: ' + im.titulo, descricao: im.resumo, capa: '', url: '' }, '<link rel="stylesheet" href="/css/revisao.css"><script type="module" src="/js/revisao.js"></script>'); }
    const s = p === '/' ? PADRAO : slugs.find(x => p === '/' + x || p === `/${x}/`); if (s) { const im = await lerImovel(s), o = ORIGEM; return await pagina(r, 'index.html', { slug: s, titulo: im.titulo, descricao: im.resumo, capa: `${o}/i/${s}/${im.capa}`, url: `${o}/${s}` }); }
    const i = p.match(/^\/i\/([\w-]+)\/(planta\.json|luz\.bin|fotos\/[\w.-]+)$/); if (i && slugs.includes(i[1])) return await arquivo(q, r, seguro(path.join(IMOVEIS, i[1]), i[2]), i[2].startsWith('fotos') ? 'public, max-age=86400' : 'no-cache');
    if (/^\/(js|css|nucleo|vendor|fontes)\//.test(p)) return await arquivo(q, r, seguro(path.join(RAIZ, 'publico'), p), /vendor|fontes/.test(p) ? 'public, max-age=604800' : 'no-cache');
    throw erro(404, 'Página não encontrada');
  } catch (e) { const s = e.status || (e instanceof URIError ? 400 : 500); if (s === 500) console.error(e); if (!r.headersSent) json(r, { erro: s === 500 ? 'Erro interno. Tente de novo.' : e.message }, s); else r.end(); }
}
if (!NUVEM) {
const servidor = createServer(atender); servidor.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `A porta ${PORTA} já está em uso. Mude PORT no arquivo .env.` : e.message); process.exit(1); });
servidor.listen(PORTA, HOST, () => { console.log(`\n  Visita virtual:  http://localhost:${PORTA}/${PADRAO}\n  Painel:          http://localhost:${PORTA}/painel`); if (REVISAO) console.log(`  Revisão:         http://localhost:${PORTA}/revisar`); if (!E.PAINEL_SENHA) console.log(`  Senha do painel (só desta vez): ${SENHA}\n  Para fixar uma senha, copie .env.exemplo para .env e preencha PAINEL_SENHA.`); console.log(''); });
}
