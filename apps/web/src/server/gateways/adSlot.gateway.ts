// gateway = 永続化への入口。ここだけが @clarisse/db を import し、ドメイン型で返す。
import { AdSlotMapper, createReaderDb, readAdSlots } from "@clarisse/db";
import type { AdSlot, AdSlotKey } from "@clarisse/domain";
import type { D1Database } from "@cloudflare/workers-types";

/** 行 → ドメインの変換器。web は DI コンテナを持たないのでここで 1 つ持つ。 */
const mapper = new AdSlotMapper();

/**
 * 広告枠の設定を D1 から読み、枠キーで引ける形にする。
 *
 * 設定が無い枠は Map に載らない。**その場合の既定は AdSense**（呼び出し側が決める）——
 * 「まだ設定していない」と「停止した」を取り違えないよう、無い状態をそのまま返す。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @returns 枠キー → {@link AdSlot} の Map。読めなければ空の Map。
 */
export async function fetchAdSlots(d1: D1Database): Promise<Map<AdSlotKey, AdSlot>> {
  try {
    const rows = await readAdSlots(createReaderDb(d1));
    return new Map(rows.map((row) => [row.id as AdSlotKey, mapper.map(row)]));
  } catch {
    // 広告が読めないことでページごと落とさない（本文の方が大事）。
    return new Map();
  }
}
