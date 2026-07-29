// AI に意見マップ（各媒体の立場）の下書きを書かせるためのポート。消費側 admin の application 層に
// 契約を置き、infrastructure（Claude API アダプタ）が実装する（依存性逆転）。
// 生成物は「ID を持たない構造」に限る: ID の採番・bucket 導出・媒体照合はユースケースの責務にし、
// アダプタ（＝モデル出力）に UUID や内部 ID を作らせない。
import type { I18nText } from "@clarisse/i18n";
import type { AiEffort } from "../usecases/aiSettings/aiEffort.ts";

/**
 * AI が立場を割り当てる候補の媒体（登録済み Outlet の要約）。
 * @property id - 登録済み媒体の ID（照合に使う。モデルには名前だけ見せる）。
 * @property name - 媒体の表示名（モデルはこの名前で立場を返す）。
 */
export interface OpinionOutletOption {
  id: string;
  name: string;
}

/**
 * AI に渡す意見マップの生成条件。
 *
 * 論点は issue そのものなので個別の問いは渡さない（対象は `topicTitle` の issue）。軸の両極は
 * その issue での意見の割れ方に合わせて AI が決める。
 * @property model - 使用するモデル ID（意見マップ生成は web 検索の要るディープリサーチなので Anthropic）。
 * @property effort - 思考の深さ（{@link AiEffort}）。`null` なら実装は effort を渡さない
 *   （モデルが非対応なので送るとエラーになる）。
 * @property topicTitle - 対象 issue の見出し（意見をまとめる対象・リサーチの手掛かり）。
 * @property context - 補足情報。無ければ `null`。
 * @property outlets - 立場を割り当てる候補の登録済み媒体（{@link OpinionOutletOption}）。
 */
export interface OpinionMapDraftRequest {
  model: string;
  effort: AiEffort | null;
  topicTitle: string;
  context: string | null;
  outlets: readonly OpinionOutletOption[];
}

/**
 * AI が生成した 1 媒体の立場（ID なし）。
 * @property outletName - 立場を取る媒体の名前（リクエストの候補名のいずれかと一致する想定）。
 * @property positionValue - 意見軸上の位置（-1.0〜+1.0。負=是正・正=容認）。
 * @property oneLine - 一言要約（{@link I18nText}）。
 * @property sourceUrl - 立場の根拠にした実在記事の URL。
 */
export interface GeneratedStance {
  outletName: string;
  positionValue: number;
  oneLine: I18nText;
  sourceUrl: string;
}

/**
 * AI が生成した意見マップの下書き（ID なし）。
 * @property leftPole - 左極のラベル（{@link I18nText}。issue の意見の割れ方に合わせた極）。
 * @property rightPole - 右極のラベル（{@link I18nText}）。
 * @property stances - 各媒体の立場（{@link GeneratedStance}）。
 */
export interface GeneratedOpinionMap {
  leftPole: I18nText;
  rightPole: I18nText;
  stances: GeneratedStance[];
}

/**
 * 意見マップの下書きを生成する契約。実装は infrastructure（Claude API）に置く。
 */
export interface OpinionMapDraftGenerator {
  /**
   * 生成条件から意見マップの下書きを 1 件作る。
   * @param request - 生成条件（{@link OpinionMapDraftRequest}）。
   * @returns ID を持たない下書き（{@link GeneratedOpinionMap}）。
   * @throws {Error} 生成に失敗した場合（API エラー・出力がスキーマに適合しない等）。
   */
  generate(request: OpinionMapDraftRequest): Promise<GeneratedOpinionMap>;
}
