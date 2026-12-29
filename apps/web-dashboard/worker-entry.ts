import app from "vinext/server/app-router-entry";

import { runAutoAnalyzeTick } from "./src/lib/auto-analyze";
import { handleLiveRequest } from "./src/lib/live";

export default {
  fetch: (request, env, ctx) => {
    if (request.method === "GET") {
      const { pathname } = new URL(request.url);
      if (pathname === "/api/live" || pathname === "/api/live/") {
        return handleLiveRequest(env);
      }
    }
    return app.fetch(request, env, ctx);
  },
  async scheduled(controller, env) {
    await runAutoAnalyzeTick(env, controller.scheduledTime);
  },
} satisfies ExportedHandler<Cloudflare.Env>;
