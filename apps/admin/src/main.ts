// Composition root — DI コンテナを組み、サーバに配線する唯一の場所。
// 本 PR は環境セットアップにスコープを絞るため、admin は MariaDB 死活確認（/health）のみを提供する。
import "reflect-metadata";
import { serve } from "@hono/node-server";
import { buildContainer } from "./di/container.ts";
import { Tokens } from "./di/tokens.ts";
import { createServer } from "./interface/http/server.ts";

const c = buildContainer();

const app = createServer({
  health: c.resolve(Tokens.HEALTH_PROBE),
});

serve({ fetch: app.fetch, port: c.resolve(Tokens.SERVER_PORT) }, (info) => {
  console.log(`[clarisse-admin] http://localhost:${info.port}`);
});
