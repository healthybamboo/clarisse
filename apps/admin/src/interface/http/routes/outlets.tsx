import { MediaType, type Outlet, PublishStatus } from "@clarisse/domain";
import { Hono } from "hono";
import { ZodError } from "zod";
import type { CreateOutlet } from "../../../application/usecases/outlet/createOutlet.ts";
import type { GetOutlet } from "../../../application/usecases/outlet/getOutlet.ts";
import type { GetOutlets } from "../../../application/usecases/outlet/getOutlets.ts";
import { OutletValidationError } from "../../../application/usecases/outlet/outletValidationError.ts";
import type { UpdateOutlet } from "../../../application/usecases/outlet/updateOutlet.ts";
import { NewOutletInputSchema } from "../schemas/outletInput.schema.ts";
import { OutletEditorPage, type OutletFormValues } from "../views/OutletEditorPage.tsx";
import { OutletsListPage } from "../views/OutletsListPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * Outlet オーサリングのルート束が要求するユースケース。
 * @property getOutlets 一覧取得。
 * @property getOutlet 単体取得（編集プリフィル）。
 * @property createOutlet 作成。
 * @property updateOutlet 更新。
 */
export interface OutletRouteDeps {
  getOutlets: GetOutlets;
  getOutlet: GetOutlet;
  createOutlet: CreateOutlet;
  updateOutlet: UpdateOutlet;
}

/**
 * ドメイン {@link Outlet} をフォームの平坦な初期値へ写す。
 * @param outlet - プリフィルする {@link Outlet}。
 * @returns フォーム初期値（{@link OutletFormValues}）。
 */
function toFormValues(outlet: Outlet): OutletFormValues {
  return {
    id: outlet.id,
    slug: outlet.slug.value,
    nameEn: outlet.name.en,
    nameJa: outlet.name.ja,
    type: outlet.type,
    status: outlet.status,
  };
}

/**
 * POST された生ボディをフォーム初期値へ写す（検証失敗の差し戻しで入力を保つため）。
 * @param body - `parseBody` の結果。
 * @returns フォーム初期値（{@link OutletFormValues}）。
 */
function bodyToFormValues(body: Record<string, unknown>): OutletFormValues {
  return {
    id: String(body.id ?? ""),
    slug: String(body.slug ?? ""),
    nameEn: String(body.nameEn ?? ""),
    nameJa: String(body.nameJa ?? ""),
    type: String(body.type ?? MediaType.Newspaper),
    status: String(body.status ?? PublishStatus.Draft),
  };
}

/**
 * 失敗理由を人が読める 1 テキストへ整形する（フォームに差し戻して表示）。
 * @param error - 送出されたエラー。
 * @returns 表示用メッセージ。
 */
function formatError(error: unknown): string {
  if (error instanceof ZodError) {
    return `入力の形が不正です:\n${error.issues.map((i) => `- ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n")}`;
  }
  if (error instanceof OutletValidationError || error instanceof Error) {
    return error.message;
  }
  return String(error);
}

/**
 * Outlet（媒体マスタ）のオーサリング UI ルータを組み立てる（薄く: parse → ユースケース 1 つ → React 描画）。
 * @param deps - 注入されるユースケース（{@link OutletRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function outletsRoutes(deps: OutletRouteDeps): Hono {
  const router = new Hono();

  router.get("/outlets", async (c) => {
    const outlets = await deps.getOutlets.execute();
    return c.html(
      renderPage("Outlets", <OutletsListPage outlets={outlets} flash={c.req.query("flash")} />),
    );
  });

  router.get("/outlets/new", (c) =>
    c.html(
      renderPage(
        "New Outlet",
        <OutletEditorPage
          mode="create"
          action="/outlets"
          values={{
            id: crypto.randomUUID(),
            slug: "",
            nameEn: "",
            nameJa: "",
            type: MediaType.Newspaper,
            status: PublishStatus.Draft,
          }}
        />,
      ),
    ),
  );

  router.get("/outlets/:id/edit", async (c) => {
    const outlet = await deps.getOutlet.execute(c.req.param("id"));
    if (!outlet) {
      return c.html(
        renderPage(
          "Outlets",
          <OutletsListPage outlets={[]} flash={`outlet not found: ${c.req.param("id")}`} />,
        ),
        404,
      );
    }
    return c.html(
      renderPage(
        "Edit Outlet",
        <OutletEditorPage
          mode="edit"
          action={`/outlets/${outlet.id}`}
          values={toFormValues(outlet)}
        />,
      ),
    );
  });

  router.post("/outlets", async (c) => {
    const body = await c.req.parseBody();
    try {
      const command = NewOutletInputSchema.parse(body);
      const outlet = await deps.createOutlet.execute(command);
      return c.redirect(`/outlets?flash=作成しました: ${outlet.slug.value}`);
    } catch (error) {
      return c.html(
        renderPage(
          "New Outlet",
          <OutletEditorPage
            mode="create"
            action="/outlets"
            values={bodyToFormValues(body)}
            error={formatError(error)}
          />,
        ),
        400,
      );
    }
  });

  router.post("/outlets/:id", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    try {
      const command = NewOutletInputSchema.parse(body);
      const outlet = await deps.updateOutlet.execute(command);
      return c.redirect(`/outlets?flash=更新しました: ${outlet.slug.value}`);
    } catch (error) {
      return c.html(
        renderPage(
          "Edit Outlet",
          <OutletEditorPage
            mode="edit"
            action={`/outlets/${id}`}
            values={bodyToFormValues(body)}
            error={formatError(error)}
          />,
        ),
        400,
      );
    }
  });

  return router;
}
