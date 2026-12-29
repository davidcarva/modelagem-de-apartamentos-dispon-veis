// Cria a pasta de um imóvel novo a partir do imóvel "horto".  Uso: node ferramentas/novo-imovel.mjs nome-do-imovel
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const slug = process.argv[2] || '', url = new URL(`../imoveis/${slug}/`, import.meta.url), mod = new URL('../imoveis/horto/', import.meta.url);
if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug)) { console.error('Use um nome curto, só com letras minúsculas, números e hífen. Ex.: node ferramentas/novo-imovel.mjs torre-graca-1201'); process.exit(1); }
if (['painel', 'api', 'i', 'js', 'css', 'nucleo', 'vendor', 'fontes', 'saude'].includes(slug)) { console.error('Esse nome é usado pelo sistema. Escolha outro.'); process.exit(1); }
if (existsSync(url)) { console.error('Já existe um imóvel com esse nome.'); process.exit(1); }
mkdirSync(new URL('fotos/', url), { recursive: true }); { const p = JSON.parse(readFileSync(new URL('planta.json', mod))); delete p.vista; writeFileSync(new URL('planta.json', url), JSON.stringify(p, null, 1)); } cpSync(new URL('luz.bin', mod), new URL('luz.bin', url));
const j = JSON.parse(readFileSync(new URL('imovel.json', mod))); Object.assign(j, { titulo: 'Título do imóvel', resumo: 'Resumo em uma frase', capa: 'fotos/sala-1.webp', preco: null, custos: [], fatos: [], predio: [], ficha: [], contato: { responsavel: '', creci: '', whatsapp: '' } }); for (const c of Object.values(j.comodos)) { c.texto = ''; c.fotos = []; }
writeFileSync(new URL('imovel.json', url), JSON.stringify(j, null, 2)); console.log(`Criado imoveis/${slug}. Edite planta.json e imovel.json, coloque as fotos em fotos/ (nome.webp e nome-p.webp) e rode: npm run assar -- ${slug}`);
