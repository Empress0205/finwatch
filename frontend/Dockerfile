# ── Stage 1: build the production bundle ────────────────────────────────────
FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
# Retry on transient network drops (ECONNRESET) — arm64 runs under QEMU and is
# especially prone to them; a single blip must not fail the whole build.
RUN npm ci --fetch-retries=5 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000 --fetch-timeout=600000

COPY . .
RUN npm run build

# ── Stage 2: production dependencies only (SSR bundle keeps react/@tanstack
#    et al. as external imports, so the runtime needs them) ──────────────────
FROM node:20-alpine AS deps

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev --fetch-retries=5 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000 --fetch-timeout=600000

# ── Stage 3: runtime ─────────────────────────────────────────────────────────
FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY server.node.mjs package.json ./

EXPOSE 8080

CMD ["node", "server.node.mjs"]
