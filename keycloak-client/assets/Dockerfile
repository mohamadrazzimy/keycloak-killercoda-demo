FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && test -f node_modules/keycloak-js/lib/keycloak.js
COPY server.mjs index.html app.js style.css ./
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
