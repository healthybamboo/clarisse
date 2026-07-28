import { MediaType, Outlet, PublishStatus, RegionCode, Slug } from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OutletEditorPage } from "../OutletEditorPage.tsx";
import { OutletsListPage } from "../OutletsListPage.tsx";

function sample(): Outlet {
  return new Outlet({
    id: "o1",
    slug: new Slug("kurashi-shinpo"),
    name: { en: "Kurashi Shimpo", ja: "くらし新報" },
    type: MediaType.Newspaper,
    regionCode: RegionCode.International,
    status: PublishStatus.Published,
  });
}

describe("OutletsListPage", () => {
  it("正常系: 各媒体に編集導線と追加ボタンを出す", () => {
    const html = renderToStaticMarkup(<OutletsListPage outlets={[sample()]} />);
    expect(html).toContain("/outlets/new");
    expect(html).toContain("/outlets/o1/edit");
    expect(html).toContain("kurashi-shinpo");
    expect(html).toContain("くらし新報");
    expect(html).toContain("新聞");
  });

  it("正常系: 空なら案内文を出す", () => {
    const html = renderToStaticMarkup(<OutletsListPage outlets={[]} />);
    expect(html).toContain("まだ媒体がありません");
  });
});

describe("OutletEditorPage", () => {
  it("正常系: 作成モードは各項目の入力欄と種別の選択肢を出す", () => {
    const html = renderToStaticMarkup(
      <OutletEditorPage
        mode="create"
        action="/outlets"
        values={{
          id: "new-id",
          slug: "",
          nameEn: "",
          nameJa: "",
          type: MediaType.Newspaper,
          regionCode: RegionCode.International,
          status: PublishStatus.Draft,
        }}
      />,
    );
    expect(html).toContain('action="/outlets"');
    expect(html).toContain('name="slug"');
    expect(html).toContain('name="nameEn"');
    expect(html).toContain('name="nameJa"');
    expect(html).toContain('name="type"');
    expect(html).toContain('name="status"');
    expect(html).toContain("通信社");
  });

  it("正常系: 編集モードは値をプリフィルし更新先へ POST する", () => {
    const html = renderToStaticMarkup(
      <OutletEditorPage
        mode="edit"
        action="/outlets/o1"
        values={{
          id: "o1",
          slug: "kurashi-shinpo",
          nameEn: "Kurashi Shimpo",
          nameJa: "くらし新報",
          type: MediaType.Newspaper,
          regionCode: RegionCode.International,
          status: PublishStatus.Published,
        }}
      />,
    );
    expect(html).toContain('action="/outlets/o1"');
    expect(html).toContain('value="kurashi-shinpo"');
    expect(html).toContain('value="o1"');
  });
});
