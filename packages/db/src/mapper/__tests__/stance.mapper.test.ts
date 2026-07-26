import { PositionValue, Stance, StanceBucket } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PStanceRow } from "../../schema/d1";
import { StanceMapper } from "../stance.mapper";
import { StanceInsertMapper } from "../stanceInsert.mapper";

const stanceMapper = new StanceMapper();
const stanceInsertMapper = new StanceInsertMapper();

const row: PStanceRow = {
  id: "s1",
  opinionMapId: "om1",
  mediaOutletId: "o1",
  positionValue: -0.6,
  bucket: "LEFT",
  oneLine: '{"en":"Correct it","ja":"是正すべき"}',
  articleId: "a1",
  sourceUrl: "https://example.com/s",
  imageUrl: null,
};

function sample(articleId: string | null = "a1"): Stance {
  return new Stance({
    id: "s1",
    outletId: "o1",
    articleId,
    positionValue: new PositionValue(-0.6),
    bucket: StanceBucket.Left,
    oneLine: { en: "Correct it", ja: "是正すべき" },
    sourceUrl: "https://example.com/s",
  });
}

describe("StanceMapper (行 → ドメイン)", () => {
  it("正常系: media_outlet_id を outletId に、position_value を VO に復元する", () => {
    const s = stanceMapper.map(row);
    expect(s.outletId).toBe("o1");
    expect(s.articleId).toBe("a1");
    expect(s.positionValue).toBeInstanceOf(PositionValue);
    expect(s.positionValue.value).toBe(-0.6);
    expect(s.bucket).toBe(StanceBucket.Left);
    expect(s.oneLine).toEqual({ en: "Correct it", ja: "是正すべき" });
    expect(s.isValid()).toBe(true);
  });

  it("正常系: article_id が NULL のとき null を写す", () => {
    expect(stanceMapper.map({ ...row, articleId: null }).articleId).toBeNull();
  });
});

// image_url は投影専用（publish 時に og:image を取得して projector が載せる）でドメイン Stance には
// 無いため、行↔ドメインの往復では復元されない。往復の期待値からは image_url を除いて比較する。
const { imageUrl: _projectionOnly, ...insertRow } = row;

describe("StanceInsertMapper (ドメイン + 親ID → 挿入行)", () => {
  it("正常系: opinionMapId を FK 列に埋め、outletId を media_outlet_id へ写す（image_url は載せない）", () => {
    const insert = stanceInsertMapper.map(sample(), "om1");
    expect(insert).toEqual(insertRow);
  });
});

describe("Stance 往復", () => {
  it("正常系: 行 → ドメイン → 挿入行 で行に戻る（image_url は投影専用なので除く。articleId=有/null）", () => {
    expect(stanceInsertMapper.map(stanceMapper.map(row), "om1")).toEqual(insertRow);
    const noArticle = { ...insertRow, articleId: null };
    expect(stanceInsertMapper.map(stanceMapper.map({ ...row, articleId: null }), "om1")).toEqual(
      noArticle,
    );
  });
});
