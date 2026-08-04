import { Hono } from "hono";
import type { GetHeroImages } from "../../../application/usecases/issue/getHeroImages.ts";
import { ImagesListPage } from "../views/ImagesListPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * 画像一覧のルート束が要求するユースケース。
 * @property getHeroImages 記事に設定されている画像の一覧取得。
 */
export interface ImageRouteDeps {
  getHeroImages: GetHeroImages;
}

/**
 * 画像一覧のサブルーターを組み立てる。
 *
 * 読み取り専用の 1 画面だけ。画像の差し替えは記事の編集画面が持つので、ここには操作を置かない。
 * @param deps - 必要なユースケース束（{@link ImageRouteDeps}）。
 * @returns マウント用のサブルーター。
 */
export function imageRoutes(deps: ImageRouteDeps): Hono {
  const router = new Hono();

  router.get("/images", async (c) => {
    const entries = await deps.getHeroImages.execute();
    return c.html(
      renderPage(
        { title: "画像", nav: "images", crumbs: <b>画像</b> },
        <ImagesListPage entries={entries} />,
      ),
    );
  });

  return router;
}
