import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";

// TanStack Start >=1.169 expects this virtual module to be provided by its
// Vite plugin. The installed version of @lovable.dev/vite-tanstack-config
// doesn't register it yet, so we stub it here to unblock the dev server.
function tanstackStartHeadScriptsStub(): Plugin {
  const VIRTUAL_ID = "tanstack-start-injected-head-scripts:v";
  const RESOLVED_ID = "\0" + VIRTUAL_ID;
  return {
    name: "tanstack-start-head-scripts-stub",
    resolveId(id: string) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    load(id: string) {
      if (id === RESOLVED_ID) {
        return `export const injectedHeadScripts = "";`;
      }
    },
  };
}

export default defineConfig({
  plugins: [tanstackStartHeadScriptsStub()],
  // Build for a plain Node server (self-hosted Docker), not Cloudflare Workers.
  cloudflare: false,
  tanstackStart: {
    server: { entry: "server" },
  },
  server: {
    host: "0.0.0.0",
    port: 8080,
    allowedHosts: true,
  },
});
