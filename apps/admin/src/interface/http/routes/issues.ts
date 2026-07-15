import { Hono } from "hono";
import { ZodError } from "zod";
import type { CreateIssue } from "../../../application/usecases/issue/createIssue.ts";
import type { GetIssue } from "../../../application/usecases/issue/getIssue.ts";
import type { GetIssues } from "../../../application/usecases/issue/getIssues.ts";
import { IssueValidationError } from "../../../application/usecases/issue/issueValidationError.ts";
import { PublishClosureError } from "../../../application/usecases/issue/publishClosureError.ts";
import type { PublishIssues } from "../../../application/usecases/issue/publishIssues.ts";
import type { UpdateIssue } from "../../../application/usecases/issue/updateIssue.ts";
import { NewIssueInputSchema } from "../schemas/issueInput.schema.ts";
import { NEW_ISSUE_TEMPLATE, renderIssueEditor } from "../views/issueEditorPage.ts";
import { issueToInputJson } from "../views/issueSerialize.ts";
import { renderIssuesList } from "../views/issuesListPage.ts";

/**
 * Issue オーサリングのルート束（一覧・作成・編集・公開）が要求するユースケース。
 * @property getIssues 一覧取得。
 * @property getIssue 単体取得（編集プリフィル）。
 * @property createIssue 作成。
 * @property updateIssue 更新。
 * @property publishIssues D1 へ公開。
 */
export interface IssueRouteDeps {
  getIssues: GetIssues;
  getIssue: GetIssue;
  createIssue: CreateIssue;
  updateIssue: UpdateIssue;
  publishIssues: PublishIssues;
}

/**
 * 失敗理由を人が読める 1 テキストに整形する（フォームに差し戻して表示）。
 * @param error - 送出されたエラー。
 * @returns 表示用メッセージ。
 */
function formatError(error: unknown): string {
  if (error instanceof ZodError) {
    return `入力の形が不正です:\n${error.issues.map((i) => `- ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n")}`;
  }
  if (error instanceof IssueValidationError) {
    const detail = error.violations.map((v) => `- ${v.code}: ${v.detail}`).join("\n");
    return detail ? `${error.message}\n${detail}` : error.message;
  }
  if (error instanceof PublishClosureError || error instanceof Error) {
    return error.message;
  }
  return String(error);
}

/**
 * Issue のオーサリング UI ルータを組み立てる。
 *
 * ハンドラは薄く: 入力を parse（schema）→ ユースケースを 1 つ呼ぶ → 描画（or リダイレクト）。
 * @param deps - 注入されるユースケース（{@link IssueRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function issuesRoutes(deps: IssueRouteDeps): Hono {
  const app = new Hono();

  app.get("/issues", async (c) => {
    const issues = await deps.getIssues.execute();
    return c.html(renderIssuesList(issues, c.req.query("flash")));
  });

  app.get("/issues/new", (c) =>
    c.html(renderIssueEditor({ mode: "create", action: "/issues", jsonText: NEW_ISSUE_TEMPLATE })),
  );

  app.get("/issues/:id/edit", async (c) => {
    const issue = await deps.getIssue.execute(c.req.param("id"));
    if (!issue) {
      return c.html(renderIssuesList([], `issue not found: ${c.req.param("id")}`), 404);
    }
    return c.html(
      renderIssueEditor({
        mode: "edit",
        action: `/issues/${issue.id}`,
        jsonText: issueToInputJson(issue),
      }),
    );
  });

  app.post("/issues", async (c) => {
    const payload = String((await c.req.parseBody()).payload ?? "");
    try {
      const command = NewIssueInputSchema.parse(JSON.parse(payload));
      const issue = await deps.createIssue.execute(command);
      return c.redirect(`/issues?flash=created ${issue.id}`);
    } catch (error) {
      return c.html(
        renderIssueEditor({
          mode: "create",
          action: "/issues",
          jsonText: payload,
          error: formatError(error),
        }),
        400,
      );
    }
  });

  app.post("/issues/:id", async (c) => {
    const id = c.req.param("id");
    const payload = String((await c.req.parseBody()).payload ?? "");
    try {
      const command = NewIssueInputSchema.parse(JSON.parse(payload));
      const issue = await deps.updateIssue.execute(command);
      return c.redirect(`/issues?flash=updated ${issue.id}`);
    } catch (error) {
      return c.html(
        renderIssueEditor({
          mode: "edit",
          action: `/issues/${id}`,
          jsonText: payload,
          error: formatError(error),
        }),
        400,
      );
    }
  });

  app.post("/issues/:id/publish", async (c) => {
    const id = c.req.param("id");
    try {
      await deps.publishIssues.execute(id);
      return c.redirect(`/issues?flash=published ${id}`);
    } catch (error) {
      return c.redirect(`/issues?flash=publish failed: ${formatError(error).split("\n")[0]}`);
    }
  });

  return app;
}
