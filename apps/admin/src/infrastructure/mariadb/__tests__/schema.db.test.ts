// 実 MariaDB に対する結合テスト。DB が無い環境ではスキップ（RUN_DB_TESTS=1 で有効化）。
// CI では docker の MariaDB を立ててからフラグ付きで実行する。
import { PublishStatus } from "@clarisse/domain";
import { eq, sql } from "drizzle-orm";
import type { Pool } from "mysql2/promise";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "../../config/loadConfig.ts";
import { createMariaDb, type MariaDb, migrateMariaDb } from "../db.ts";
import { createPool } from "../pool.ts";
import { categories, regions } from "../schema/index.ts";

const RUN_DB = process.env.RUN_DB_TESTS === "1";

const TABLES = [
  "regions",
  "categories",
  "outlets",
  "issues",
  // 因果グラフは共有の events + causal_links に一本化済み（旧 causal_maps/nodes/edges は撤去）。
  "events",
  "causal_links",
  "opinion_maps",
  "stances",
  "articles",
] as const;

describe.skipIf(!RUN_DB)("MariaDB 編集元スキーマ (db)", () => {
  let pool: Pool;
  let db: MariaDb;

  beforeAll(async () => {
    pool = createPool(loadConfig().mariadb);
    db = createMariaDb(pool);
    await migrateMariaDb(db);
  });

  afterAll(async () => {
    await pool?.end();
  });

  it("正常系: migration 適用後に全テーブルが存在する", async () => {
    const [rows] = await db.execute(sql`SHOW TABLES`);
    const names = (rows as unknown as Array<Record<string, string>>).map(
      (r) => Object.values(r)[0],
    );
    for (const t of TABLES) {
      expect(names).toContain(t);
    }
  });

  it("正常系: 下書き状態＋i18n JSON を挿入→取得→削除できる", async () => {
    await db.delete(regions).where(eq(regions.id, "r-test"));
    await db.delete(categories).where(eq(categories.id, "c-test"));

    // i18n は text(JSON 文字列)。object↔string の変換は admin の Mapper（#18）が担う。
    await db
      .insert(regions)
      .values({ id: "r-test", code: "TST", name: '{"en":"Test","ja":"テスト"}' });
    await db.insert(categories).values({
      id: "c-test",
      slug: "test-slug",
      name: '{"en":"Economy","ja":"経済"}',
      colorToken: "cat-economy",
      publishStatus: PublishStatus.Draft,
    });

    const [region] = await db.select().from(regions).where(eq(regions.id, "r-test"));
    expect(region?.name).toBe('{"en":"Test","ja":"テスト"}');
    const [category] = await db.select().from(categories).where(eq(categories.id, "c-test"));
    expect(JSON.parse(category?.name ?? "{}")).toEqual({ en: "Economy", ja: "経済" });
    expect(category?.publishStatus).toBe("DRAFT");

    await db.delete(regions).where(eq(regions.id, "r-test"));
    await db.delete(categories).where(eq(categories.id, "c-test"));
  });
});
