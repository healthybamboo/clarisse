import { describe, expect, it } from "vitest";
import { pCategory, pTopic } from "../../schema/d1";
import { buildUpsert } from "../buildUpsert";
import { renderStatement } from "../renderStatements";

describe("buildUpsert", () => {
  it("正常系: camelCase キーを snake_case 列に写し INSERT OR REPLACE を作る", () => {
    const stmt = buildUpsert(pCategory, {
      id: "c1",
      slug: "economy",
      name: '{"en":"Economy","ja":"経済"}',
      colorToken: "cat-economy",
    });
    expect(stmt.sql).toBe(
      "INSERT OR REPLACE INTO p_category (id, slug, name, color_token) VALUES (?, ?, ?, ?)",
    );
    expect(stmt.params).toEqual(["c1", "economy", '{"en":"Economy","ja":"経済"}', "cat-economy"]);
  });

  it("正常系: undefined の列は省略する（null は残す）", () => {
    const stmt = buildUpsert(pTopic, {
      id: "t1",
      slug: "yen-160",
      categoryId: "c1",
      title: "{}",
      lead: "{}",
      publishedAt: null,
    });
    expect(stmt.sql).toContain("published_at");
    expect(stmt.params).toContain(null);
  });

  it("正常系: render 済み SQL が実行可能な形になる", () => {
    const stmt = buildUpsert(pCategory, {
      id: "c1",
      slug: "world",
      name: "{}",
      colorToken: "x",
    });
    expect(renderStatement(stmt)).toBe(
      "INSERT OR REPLACE INTO p_category (id, slug, name, color_token) VALUES ('c1', 'world', '{}', 'x')",
    );
  });
});
