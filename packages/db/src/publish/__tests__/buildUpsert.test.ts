import { describe, expect, it } from "vitest";
import { pCategory, pTopic, vEventBranch } from "../../schema/d1";
import { buildSetColumnWhere, buildUpsert } from "../buildUpsert";
import { renderStatement } from "../renderStatements";

describe("buildUpsert", () => {
  it("正常系: camelCase キーを snake_case 列に写し ON CONFLICT DO UPDATE を作る", () => {
    const stmt = buildUpsert(pCategory, {
      id: "c1",
      slug: "economy",
      name: '{"en":"Economy","ja":"経済"}',
      colorToken: "cat-economy",
    });
    expect(stmt.sql).toBe(
      "INSERT INTO p_category (id, slug, name, color_token) VALUES (?, ?, ?, ?) " +
        "ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, name = excluded.name, " +
        "color_token = excluded.color_token",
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

  it("正常系: 主キーだけの行は DO NOTHING にする（更新する列が無い）", () => {
    const stmt = buildUpsert(pCategory, { id: "c1" });
    expect(stmt.sql).toBe("INSERT INTO p_category (id) VALUES (?) ON CONFLICT(id) DO NOTHING");
  });

  it("正常系: render 済み SQL が実行可能な形になる", () => {
    const stmt = buildUpsert(pCategory, {
      id: "c1",
      slug: "world",
      name: "{}",
      colorToken: "x",
    });
    expect(renderStatement(stmt)).toBe(
      "INSERT INTO p_category (id, slug, name, color_token) VALUES ('c1', 'world', '{}', 'x') " +
        "ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, name = excluded.name, " +
        "color_token = excluded.color_token",
    );
  });
});

describe("buildSetColumnWhere", () => {
  it("正常系: 1 列を更新する UPDATE を列名解決して作る", () => {
    const stmt = buildSetColumnWhere(pTopic, pTopic.focalEventId, null, pTopic.id, "t1");
    expect(stmt.sql).toBe("UPDATE p_topic SET focal_event_id = ? WHERE id = ?");
    expect(stmt.params).toEqual([null, "t1"]);
  });

  it("正常系: 描画すると値がリテラルへ埋め込まれる", () => {
    const stmt = buildSetColumnWhere(pTopic, pTopic.focalEventId, null, pTopic.id, "t'1");
    expect(renderStatement(stmt)).toBe(
      "UPDATE p_topic SET focal_event_id = NULL WHERE id = 't''1'",
    );
  });
});

describe("buildUpsert（複合主キー）", () => {
  it("正常系: 複合主キーのテーブルでも競合対象を解決できる", () => {
    const statement = buildUpsert(vEventBranch, {
      focalEventId: "focal",
      eventId: "cause",
      direction: "CAUSE",
      depth: 1,
      parentEventId: "focal",
      weight: 0.8,
      sortOrder: 0,
    });
    expect(statement.sql).toContain("ON CONFLICT(focal_event_id, event_id, direction)");
    expect(statement.params).toEqual(["focal", "cause", "CAUSE", 1, "focal", 0.8, 0]);
  });
});
