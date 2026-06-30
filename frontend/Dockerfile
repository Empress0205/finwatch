FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 8080

# NOTE: This project targets Cloudflare Workers (see @cloudflare/vite-plugin).
# The Vite dev server (backed by Miniflare) is the correct way to run it
# in a self-hosted Docker environment.
# For production traffic, deploy the frontend to Cloudflare Pages instead.
CMD ["npm", "run", "dev"]
