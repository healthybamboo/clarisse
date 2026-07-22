import { type Region, RegionCode } from "@clarisse/domain";
import { Hono } from "hono";
import type { CreateRegion } from "../../../application/usecases/region/createRegion.ts";
import type { GetRegion } from "../../../application/usecases/region/getRegion.ts";
import type { GetRegions } from "../../../application/usecases/region/getRegions.ts";
import type { UpdateRegion } from "../../../application/usecases/region/updateRegion.ts";
import { formatError } from "../errorMessage.ts";
import { NewRegionInputSchema } from "../schemas/regionInput.schema.ts";
import { RegionEditorPage, type RegionFormValues } from "../views/RegionEditorPage.tsx";
import { RegionsListPage } from "../views/RegionsListPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * Region オーサリングのルート束が要求するユースケース。
 * @property getRegions 一覧取得。
 * @property getRegion 単体取得（編集プリフィル）。
 * @property createRegion 作成。
 * @property updateRegion 更新。
 */
export interface RegionRouteDeps {
  getRegions: GetRegions;
  getRegion: GetRegion;
  createRegion: CreateRegion;
  updateRegion: UpdateRegion;
}

/** 一覧画面の外枠（パンくず・現在地）。 */
const LIST_PAGE = { title: "リージョン", nav: "regions", crumbs: <b>リージョン</b> } as const;

/**
 * 編集/追加画面の外枠を組み立てる。
 * @param label - パンくず末尾に出す文言。
 * @returns 外枠情報。
 */
function editorPage(label: string) {
  return {
    title: `リージョンを${label}`,
    nav: "regions",
    crumbs: (
      <>
        <a href="/regions">リージョン</a> › <b>{label}</b>
      </>
    ),
  } as const;
}

/**
 * ドメイン {@link Region} をフォームの平坦な初期値へ写す。
 * @param region - プリフィルする {@link Region}。
 * @returns フォーム初期値（{@link RegionFormValues}）。
 */
function toFormValues(region: Region): RegionFormValues {
  return {
    id: region.id,
    code: region.code,
    nameEn: region.name.en,
    nameJa: region.name.ja,
  };
}

/**
 * POST された生ボディをフォーム初期値へ写す（検証失敗の差し戻しで入力を保つため）。
 * @param body - `parseBody` の結果。
 * @returns フォーム初期値（{@link RegionFormValues}）。
 */
function bodyToFormValues(body: Record<string, unknown>): RegionFormValues {
  return {
    id: String(body.id ?? ""),
    code: String(body.code ?? RegionCode.International),
    nameEn: String(body.nameEn ?? ""),
    nameJa: String(body.nameJa ?? ""),
  };
}

/**
 * Region（配信国/地域）のオーサリング UI ルータを組み立てる（薄く: parse → ユースケース 1 つ → React 描画）。
 * @param deps - 注入されるユースケース（{@link RegionRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function regionsRoutes(deps: RegionRouteDeps): Hono {
  const router = new Hono();

  router.get("/regions", async (c) => {
    const regions = await deps.getRegions.execute();
    return c.html(
      renderPage(LIST_PAGE, <RegionsListPage regions={regions} flash={c.req.query("flash")} />),
    );
  });

  router.get("/regions/new", (c) =>
    c.html(
      renderPage(
        editorPage("追加"),
        <RegionEditorPage
          mode="create"
          action="/regions"
          values={{
            id: crypto.randomUUID(),
            code: RegionCode.International,
            nameEn: "",
            nameJa: "",
          }}
        />,
      ),
    ),
  );

  router.get("/regions/:id/edit", async (c) => {
    const region = await deps.getRegion.execute(c.req.param("id"));
    if (!region) {
      return c.html(
        renderPage(
          LIST_PAGE,
          <RegionsListPage
            regions={[]}
            flash={`リージョンが見つかりません: ${c.req.param("id")}`}
          />,
        ),
        404,
      );
    }
    return c.html(
      renderPage(
        editorPage("編集"),
        <RegionEditorPage
          mode="edit"
          action={`/regions/${region.id}`}
          values={toFormValues(region)}
        />,
      ),
    );
  });

  router.post("/regions", async (c) => {
    const body = await c.req.parseBody();
    try {
      const command = NewRegionInputSchema.parse(body);
      const region = await deps.createRegion.execute(command);
      return c.redirect(`/regions?flash=作成しました: ${region.code}`);
    } catch (error) {
      return c.html(
        renderPage(
          editorPage("追加"),
          <RegionEditorPage
            mode="create"
            action="/regions"
            values={bodyToFormValues(body)}
            error={formatError(error)}
          />,
        ),
        400,
      );
    }
  });

  router.post("/regions/:id", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    try {
      const command = NewRegionInputSchema.parse(body);
      const region = await deps.updateRegion.execute(command);
      return c.redirect(`/regions?flash=更新しました: ${region.code}`);
    } catch (error) {
      return c.html(
        renderPage(
          editorPage("編集"),
          <RegionEditorPage
            mode="edit"
            action={`/regions/${id}`}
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
