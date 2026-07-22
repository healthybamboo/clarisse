import { Category, PublishStatus, Slug } from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CategoriesListPage } from "../CategoriesListPage.tsx";
import { CategoryEditorPage } from "../CategoryEditorPage.tsx";

function sample(): Category {
  return new Category({
    id: "c1",
    slug: new Slug("econ"),
    name: { en: "Economy", ja: "経済" },
    colorToken: "--cat-econ",
    status: PublishStatus.Published,
  });
}

describe("CategoriesListPage", () => {
  it("正常系: 各カテゴリに編集導線と追加ボタンを出す", () => {
    const html = renderToStaticMarkup(<CategoriesListPage categories={[sample()]} />);
    expect(html).toContain("/categories/new");
    expect(html).toContain("/categories/c1/edit");
    expect(html).toContain("経済");
    expect(html).toContain("econ");
    expect(html).toContain("--cat-econ");
    expect(html).toContain("公開");
  });

  it("正常系: 見出しに表示名・slug・カラートークン・状態・操作を並べる", () => {
    const html = renderToStaticMarkup(<CategoriesListPage categories={[sample()]} />);
    for (const header of ["表示名", "スラッグ", "カラートークン", "状態", "操作"]) {
      expect(html).toContain(header);
    }
  });

  it("正常系: テーマ外のカラートークンはその旨を出す", () => {
    const category = new Category({
      id: "c2",
      slug: new Slug("misc"),
      name: { en: "Misc", ja: "その他" },
      colorToken: "--unknown",
      status: PublishStatus.Draft,
    });
    const html = renderToStaticMarkup(<CategoriesListPage categories={[category]} />);
    expect(html).toContain("テーマ外のトークン");
  });

  it("正常系: 空なら案内文を出す", () => {
    const html = renderToStaticMarkup(<CategoriesListPage categories={[]} />);
    expect(html).toContain("まだカテゴリがありません");
  });
});

describe("CategoryEditorPage", () => {
  it("正常系: 作成モードは各項目の入力欄とカラートークンの選択肢を出す", () => {
    const html = renderToStaticMarkup(
      <CategoryEditorPage
        mode="create"
        action="/categories"
        values={{
          id: "new-id",
          slug: "",
          nameEn: "",
          nameJa: "",
          colorToken: "--cat-breaking",
          status: PublishStatus.Draft,
        }}
      />,
    );
    expect(html).toContain('action="/categories"');
    expect(html).toContain('name="slug"');
    expect(html).toContain('name="nameEn"');
    expect(html).toContain('name="nameJa"');
    expect(html).toContain('name="colorToken"');
    expect(html).toContain('name="status"');
    expect(html).toContain("--cat-world");
    expect(html).toContain("速報（レッド）");
  });

  it("正常系: 編集モードは値をプリフィルし更新先へ POST する", () => {
    const html = renderToStaticMarkup(
      <CategoryEditorPage
        mode="edit"
        action="/categories/c1"
        values={{
          id: "c1",
          slug: "econ",
          nameEn: "Economy",
          nameJa: "経済",
          colorToken: "--cat-econ",
          status: PublishStatus.Published,
        }}
      />,
    );
    expect(html).toContain('action="/categories/c1"');
    expect(html).toContain('value="econ"');
    expect(html).toContain('value="c1"');
    expect(html).toContain("カテゴリを編集");
  });

  it("異常系: 失敗理由があればエラー表示する", () => {
    const html = renderToStaticMarkup(
      <CategoryEditorPage
        mode="create"
        action="/categories"
        values={{
          id: "new-id",
          slug: "Bad Slug",
          nameEn: "",
          nameJa: "",
          colorToken: "--cat-econ",
          status: PublishStatus.Draft,
        }}
        error="invalid slug: Bad Slug"
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("invalid slug: Bad Slug");
  });
});
