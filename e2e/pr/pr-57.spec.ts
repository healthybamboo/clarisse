import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// PR #57: admin をコンソール UI へ刷新し、Issue エディタを生 JSON から構造化フォームへ置き換えた。
// 「下書き作成 → 因果マップにノード追加 → インスペクタで編集 → エッジ追加 → ノード削除 → メタ保存」
// を実際に操作して確認する（動画に残る）。あわせてリージョン追加とサイドバーの現在地も見る。

const ADMIN = "http://localhost:8787";
// 再実行での slug 衝突を避けるため一意化。afterAll で片付ける。
const STAMP = Date.now();
const ISSUE_SLUG = `pr57-issue-${STAMP}`;

/**
 * MariaDB から今回のテストが作った行を消す。
 * @param sql - 実行する SQL。
 */
function runSql(sql: string): void {
  try {
    execSync(
      `docker exec clarisse-mariadb mariadb -uclarisse -pclarisse clarisse_admin -e ${JSON.stringify(sql)}`,
      { stdio: "ignore" },
    );
  } catch {
    // ローカルで docker が無い等は無視（証票が主目的）。
  }
}

test.afterAll(() => {
  runSql(
    `SET @m = (SELECT id FROM causal_maps cm JOIN issues i ON i.id = cm.topic_id WHERE i.slug = '${ISSUE_SLUG}');
     DELETE FROM causal_edges WHERE causal_map_id = @m;
     DELETE FROM causal_nodes WHERE causal_map_id = @m;
     DELETE FROM causal_maps WHERE id = @m;
     DELETE FROM issues WHERE slug = '${ISSUE_SLUG}';
     DELETE FROM regions WHERE name LIKE '%PR57%';`,
  );
});

test("PR #57: コンソール UI で下書きを作り、因果マップを構造化フォームで編集できる", async ({
  page,
}) => {
  // ── ダッシュボード: サイドバーが出て、現在地がハイライトされる ──
  await page.goto(`${ADMIN}/`);
  await expect(page.getByRole("heading", { name: "ダッシュボード" })).toBeVisible();
  await expect(page.locator(".sidebar")).toContainText("CONSOLE");
  await expect(page.locator('.nav a[aria-current="page"]')).toContainText("ダッシュボード");
  // データモデルの無い画面は「準備中」の非リンクで並ぶ（動かない導線を作らない）。
  await expect(page.locator(".nav .soon", { hasText: "要確認" })).toBeVisible();

  // ── コンテンツ一覧 ──
  await page.locator(".nav a", { hasText: "コンテンツ" }).click();
  await expect(page.getByRole("heading", { name: "コンテンツ" })).toBeVisible();

  // ── 下書きを作成（メタだけ入力 → 焦点ノード 1 つを持つ下書きができる）──
  await page.getByRole("link", { name: "イシューを追加" }).click();
  await page.fill('input[name="slug"]', ISSUE_SLUG);
  await page.fill('input[name="titleEn"]', "PR57 structured editor");
  await page.fill('input[name="titleJa"]', "PR57 構造化エディタ");
  await page.fill('textarea[name="leadEn"]', "Editing without raw JSON.");
  await page.fill('textarea[name="leadJa"]', "生 JSON なしで編集する。");
  await page.click('button[type="submit"]');

  await expect(page.getByRole("status")).toContainText("下書きを作成しました");
  await expect(page.locator(".focusband")).toContainText("PR57 構造化エディタ");
  // 生 JSON の入力欄が無いこと（このPRの主眼）。
  await expect(page.locator('textarea[name="payload"]')).toHaveCount(0);

  // ── 因果マップ: 原因ノードを追加するとインスペクタが開く ──
  // （追加ボタンは初期値を hidden で持つので、入力の参照は必ずインスペクタ内に絞る）
  const inspector = page.locator(".inspector");
  await page.getByRole("button", { name: "＋ 原因を追加" }).click();
  await expect(page.getByRole("status")).toContainText("ノードを追加しました");
  await expect(inspector).toContainText("ノード詳細");
  await expect(inspector.locator('input[name="titleJa"]')).toHaveValue("新しい原因");

  // ── インスペクタで書き換えて保存 ──
  await inspector.locator('input[name="titleEn"]').fill("A wide rate gap");
  await inspector.locator('input[name="titleJa"]').fill("日米の大きな金利差");
  await inspector.locator('textarea[name="descriptionJa"]').fill("差が開くほど円は売られやすい。");
  await inspector.locator('select[name="label"]').selectOption("BACKGROUND");
  await inspector.locator('input[name="confidence"]').fill("78");
  await page.getByRole("button", { name: "ノードを保存" }).click();

  await expect(page.getByRole("status")).toContainText("ノードを保存しました");
  const card = page.locator(".ncard", { hasText: "日米の大きな金利差" });
  await expect(card).toContainText("背景");
  await expect(card).toContainText("78%");

  // ── エッジを追加（原因 → 注目）──
  await inspector.getByRole("button", { name: "エッジを追加" }).click();
  await expect(page.getByRole("status")).toContainText("エッジを追加しました");
  await expect(page.locator(".edgeitem").first()).toContainText("w 0.50");

  // ── 未来ノードを足す ──
  await page.getByRole("button", { name: "＋ 未来を追加" }).click();
  await expect(page.locator(".ncard", { hasText: "新しい未来" })).toBeVisible();

  // ── 焦点ノードは削除させない（不変条件を UI でも守る）──
  await page.locator(".focusband").click();
  await expect(page.getByRole("button", { name: "このノードを削除" })).toHaveCount(0);

  // ── 未来ノードは削除できる ──
  await page.locator(".ncard", { hasText: "新しい未来" }).click();
  await page.getByRole("button", { name: "このノードを削除" }).click();
  await expect(page.getByRole("status")).toContainText("ノードを削除しました");
  await expect(page.locator(".ncard", { hasText: "新しい未来" })).toHaveCount(0);

  // ── メタタブ: i18n フィールドを保存 ──
  await page.getByRole("link", { name: "メタ" }).click();
  await page.locator("#titleJa").fill("PR57 構造化エディタ（改）");
  await page.selectOption('select[name="status"]', "PUBLISHED");
  await page.getByRole("button", { name: "メタを保存" }).click();
  await expect(page.getByRole("status")).toContainText("メタを保存しました");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("PR57 構造化エディタ（改）");

  // ── 一覧に反映され、絞り込みが効く ──
  await page.goto(`${ADMIN}/issues?q=${ISSUE_SLUG}`);
  const row = page.locator("tr", { hasText: ISSUE_SLUG });
  await expect(row).toContainText("PR57 構造化エディタ（改）");
  await expect(row).toContainText("公開");
  await expect(row).toContainText("原因1・未来0");

  // ── リージョン（新規画面）──
  await page.locator(".nav a", { hasText: "リージョン" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("リージョン");
  await page.getByRole("link", { name: "リージョンを追加" }).click();
  await page.selectOption('select[name="code"]', "INTL");
  await page.fill('input[name="nameEn"]', "PR57 International");
  await page.fill('input[name="nameJa"]', "PR57 国際");
  await page.click('button[type="submit"]');
  await expect(page.getByRole("status")).toContainText("作成しました: INTL");
  await expect(page.locator("tr", { hasText: "PR57 国際" })).toBeVisible();
});
