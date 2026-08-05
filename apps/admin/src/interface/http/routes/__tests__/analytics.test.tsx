import { describe, expect, it } from "vitest";
import { analyticsRoutes } from "../analytics.tsx";

describe("analyticsRoutes", () => {
  it("正常系: 設定済みなら Cloudflare のダッシュボードへ送る", async () => {
    // 数字は Cloudflare が持っているので、admin 側に同じ画面を作り直さない。
    const router = analyticsRoutes({
      analytics: { accountId: "acc-1", siteTag: "tag-1", apiToken: "t" },
      readerBaseUrl: "https://clarisse.news",
    });

    const response = await router.request("/analytics");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://dash.cloudflare.com/acc-1/web-analytics",
    );
  });

  it("異常系: 未設定なら理由を出す（押しても何も起きない導線にしない）", async () => {
    const router = analyticsRoutes({ analytics: null, readerBaseUrl: null });

    const response = await router.request("/analytics");
    const html = await response.text();

    expect(response.status).toBe(503);
    expect(html).toContain("CF_WEB_ANALYTICS_SITE_TAG");
  });
});
