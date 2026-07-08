import { IssueValidationError } from "@clarisse/domain";
import { Hono } from "hono";
import type { CreateIssue } from "../../../application/usecases/issue/createIssue.ts";
import type { GetIssues } from "../../../application/usecases/issue/getIssues.ts";
import type { PublishIssues } from "../../../application/usecases/issue/publishIssues.ts";
import type { NewAuthoredIssueMapper } from "../mapper/newAuthoredIssue.mapper.ts";
import { CreateIssueForm } from "../schemas/createIssue.schema.ts";
import { type Flash, type IssuesPageConfig, renderIssuesPage } from "../views/issuesPage.ts";

/**
 * issue ルートが必要とするユースケースと表示設定。
 * @property getIssues 一覧取得ユースケース。
 * @property createIssue 作成ユースケース。
 * @property publishIssues publish ユースケース。
 * @property newAuthoredIssueMapper フォーム→ドメイン入力のマッパー。
 * @property viewConfig ビューに渡す表示設定。
 */
export interface IssueRoutesDeps {
  getIssues: GetIssues;
  createIssue: CreateIssue;
  publishIssues: PublishIssues;
  newAuthoredIssueMapper: NewAuthoredIssueMapper;
  viewConfig: IssuesPageConfig;
}

/**
 * フラッシュメッセージ付きのリダイレクト先を組み立てる。
 * @param ok - 成功なら `true`。
 * @param msg - 表示メッセージ。
 * @returns `/?ok=…&msg=…` 形式の URL。
 */
function redirectFlash(ok: boolean, msg: string): string {
  return `/?ok=${ok ? "1" : "0"}&msg=${encodeURIComponent(msg)}`;
}

/**
 * issue の一覧・作成・publish を担う HTTP ルート。ビジネスロジックは持たず、
 * 入力を parse → ユースケースを 1 つ呼ぶ → 描画/リダイレクトするだけ。
 * @param deps - 注入されるユースケースと表示設定。
 * @returns マウント可能な Hono ルータ。
 */
export function issueRoutes(deps: IssueRoutesDeps): Hono {
  const app = new Hono();

  app.get("/", async (c) => {
    const msg = c.req.query("msg");
    const flash: Flash = msg ? { ok: c.req.query("ok") === "1", msg } : null;
    try {
      const issues = await deps.getIssues.execute();
      return c.html(renderIssuesPage(issues, flash, deps.viewConfig));
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      return c.html(
        renderIssuesPage(
          [],
          {
            ok: false,
            msg: `MariaDB に接続できません: ${detail}（docker compose up -d --wait 済み？）`,
          },
          deps.viewConfig,
        ),
      );
    }
  });

  app.post("/issues", async (c) => {
    // 境界: フォームを zod で検証 → Mapper でドメイン入力へ写す（以降は型を信頼）。
    const parsed = CreateIssueForm.safeParse(await c.req.parseBody());
    if (!parsed.success) {
      return c.redirect(
        redirectFlash(false, parsed.error.issues[0]?.message ?? "入力が不正です。"),
      );
    }
    const input = deps.newAuthoredIssueMapper.map(parsed.data);
    try {
      await deps.createIssue.execute(input);
      return c.redirect(redirectFlash(true, `MariaDB に保存しました: ${input.slug}`));
    } catch (err) {
      const msg =
        err instanceof IssueValidationError
          ? err.message
          : `保存に失敗: ${err instanceof Error ? err.message : String(err)}`;
      return c.redirect(redirectFlash(false, msg));
    }
  });

  app.post("/publish", async (c) => {
    try {
      const count = await deps.publishIssues.execute();
      const msg =
        count === 0
          ? "公開対象がありません（MariaDB が空です）。"
          : `D1(${deps.viewConfig.d1Target}) へ ${count} 件を公開しました。`;
      return c.redirect(redirectFlash(count > 0, msg));
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      return c.redirect(redirectFlash(false, `publish 失敗: ${detail}`));
    }
  });

  return app;
}
