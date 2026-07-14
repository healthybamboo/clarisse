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

describe("StanceInsertMapper (ドメイン + 親ID → 挿入行)", () => {
  it("正常系: opinionMapId を FK 列に埋め、outletId を media_outlet_id へ写す", () => {
    const insert = stanceInsertMapper.map(sample(), "om1");
    expect(insert).toEqual(row);
  });
});

describe("Stance 往復", () => {
  it("正常系: 行 → ドメイン → 挿入行 で行に戻る（articleId=有/null）", () => {
    expect(stanceInsertMapper.map(stanceMapper.map(row), "om1")).toEqual(row);
    const noArticle = { ...row, articleId: null };
    expect(stanceInsertMapper.map(stanceMapper.map(noArticle), "om1")).toEqual(noArticle);
  });
});
