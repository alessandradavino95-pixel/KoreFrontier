# Build static web client, then run Gemini proxy + static server.
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run web:build

FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PROXY_PORT=8787

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm install --no-save tsx

COPY --from=builder /app/web/dist ./web/dist
COPY server ./server
COPY agent ./agent
COPY services ./services
COPY mock ./mock
COPY types ./types
COPY tsconfig.json ./

EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8787/health || exit 1

CMD ["npx", "tsx", "server/proxy.ts"]
