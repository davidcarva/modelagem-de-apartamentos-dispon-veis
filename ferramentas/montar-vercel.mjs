// Junta em public/ os arquivos fixos que o Vercel entrega direto (3D, fotos, estilos). Páginas e API ficam com o servidor.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('../', import.meta.url)), P = R + 'public/';
rmSync(P, { recursive: true, force: true }); mkdirSync(P);
for (const d of ['js', 'css', 'nucleo', 'vendor', 'fontes']) cpSync(R + 'publico/' + d, P + d, { recursive: true, filter: a => !/revisao\.(js|css)$/.test(a) });
for (const s of readdirSync(R + 'imoveis')) if (existsSync(`${R}imoveis/${s}/imovel.json`)) for (const a of ['planta.json', 'luz.bin', 'fotos']) if (existsSync(`${R}imoveis/${s}/${a}`)) cpSync(`${R}imoveis/${s}/${a}`, `${P}i/${s}/${a}`, { recursive: true });
console.log('public/ pronto');
