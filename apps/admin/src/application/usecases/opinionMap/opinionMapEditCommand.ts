// 意見マップ編集のユースケース入力（コマンド）。境界検証は interface 層（zod＋parse）が担い、
// ユースケースはこの「検証済み・型付き」コマンドだけを受け取る。

import type { I18nText } from "@clarisse/i18n";

/**
 * 編集で受け取る立場 1 件（検証済み）。
 * @property id - 既存の立場なら ID、新規追加なら `null`（採番はユースケース）。
 * @property outletId - 立場を持つ登録済み媒体（Outlet）の ID。
 * @property positionValue - 軸上の位置（-1.0〜+1.0）。
 * @property oneLine - 一言（{@link I18nText}）。
 * @property sourceUrl - 出典 URL。
 */
export interface OpinionStanceCommand {
  id: string | null;
  outletId: string;
  positionValue: number;
  oneLine: I18nText;
  sourceUrl: string;
}

/**
 * 意見マップの詳細編集コマンド（検証済み）。立場は「編集後の全件」を渡す（差し替え）。
 * @property id - 編集対象の意見マップ ID。
 * @property question - 論点の問い（{@link I18nText}）。
 * @property leftPole - 軸の左極ラベル（是正側。{@link I18nText}）。
 * @property rightPole - 軸の右極ラベル（容認側。{@link I18nText}）。
 * @property stances - 編集後の立場一覧（{@link OpinionStanceCommand}）。空でもよい。
 */
export interface OpinionMapEditCommand {
  id: string;
  question: I18nText;
  leftPole: I18nText;
  rightPole: I18nText;
  stances: OpinionStanceCommand[];
}
