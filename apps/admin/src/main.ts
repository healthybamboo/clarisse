// Composition root — DI コンテナを組み、migration を適用してからサーバに配線する唯一の場所。
import "reflect-metadata";
import { serve } from "@hono/node-server";
import { CreateIssue } from "./application/usecases/issue/createIssue.ts";
import { GetIssue } from "./application/usecases/issue/getIssue.ts";
import { GetIssues } from "./application/usecases/issue/getIssues.ts";
import { PublishIssues } from "./application/usecases/issue/publishIssues.ts";
import { UpdateIssue } from "./application/usecases/issue/updateIssue.ts";
import { buildContainer } from "./di/container.ts";
import { TOKENS } from "./di/tokens.ts";
import { migrateMariaDb } from "./infrastructure/mariadb/db.ts";
import { createServer } from "./interface/http/server.ts";

const c = buildContainer();

// 起動時に編集元(MariaDB) の migration を自動適用してから listen する。
await migrateMariaDb(c.resolve(TOKENS.MARIA_DB));

const app = createServer({
  health: c.resolve(TOKENS.HEALTH_PROBE),
  issues: {
    getIssues: c.resolve(GetIssues),
    getIssue: c.resolve(GetIssue),
    createIssue: c.resolve(CreateIssue),
    updateIssue: c.resolve(UpdateIssue),
    publishIssues: c.resolve(PublishIssues),
  },
});

serve({ fetch: app.fetch, port: c.resolve(TOKENS.SERVER_PORT) }, (info) => {
  console.log(`[clarisse-admin] http://localhost:${info.port}`);
});
