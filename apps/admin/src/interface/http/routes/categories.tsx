import { type Category, PublishStatus } from "@clarisse/domain";
import { Hono } from "hono";
import type { CreateCategory } from "../../../application/usecases/category/createCategory.ts";
import type { GetCategories } from "../../../application/usecases/category/getCategories.ts";
import type { GetCategory } from "../../../application/usecases/category/getCategory.ts";
import type { UpdateCategory } from "../../../application/usecases/category/updateCategory.ts";
import { formatError } from "../errorMessage.ts";
import { NewCategoryInputSchema } from "../schemas/categoryInput.schema.ts";
import { CategoriesListPage } from "../views/CategoriesListPage.tsx";
import { CategoryEditorPage, type CategoryFormValues } from "../views/CategoryEditorPage.tsx";
import { CATEGORY_COLOR_TOKEN_OPTIONS } from "../views/domainLabels.ts";
import { renderPage } from "../views/render.tsx";

/**
 * Category オーサリングのルート束が要求するユースケース。
 * @property getCategories 一覧取得。
 * @property getCategory 単体取得（編集プリフィル）。
 * @property createCategory 作成。
 * @property updateCategory 更新。
 */
export interface CategoryRouteDeps {
  getCategories: GetCategories;
  getCategory: GetCategory;
  createCategory: CreateCategory;
  updateCategory: UpdateCategory;
}

/** 一覧画面の外枠（パンくず・現在地）。 */
const LIST_PAGE = { title: "カテゴリ", nav: "categories", crumbs: <b>カテゴリ</b> } as const;

/** カラートークン未選択時の既定値（テーマの先頭トークン）。 */
const DEFAULT_COLOR_TOKEN = CATEGORY_COLOR_TOKEN_OPTIONS[0].value;

/**
 * 編集/追加画面の外枠を組み立てる。
 * @param label - パンくず末尾に出す文言。
 * @returns 外枠情報。
 */
function editorPage(label: string) {
  return {
    title: `カテゴリを${label}`,
    nav: "categories",
    crumbs: (
      <>
        <a href="/categories">カテゴリ</a> › <b>{label}</b>
      </>
    ),
  } as const;
}

/**
 * ドメイン {@link Category} をフォームの平坦な初期値へ写す。
 * @param category - プリフィルする {@link Category}。
 * @returns フォーム初期値（{@link CategoryFormValues}）。
 */
function toFormValues(category: Category): CategoryFormValues {
  return {
    id: category.id,
    slug: category.slug.value,
    nameEn: category.name.en,
    nameJa: category.name.ja,
    colorToken: category.colorToken,
    status: category.status,
  };
}

/**
 * POST された生ボディをフォーム初期値へ写す（検証失敗の差し戻しで入力を保つため）。
 * @param body - `parseBody` の結果。
 * @returns フォーム初期値（{@link CategoryFormValues}）。
 */
function bodyToFormValues(body: Record<string, unknown>): CategoryFormValues {
  return {
    id: String(body.id ?? ""),
    slug: String(body.slug ?? ""),
    nameEn: String(body.nameEn ?? ""),
    nameJa: String(body.nameJa ?? ""),
    colorToken: String(body.colorToken ?? DEFAULT_COLOR_TOKEN),
    status: String(body.status ?? PublishStatus.Draft),
  };
}

/**
 * Category（記事カテゴリ）のオーサリング UI ルータを組み立てる（薄く: parse → ユースケース 1 つ → React 描画）。
 * @param deps - 注入されるユースケース（{@link CategoryRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function categoriesRoutes(deps: CategoryRouteDeps): Hono {
  const router = new Hono();

  router.get("/categories", async (c) => {
    const categories = await deps.getCategories.execute();
    return c.html(
      renderPage(
        LIST_PAGE,
        <CategoriesListPage categories={categories} flash={c.req.query("flash")} />,
      ),
    );
  });

  router.get("/categories/new", (c) =>
    c.html(
      renderPage(
        editorPage("追加"),
        <CategoryEditorPage
          mode="create"
          action="/categories"
          values={{
            id: crypto.randomUUID(),
            slug: "",
            nameEn: "",
            nameJa: "",
            colorToken: DEFAULT_COLOR_TOKEN,
            status: PublishStatus.Draft,
          }}
        />,
      ),
    ),
  );

  router.get("/categories/:id/edit", async (c) => {
    const category = await deps.getCategory.execute(c.req.param("id"));
    if (!category) {
      return c.html(
        renderPage(
          LIST_PAGE,
          <CategoriesListPage
            categories={[]}
            flash={`カテゴリが見つかりません: ${c.req.param("id")}`}
          />,
        ),
        404,
      );
    }
    return c.html(
      renderPage(
        editorPage("編集"),
        <CategoryEditorPage
          mode="edit"
          action={`/categories/${category.id}`}
          values={toFormValues(category)}
        />,
      ),
    );
  });

  router.post("/categories", async (c) => {
    const body = await c.req.parseBody();
    try {
      const command = NewCategoryInputSchema.parse(body);
      const category = await deps.createCategory.execute(command);
      return c.redirect(`/categories?flash=作成しました: ${category.slug.value}`);
    } catch (error) {
      return c.html(
        renderPage(
          editorPage("追加"),
          <CategoryEditorPage
            mode="create"
            action="/categories"
            values={bodyToFormValues(body)}
            error={formatError(error)}
          />,
        ),
        400,
      );
    }
  });

  router.post("/categories/:id", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    try {
      const command = NewCategoryInputSchema.parse(body);
      const category = await deps.updateCategory.execute(command);
      return c.redirect(`/categories?flash=更新しました: ${category.slug.value}`);
    } catch (error) {
      return c.html(
        renderPage(
          editorPage("編集"),
          <CategoryEditorPage
            mode="edit"
            action={`/categories/${id}`}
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
