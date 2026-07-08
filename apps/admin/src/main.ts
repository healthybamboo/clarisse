// Composition root — DI コンテナを組み、MariaDB migration を適用し、サーバに配線する唯一の場所。
// フロー: フォーム → MariaDB 保存 → publish → D1 upsert → reader が SSR 表示。
import "reflect-metadata";
import { serve } from "@hono/node-server";
import { CreateIssue } from "./application/usecases/issue/createIssue.ts";
import { GetIssues } from "./application/usecases/issue/getIssues.ts";
import { PublishIssues } from "./application/usecases/issue/publishIssues.ts";
import { buildContainer } from "./di/container.ts";
import { Tokens } from "./di/tokens.ts";
import { migrateMariaDb } from "./infrastructure/mariadb/db.ts";
import { NewAuthoredIssueMapper } from "./interface/http/mapper/newAuthoredIssue.mapper.ts";
import { createServer } from "./interface/http/server.ts";

const c = buildContainer();

// MariaDB の未適用 migration を起動時に適用（docker init.sql は廃止）。
await migrateMariaDb(c.resolve(Tokens.mariaDb));

const app = createServer({
  getIssues: c.resolve(GetIssues),
  createIssue: c.resolve(CreateIssue),
  publishIssues: c.resolve(PublishIssues),
  newAuthoredIssueMapper: c.resolve(NewAuthoredIssueMapper),
  health: c.resolve(Tokens.healthProbe),
  viewConfig: c.resolve(Tokens.viewConfig),
});

serve({ fetch: app.fetch, port: c.resolve(Tokens.serverPort) }, (info) => {
  console.log(`[clarisse-admin] http://localhost:${info.port}`);
});
