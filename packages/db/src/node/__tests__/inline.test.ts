import { describe, expect, it } from "vitest";
import { renderInlineScript, renderInlineStatement, toSqliteLiteral } from "../inline";
import type { SqlStatement } from "../statements";

describe("toSqliteLiteral", () => {
  it("quotes strings and escapes single quotes", () => {
    expect(toSqliteLiteral("O'Brien")).toBe("'O''Brien'");
  });
  it("passes numbers through and maps booleans to 0/1", () => {
    expect(toSqliteLiteral(160)).toBe("160");
    expect(toSqliteLiteral(true)).toBe("1");
    expect(toSqliteLiteral(false)).toBe("0");
  });
  it("renders null/undefined as NULL", () => {
    expect(toSqliteLiteral(null)).toBe("NULL");
    expect(toSqliteLiteral(undefined)).toBe("NULL");
  });
  it("throws on unsupported types", () => {
    expect(() => toSqliteLiteral({})).toThrow();
    expect(() => toSqliteLiteral(Number.POSITIVE_INFINITY)).toThrow();
  });
});

describe("renderInlineStatement", () => {
  it("substitutes each ? with its escaped param in order", () => {
    const stmt: SqlStatement = {
      sql: "INSERT INTO t (a, b, c) VALUES (?, ?, ?)",
      params: ["x'y", 2, null],
    };
    expect(renderInlineStatement(stmt)).toBe("INSERT INTO t (a, b, c) VALUES ('x''y', 2, NULL)");
  });
  it("throws when placeholder/param counts differ", () => {
    expect(() => renderInlineStatement({ sql: "VALUES (?, ?)", params: [1] })).toThrow();
    expect(() => renderInlineStatement({ sql: "VALUES (?)", params: [1, 2] })).toThrow();
  });
});

describe("renderInlineScript", () => {
  it("wraps statements in a transaction", () => {
    const out = renderInlineScript([{ sql: "INSERT INTO t VALUES (?)", params: ["a"] }]);
    expect(out).toBe("BEGIN TRANSACTION;\nINSERT INTO t VALUES ('a');\nCOMMIT;");
  });
});
