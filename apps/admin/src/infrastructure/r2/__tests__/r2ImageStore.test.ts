import { afterEach, describe, expect, it, vi } from "vitest";
import type { R2Config } from "../../config/types.ts";
import { R2ImageStore } from "../r2ImageStore.ts";

const CONFIG: R2Config = {
  accountId: "acct123",
  bucket: "clarisse-images",
  accessKeyId: "AKIAEXAMPLE",
  secretAccessKey: "secretexample",
  publicBaseUrl: "https://img.clarisse.example",
};

const IMAGE = {
  key: "hero/i1/abc.jpg",
  bytes: new Uint8Array([0xff, 0xd8, 0xff]),
  contentType: "image/jpeg",
};

describe("R2ImageStore", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("正常系: 設定が無ければ canStore は false で put は拒否する", async () => {
    const store = new R2ImageStore(null);
    expect(store.canStore()).toBe(false);
    await expect(store.put(IMAGE)).rejects.toThrow(/設定されていない/);
  });

  it("正常系: R2 の S3 エンドポイントへ署名付き PUT し、公開 URL を返す", async () => {
    const fetchSpy = vi.fn(async () => new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);

    const url = await new R2ImageStore(CONFIG).put(IMAGE);

    expect(url).toBe("https://img.clarisse.example/hero/i1/abc.jpg");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const request = (fetchSpy.mock.calls[0] as unknown[])[0] as Request;
    expect(request.method).toBe("PUT");
    expect(request.url).toBe(
      "https://acct123.r2.cloudflarestorage.com/clarisse-images/hero/i1/abc.jpg",
    );
    // aws4fetch が SigV4 の Authorization ヘッダを付ける。
    expect(request.headers.get("authorization")).toMatch(/^AWS4-HMAC-SHA256 /);
    expect(request.headers.get("content-type")).toBe("image/jpeg");
  });

  it("異常系: R2 が非 2xx を返したらステータスを添えて投げる", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("AccessDenied", { status: 403 })),
    );
    await expect(new R2ImageStore(CONFIG).put(IMAGE)).rejects.toThrow(/HTTP 403/);
  });
});
