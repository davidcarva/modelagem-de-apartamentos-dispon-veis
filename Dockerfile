FROM node:22-alpine
WORKDIR /app
COPY server.js package.json ./
COPY publico ./publico
COPY imoveis ./imoveis
ENV HOST=0.0.0.0 PORT=3000 PASTA_DADOS=/dados HTTPS=1 ATRAS_DE_PROXY=1
VOLUME /dados
EXPOSE 3000
CMD ["node", "server.js"]
