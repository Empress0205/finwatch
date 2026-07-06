// Production server for the built app (dist/).
// Static assets are served from dist/client; everything else falls through
// to the TanStack Start SSR handler in dist/server.
import { serve } from "srvx";
import { serveStatic } from "srvx/static";

import handler from "./dist/server/server.js";

const port = Number(process.env.PORT ?? 8080);

serve({
  port,
  hostname: "0.0.0.0",
  middleware: [serveStatic({ dir: "./dist/client" })],
  fetch: handler.fetch,
});

console.log(`FinWatch frontend listening on http://0.0.0.0:${port}`);
