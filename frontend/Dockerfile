FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# VITE_API_URL must be set as an environment variable in docker-compose.
# Vite's dev server reads it at runtime (no build-time baking needed here).
ENV VITE_API_URL=http://localhost:8000

EXPOSE 3000

# NOTE: This project targets Cloudflare Workers (see @cloudflare/vite-plugin).
# The Vite dev server (backed by Miniflare) is the correct way to run it
# in a self-hosted Docker environment.
# For production traffic, deploy the frontend to Cloudflare Pages instead.
CMD ["npm", "run", "dev"]
