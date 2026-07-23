import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SqlStatement } from "../../publish/sqlValue";
import { D1HttpPublisher } from "../d1HttpPublisher";

const CONFIG = { accountId: "acc-1", databaseId: "db-1", apiToken: "tok-secret" };

/** `fetch` を差し替えて、渡された引数と返す応答を制御する。 */
function stubFetch(response: { ok: boolean; status: number; body: unknown }) {
  const spy = vi.fn(async () => ({
    ok: response.ok,
    status: response.status,
    json: async () => response.body,
  }));
  vi.stubGlobal("fetch", spy);
  return spy;
}

describe("D1HttpPublisher", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const statements: SqlStatement[] = [
    { sql: "INSERT INTO p_topic (id, slug) VALUES (?, ?)", params: ["t1", "slug-1"] },
    { sql: "DELETE FROM p_causal_node WHERE topic_id = ?", params: ["t1"] },
  ];

  it("正常系: 文列を 1 スクリプトに畳んで D1 の /query へ POST する", async () => {
    const spy = stubFetch({ ok: true, status: 200, body: { success: true, errors: [] } });
    await new D1HttpPublisher(CONFIG).apply(statements);

    expect(spy).toHaveBeenCalledTimes(1);
    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.cloudflare.com/client/v4/accounts/acc-1/d1/database/db-1/query");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-secret");
    // 依存順にセミコロン区切りで 1 文字列に畳み、パラメータはリテラル展開する（? は残さない）。
    const sent = JSON.parse(String(init.body)) as { sql: string };
    expect(sent.sql).toBe(
      "INSERT INTO p_topic (id, slug) VALUES ('t1', 'slug-1');\n" +
        "DELETE FROM p_causal_node WHERE topic_id = 't1';",
    );
  });

  it("正常系: 文が空なら fetch を呼ばない", async () => {
    const spy = stubFetch({ ok: true, status: 200, body: { success: true, errors: [] } });
    await new D1HttpPublisher(CONFIG).apply([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it("異常系: D1 が success:false を返したらエラー本文を添えて投げる", async () => {
    stubFetch({
      ok: true,
      status: 200,
      body: { success: false, errors: [{ code: 7500, message: "FOREIGN KEY constraint failed" }] },
    });
    await expect(new D1HttpPublisher(CONFIG).apply(statements)).rejects.toThrow(
      /\[7500\] FOREIGN KEY constraint failed/,
    );
  });

  it("異常系: HTTP エラー（401 等）はステータスを添えて投げる", async () => {
    stubFetch({
      ok: false,
      status: 401,
      body: { success: false, errors: [{ code: 10000, message: "Authentication error" }] },
    });
    await expect(new D1HttpPublisher(CONFIG).apply(statements)).rejects.toThrow(/HTTP 401/);
  });
});
