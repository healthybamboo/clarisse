// Composition root — DI コンテナを組み、migration を適用してから Hono アプリを配線する唯一の場所。
// ランタイム非依存（serve しない）: dev は @hono/vite-dev-server が、prod は main.ts が配信する。
import "reflect-metadata";
import type { Hono } from "hono";
import type { DependencyContainer } from "tsyringe";
import { CreateIssue } from "./application/usecases/issue/createIssue.ts";
import { GetIssue } from "./application/usecases/issue/getIssue.ts";
import { GetIssues } from "./application/usecases/issue/getIssues.ts";
import { PublishIssues } from "./application/usecases/issue/publishIssues.ts";
import { UpdateIssue } from "./application/usecases/issue/updateIssue.ts";
import { CreateOutlet } from "./application/usecases/outlet/createOutlet.ts";
import { GetOutlet } from "./application/usecases/outlet/getOutlet.ts";
import { GetOutlets } from "./application/usecases/outlet/getOutlets.ts";
import { UpdateOutlet } from "./application/usecases/outlet/updateOutlet.ts";
import { buildContainer } from "./di/container.ts";
import { TOKENS } from "./di/tokens.ts";
import { migrateMariaDb } from "./infrastructure/mariadb/db.ts";
import { createServer } from "./interface/http/server.ts";

// dev（@hono/vite-dev-server）はビュー変更のたびに entry を再評価する。コンテナ（＝DB pool）と
// migration は重い＆副作用なので globalThis に一度だけ載せ、再評価では使い回して pool 増殖を防ぐ。
// prod（vite build）では一度しか評価されないので実質ただのモジュールシングルトン。
interface AdminBootstrap {
  container?: DependencyContainer;
  migrated?: Promise<void>;
}
const globalScope = globalThis as unknown as { __clarisseAdmin?: AdminBootstrap };
if (!globalScope.__clarisseAdmin) {
  globalScope.__clarisseAdmin = {};
}
const bootstrap = globalScope.__clarisseAdmin;

if (!bootstrap.container) {
  bootstrap.container = buildContainer();
}
const c = bootstrap.container;

// 起動時に編集元(MariaDB) の migration を自動適用してから配線する（トップレベル await で完了を待つ）。
if (!bootstrap.migrated) {
  bootstrap.migrated = migrateMariaDb(c.resolve(TOKENS.MARIA_DB));
}
await bootstrap.migrated;

/** HTTP サーバのポート（config 由来）。main.ts（Node 配信）が listen に使う。 */
export const port: number = c.resolve(TOKENS.SERVER_PORT);

/** 配線済みの Hono アプリ。dev-server の entry ＆ main.ts の配信対象。 */
const app: Hono = createServer({
  health: c.resolve(TOKENS.HEALTH_PROBE),
  issues: {
    getIssues: c.resolve(GetIssues),
    getIssue: c.resolve(GetIssue),
    createIssue: c.resolve(CreateIssue),
    updateIssue: c.resolve(UpdateIssue),
    publishIssues: c.resolve(PublishIssues),
  },
  outlets: {
    getOutlets: c.resolve(GetOutlets),
    getOutlet: c.resolve(GetOutlet),
    createOutlet: c.resolve(CreateOutlet),
    updateOutlet: c.resolve(UpdateOutlet),
  },
});

export default app;
