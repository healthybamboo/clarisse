import { describe, expect, it } from "vitest";
import { renderInlineScript, renderStatement } from "../renderStatements";
import { sqlLiteral } from "../sqlLiteral";

describe("sqlLiteral", () => {
  it("正常系: null は NULL、数値はそのまま", () => {
    expect(sqlLiteral(null)).toBe("NULL");
    expect(sqlLiteral(0)).toBe("0");
    expect(sqlLiteral(-1.5)).toBe("-1.5");
  });

  it("正常系: 文字列はシングルクォートで囲む", () => {
    expect(sqlLiteral("abc")).toBe("'abc'");
  });

  it("正常系: シングルクォートを '' にエスケープする（注入防止）", () => {
    expect(sqlLiteral("O'Brien")).toBe("'O''Brien'");
    expect(sqlLiteral("'); DROP TABLE p_topic;--")).toBe("'''); DROP TABLE p_topic;--'");
  });

  it("異常系: 非有限数は弾く", () => {
    expect(() => sqlLiteral(Number.NaN)).toThrow();
    expect(() => sqlLiteral(Number.POSITIVE_INFINITY)).toThrow();
  });
});

describe("renderStatement", () => {
  it("正常系: ? を位置パラメータで置換する", () => {
    expect(renderStatement({ sql: "INSERT INTO t (a,b) VALUES (?,?)", params: [1, "x"] })).toBe(
      "INSERT INTO t (a,b) VALUES (1,'x')",
    );
  });

  it("正常系: i18n JSON 文字列を安全に埋め込む", () => {
    const out = renderStatement({ sql: "VALUES (?)", params: ['{"en":"Yen","ja":"円"}'] });
    expect(out).toBe(`VALUES ('{"en":"Yen","ja":"円"}')`);
  });

  it("異常系: ? と params の数が不一致なら弾く", () => {
    expect(() => renderStatement({ sql: "VALUES (?,?)", params: [1] })).toThrow();
    expect(() => renderStatement({ sql: "VALUES (?)", params: [1, 2] })).toThrow();
  });
});

describe("renderInlineScript", () => {
  it("正常系: 複数文をセミコロン区切りのスクリプトへ描画する", () => {
    const script = renderInlineScript([
      { sql: "DELETE FROM t WHERE id=?", params: ["a"] },
      { sql: "INSERT INTO t (id) VALUES (?)", params: ["b"] },
    ]);
    expect(script).toBe("DELETE FROM t WHERE id='a';\nINSERT INTO t (id) VALUES ('b');");
  });
});
