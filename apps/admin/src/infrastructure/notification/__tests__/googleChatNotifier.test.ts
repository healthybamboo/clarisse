import { afterEach, describe, expect, it, vi } from "vitest";
import { GoogleChatNotifier } from "../googleChatNotifier.ts";

const WEBHOOK_URL = "https://chat.googleapis.com/v1/spaces/AAA/messages?key=secret-key";

/**
 * `fetch` を差し替えて呼び出しを記録する。
 * @param handler - 応答を作る関数。
 * @returns 記録された `[url, init]` の配列。
 */
function stubFetch(handler: () => Response | Promise<Response>): [string, RequestInit][] {
  const calls: [string, RequestInit][] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push([url, init]);
    return handler();
  });
  return calls;
}

describe("GoogleChatNotifier", () => {
  const notifier = new GoogleChatNotifier();

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("正常系: Google Chat が受け取れる {text} の JSON を POST する", async () => {
    const calls = stubFetch(() => new Response("", { status: 200 }));
    await notifier.send(WEBHOOK_URL, "生成が終わりました");

    expect(calls).toHaveLength(1);
    const [url, init] = calls[0];
    expect(url).toBe(WEBHOOK_URL);
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ text: "生成が終わりました" });
  });

  it("正常系: 長すぎる本文は切り詰めて送る（上限超過で丸ごと落とさない）", async () => {
    const calls = stubFetch(() => new Response("", { status: 200 }));
    await notifier.send(WEBHOOK_URL, "あ".repeat(5000));

    const { text } = JSON.parse(String(calls[0][1].body));
    expect(text.length).toBeLessThan(5000);
    expect(text.endsWith("…")).toBe(true);
  });

  it("異常系: エラー応答（非 2xx）は理由つきの例外にする", async () => {
    stubFetch(() => new Response("not found", { status: 404 }));
    await expect(notifier.send(WEBHOOK_URL, "本文")).rejects.toThrow("404");
  });

  it("異常系: 例外に宛先 URL（キー）を混ぜない", async () => {
    stubFetch(() => new Response("", { status: 500 }));
    await expect(notifier.send(WEBHOOK_URL, "本文")).rejects.toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("secret-key") }),
    );
  });

  it("異常系: ネットワーク側の失敗はそのまま例外として伝える", async () => {
    stubFetch(() => {
      throw new Error("fetch failed");
    });
    await expect(notifier.send(WEBHOOK_URL, "本文")).rejects.toThrow("fetch failed");
  });
});
