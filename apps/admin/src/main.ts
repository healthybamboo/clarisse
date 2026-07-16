// Node ランタイムの配信エントリ（prod）。`vite build --ssr` でバンドルし `node dist/main.js` で起動する。
// 合成（コンテナ・migration・配線）は app.ts に集約し、ここは @hono/node-server で listen するだけ。
import { serve } from "@hono/node-server";
import app, { port } from "./app.ts";

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`[clarisse-admin] http://localhost:${info.port}`);
});
