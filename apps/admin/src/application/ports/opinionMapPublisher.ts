import type { OpinionMap, Outlet } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";

// 意見マップを配信キャッシュ（D1）へ反映する書き込み専用ポート。admin が唯一の消費者。
// 実装は infrastructure/d1（D1OpinionMapPublisher）。DI トークンは TOKENS.OPINION_MAP_PUBLISHER。

/**
 * 意見マップを D1（配信）へ publish する契約。
 *
 * 立場は {@link Outlet} を ID で参照するため、投影で媒体行を書けるよう参照される媒体を渡す。
 */
export interface OpinionMapPublisher {
  /**
   * 意見マップ 1 件を D1 へ反映する（冪等: 子は全置換）。
   * @param opinionMap - 反映する {@link OpinionMap}。
   * @param outlets - 立場が参照する媒体（`outletId → Outlet`）。投影で `p_media_outlet` を書くのに使う。
   * @param issueTitle - 紐づく issue の見出し（{@link I18nText}）。`v_contested_point` のラベルに焼き込む。
   * @throws {Error} 立場の参照する媒体が `outlets` に無い場合（閉包違反）。
   */
  publish(
    opinionMap: OpinionMap,
    outlets: ReadonlyMap<string, Outlet>,
    issueTitle: I18nText,
  ): Promise<void>;

  /**
   * 意見マップ 1 件を D1 から取り下げる。
   * @param opinionMapId - 取り下げる意見マップの ID。
   */
  unpublish(opinionMapId: string): Promise<void>;
}
