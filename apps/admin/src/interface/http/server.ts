import { Hono } from "hono";
import type { CreateIssue } from "../../application/usecases/issue/createIssue.ts";
import type { GetIssues } from "../../application/usecases/issue/getIssues.ts";
import type { PublishIssues } from "../../application/usecases/issue/publishIssues.ts";
import type { HealthProbe } from "../../infrastructure/mariadb/healthProbe.ts";
import type { NewAuthoredIssueMapper } from "./mapper/newAuthoredIssue.mapper.ts";
import { healthRoutes } from "./routes/health.ts";
import { issueRoutes } from "./routes/issues.ts";
import type { IssuesPageConfig } from "./views/issuesPage.ts";

/**
 * サーバ組み立てに必要な依存（すべて composition root から注入）。
 * @property getIssues 一覧取得ユースケース。
 * @property createIssue 作成ユースケース。
 * @property publishIssues publish ユースケース。
 * @property newAuthoredIssueMapper フォーム→ドメイン入力のマッパー。
 * @property health 死活確認。
 * @property viewConfig ビューに渡す表示設定。
 */
export interface ServerDeps {
  getIssues: GetIssues;
  createIssue: CreateIssue;
  publishIssues: PublishIssues;
  newAuthoredIssueMapper: NewAuthoredIssueMapper;
  health: HealthProbe;
  viewConfig: IssuesPageConfig;
}

/**
 * ユースケースを配線した Hono アプリを組み立てる（自身は I/O しない）。
 * @param deps - 注入される依存。
 * @returns 起動可能な Hono アプリ。
 */
export function createServer(deps: ServerDeps): Hono {
  const app = new Hono();
  app.route(
    "/",
    issueRoutes({
      getIssues: deps.getIssues,
      createIssue: deps.createIssue,
      publishIssues: deps.publishIssues,
      newAuthoredIssueMapper: deps.newAuthoredIssueMapper,
      viewConfig: deps.viewConfig,
    }),
  );
  app.route("/", healthRoutes(deps.health));
  return app;
}
