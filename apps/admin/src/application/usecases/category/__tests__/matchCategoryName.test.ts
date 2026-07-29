import { Category, PublishStatus, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { matchCategoryName } from "../matchCategoryName.ts";

/** 登録済みカテゴリを 1 件組み立てる。 */
function category(id: string, slug: string, en: string, ja: string): Category {
  return new Category({
    id,
    slug: new Slug(slug),
    name: { en, ja },
    colorToken: `--cat-${slug}`,
    status: PublishStatus.Published,
  });
}

/** 既定 seed と同じ並び（先頭が「速報」＝取り違えると全部ここに寄る）。 */
const CATEGORIES = [
  category("cat-breaking", "breaking", "Breaking", "速報"),
  category("cat-econ", "economy", "Economy", "経済"),
  category("cat-tech", "technology", "Technology", "テクノロジー"),
  category("cat-climate", "climate", "Climate & Environment", "気候・環境"),
];

describe("matchCategoryName", () => {
  it("正常系: EN の表示名で一致する", () => {
    expect(matchCategoryName(CATEGORIES, "Technology")?.id).toBe("cat-tech");
  });

  it("正常系: JA の表示名で一致する", () => {
    expect(matchCategoryName(CATEGORIES, "経済")?.id).toBe("cat-econ");
  });

  it("正常系: slug でも一致する", () => {
    expect(matchCategoryName(CATEGORIES, "breaking")?.id).toBe("cat-breaking");
  });

  it("正常系: 大文字小文字・前後の空白の表記ゆれを吸収する", () => {
    expect(matchCategoryName(CATEGORIES, "  ECONOMY  ")?.id).toBe("cat-econ");
  });

  it("正常系: 区切り記号・空白の表記ゆれを吸収する", () => {
    expect(matchCategoryName(CATEGORIES, "climate and environment")).toBeNull();
    expect(matchCategoryName(CATEGORIES, "Climate&Environment")?.id).toBe("cat-climate");
    expect(matchCategoryName(CATEGORIES, "気候環境")?.id).toBe("cat-climate");
  });

  it("異常系: 一致しない名前は null を返す（先頭カテゴリに寄せない）", () => {
    expect(matchCategoryName(CATEGORIES, "Entertainment")).toBeNull();
  });

  it("異常系: null・undefined・空文字は null を返す", () => {
    expect(matchCategoryName(CATEGORIES, null)).toBeNull();
    expect(matchCategoryName(CATEGORIES, undefined)).toBeNull();
    expect(matchCategoryName(CATEGORIES, "   ")).toBeNull();
  });

  it("異常系: カテゴリが 1 件も無ければ null を返す", () => {
    expect(matchCategoryName([], "Economy")).toBeNull();
  });
});
