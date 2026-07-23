import { expect, test } from "@playwright/test";

// PR #61: reader の言語解決（Accept-Language + cookie）・言語選択の保持・451 文言の整理・法務ページ。
// 実 URL を操作してユーザー視点で通す（動画に残る）。公開データは無くても言語/フッター/法務は確認できる。

const WEB = "http://localhost:4321";

test.describe("日本語ブラウザ（Accept-Language: ja）", () => {
  test.use({ locale: "ja-JP" });

  test("PR #61: 日本からのアクセスは既定で日本語になる", async ({ page }) => {
    await page.goto(`${WEB}/`);
    // ?lang を付けなくても Accept-Language: ja で日本語に解決される。
    // 公開データの有無に依存しない、常に出る UI 文言（ダーク切替）で言語を確認する。
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page.getByRole("button", { name: /ダーク/ })).toBeVisible();
  });
});

test.describe("英語ブラウザ（Accept-Language: en）", () => {
  test.use({ locale: "en-US" });

  test("PR #61: 言語を切り替えると現在ページのまま切替わり、遷移後も保持される", async ({
    page,
  }) => {
    // 既定は英語。
    await page.goto(`${WEB}/list?q=test`);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // 右上のスイッチャーは「/ 固定」ではなく現在ページ（/list?q=test）を指す。
    const switcher = page.getByRole("link", { name: "日本語" });
    await expect(switcher).toHaveAttribute("href", /\/list\?q=test.*lang=ja/);
    await switcher.click();

    // 切り替え後は日本語、かつ同じ /list に留まる。
    await expect(page).toHaveURL(/\/list/);
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");

    // cookie に記憶されるので、?lang を付けずに別ページへ遷移しても日本語のまま。
    await page.goto(`${WEB}/`);
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page.getByRole("button", { name: /ダーク/ })).toBeVisible();
  });
});

test("PR #61: フッターに 451/少女 の文言が無く、法務リンクが出る", async ({ page }) => {
  await page.goto(`${WEB}/?lang=ja`);
  const footer = page.locator("footer");
  await expect(footer).not.toContainText("Fahrenheit");
  await expect(footer).not.toContainText("少女");
  await expect(footer.getByRole("link", { name: "利用規約" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "プライバシーポリシー" })).toBeVisible();
});

test("PR #61: 利用規約・プライバシーポリシーが日英で開ける", async ({ page }) => {
  await page.goto(`${WEB}/terms?lang=ja`);
  await expect(page.getByRole("heading", { level: 1, name: "利用規約" })).toBeVisible();

  await page.goto(`${WEB}/privacy?lang=en`);
  await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
  // cookie（言語・テーマ）の説明が含まれる。
  await expect(page.locator("main")).toContainText("clarisse-lang");
});
