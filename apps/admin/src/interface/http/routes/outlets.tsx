import { MediaType, type Outlet, PublishStatus, RegionCode } from "@clarisse/domain";
import { Hono } from "hono";
import type { CreateOutlet } from "../../../application/usecases/outlet/createOutlet.ts";
import type { GetOutlet } from "../../../application/usecases/outlet/getOutlet.ts";
import type { GetOutlets } from "../../../application/usecases/outlet/getOutlets.ts";
import type { UpdateOutlet } from "../../../application/usecases/outlet/updateOutlet.ts";
import { formatError } from "../errorMessage.ts";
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
    regionCode: outlet.regionCode,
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
    regionCode: String(body.regionCode ?? RegionCode.International),
    status: String(body.status ?? PublishStatus.Draft),
  };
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
      renderPage(
        { title: "媒体", nav: "outlets", crumbs: <b>媒体</b> },
        <OutletsListPage outlets={outlets} flash={c.req.query("flash")} />,
      ),
    );
  });

  router.get("/outlets/new", (c) =>
    c.html(
      renderPage(
        {
          title: "媒体を追加",
          nav: "outlets",
          crumbs: (
            <>
              <a href="/outlets">媒体</a> › <b>追加</b>
            </>
          ),
        },
        <OutletEditorPage
          mode="create"
          action="/outlets"
          values={{
            id: crypto.randomUUID(),
            slug: "",
            nameEn: "",
            nameJa: "",
            type: MediaType.Newspaper,
            regionCode: RegionCode.International,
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
          { title: "媒体", nav: "outlets", crumbs: <b>媒体</b> },
          <OutletsListPage outlets={[]} flash={`媒体が見つかりません: ${c.req.param("id")}`} />,
        ),
        404,
      );
    }
    return c.html(
      renderPage(
        {
          title: "媒体を編集",
          nav: "outlets",
          crumbs: (
            <>
              <a href="/outlets">媒体</a> › <b>{outlet.slug.value}</b>
            </>
          ),
        },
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
          {
            title: "媒体を追加",
            nav: "outlets",
            crumbs: (
              <>
                <a href="/outlets">媒体</a> › <b>追加</b>
              </>
            ),
          },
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
          {
            title: "媒体を編集",
            nav: "outlets",
            crumbs: (
              <>
                <a href="/outlets">媒体</a> › <b>編集</b>
              </>
            ),
          },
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
