# ── Stage 1: build the production bundle ────────────────────────────────────
FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# ── Stage 2: production dependencies only (SSR bundle keeps react/@tanstack
#    et al. as external imports, so the runtime needs them) ──────────────────
FROM node:20-alpine AS deps

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

# ── Stage 3: runtime ─────────────────────────────────────────────────────────
FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY server.node.mjs package.json ./

EXPOSE 8080

CMD ["node", "server.node.mjs"]
