# Visita virtual de apartamentos

Página de venda com o apartamento em 3D, simulação de reforma, captação de contatos e painel.

## Abrir neste computador
Dê dois cliques em `iniciar.bat`, ou rode `npm start`. Só precisa do Node.js 18 ou mais novo, sem instalar mais nada.
- Visita: http://localhost:3000
- Painel: http://localhost:3000/painel (a senha aparece na janela preta; para fixar uma, copie `.env.exemplo` para `.env` e preencha `PAINEL_SENHA`)

## Antes de divulgar
Em `imoveis/horto/imovel.json`:
- `contato.whatsapp`: número com 55 e DDD, só dígitos. Sem ele, o botão do WhatsApp não aparece.
- `contato.responsavel` e `contato.creci`: aparecem no rodapé.
- `preco`: valor em reais, só números. Vazio (`null`) mostra "informado no contato".

## Colocar na internet pelo Vercel
1. Em vercel.com, **Add New > Project** e importe este repositório. Não mude nada nas opções: `vercel.json` já tem tudo.
2. Antes de clicar em Deploy, em **Environment Variables**, preencha:
   - `WHATSAPP`: número que recebe os compradores, com DDD, só dígitos. Ele aparece no link do site.
   - `PAINEL_SENHA`: senha do painel de contatos. Use uma senha nova e longa.
   - `RESPONSAVEL` (opcional): nome que aparece no rodapé.
3. No projeto, aba **Storage**, crie um banco **Upstash for Redis** no plano gratuito e conecte ao projeto. As chaves entram sozinhas.
4. Em **Deployments**, use **Redeploy** para o site enxergar o banco.

Sem o banco, o painel fica desligado e o pedido só chega se a pessoa enviar a mensagem do WhatsApp. Cada envio de código para o GitHub atualiza o site sozinho.

## Outra hospedagem
Serve qualquer servidor Node.js com **disco permanente**, porque aí os contatos ficam em arquivo (`dados/`). Há um `Dockerfile` pronto: monte um volume em `/dados` e configure `PAINEL_SENHA`, `PAINEL_CHAVE` e `URL_PUBLICA`. Sem disco permanente, os contatos somem a cada reinício.

## Vários clientes
1. `node ferramentas/novo-imovel.mjs torre-graca-1201` cria a pasta do imóvel; o endereço vira `/torre-graca-1201`.
2. No painel, em Clientes, crie o acesso e marque os imóveis dele. A senha aparece uma única vez.
3. O cliente entra no mesmo `/painel` e vê só os contatos dos imóveis dele.

## Refazer o processo para outro apartamento
1. **Medir**: largura, profundidade e pé-direito de cada cômodo, mais posição de portas e janelas. Ou peça a planta baixa.
2. **Fotografar**: duas fotos por cômodo, de cantos opostos.
3. **Planta**: preencha `planta.json` (cômodos, vãos, móveis). As medidas são em metros; x cresce para a direita, z para baixo.
4. **Luz**: `npm install` e `npm run assar -- slug 128`. Refaça sempre que mudar a planta ou os móveis.
5. **Textos e fotos**: `imovel.json` e pasta `fotos/` (cada foto em `nome.webp`, até 1600 px, e `nome-p.webp`, até 640 px).

Os móveis disponíveis estão em `publico/nucleo/moveis.js`; as opções de reforma, em `publico/nucleo/acabamentos.js`.

## Ligar ao n8n
Coloque o endereço do Webhook em `WEBHOOK_URL` (recebe todos os contatos) ou no cadastro do cliente (recebe só os dele). Cada contato chega em JSON.
