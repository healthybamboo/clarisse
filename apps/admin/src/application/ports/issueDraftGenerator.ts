// AI にイシューの下書き（因果マップ込み）を書かせるためのポート。消費側 admin の application 層に
// 契約を置き、infrastructure（Claude API アダプタ）が実装する（依存性逆転）。
// 生成物は「ID を持たない構造」に限る: ID の採番は非決定なのでユースケースの責務にし、
// アダプタ（＝モデル出力）に UUID を作らせない。
import type { EpistemicLabel } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";
import type { AiEffort } from "../usecases/aiSettings/aiEffort.ts";

/**
 * AI に渡す生成条件。
 * @property model - 使用するモデル ID（設定画面で選んだもの。プロバイダは呼び出す実装が決まる）。
 * @property effort - 思考の深さ（{@link AiEffort}）。`null` なら実装は effort を渡さない
 *   （モデルが非対応なので送るとエラーになる）。
 * @property topic - 生成したいイシューの主題（日本語 or 英語の自由文）。
 * @property context - 補足情報（既知の事実・参照したい観点）。無ければ `null`。
 * @property causeCount - 生成したい最上位の原因ノード数の目安。
 * @property futureCount - 生成したい最上位の未来ノード数の目安。
 */
export interface IssueDraftRequest {
  model: string;
  effort: AiEffort | null;
  topic: string;
  context: string | null;
  causeCount: number;
  futureCount: number;
}

/**
 * AI がディープリサーチで見つけた出典 1 件（ID なし）。
 * @property outlet - 媒体名。
 * @property title - 記事見出し。
 * @property url - 記事 URL。
 * @property note - 要点（{@link I18nText}）。
 */
export interface GeneratedSource {
  outlet: string;
  title: string;
  url: string;
  note: I18nText;
}

/**
 * AI が生成した因果ノード 1 件（ID なし）。
 *
 * `children` は 1 段だけの入れ子（原因の原因 / 未来の未来）を表す。
 * @property title - 見出し（{@link I18nText}）。
 * @property description - 説明（{@link I18nText}）。
 * @property confidence - 確からしさ（0–100 の整数）。
 * @property label - 認識ラベル（{@link EpistemicLabel}）。
 * @property weight - 親へ向かうエッジの強さ（0.0–1.0）。
 * @property children - ぶら下がる子ノード。無ければ空配列。
 * @property sources - 出典（{@link GeneratedSource}）。web 検索を使わない実装では空配列。
 */
export interface GeneratedCausalNode {
  title: I18nText;
  description: I18nText;
  confidence: number;
  label: EpistemicLabel;
  weight: number;
  children: GeneratedCausalNode[];
  sources: GeneratedSource[];
}

/**
 * AI が生成したイシューの下書き（ID なし）。
 * @property slug - URL slug の候補（英小文字・数字・ハイフン）。
 * @property title - 見出し（{@link I18nText}）。
 * @property lead - リード文（{@link I18nText}）。
 * @property focal - 注目ノード（見出しノード）の内容。
 * @property causes - 最上位の原因ノード群。
 * @property futures - 最上位の未来ノード群。
 */
export interface GeneratedIssueDraft {
  slug: string;
  title: I18nText;
  lead: I18nText;
  focal: {
    description: I18nText;
    confidence: number;
    label: EpistemicLabel;
    sources: GeneratedSource[];
  };
  causes: GeneratedCausalNode[];
  futures: GeneratedCausalNode[];
}

/**
 * イシューの下書きを生成する契約。実装は infrastructure（Claude API）に置く。
 */
export interface IssueDraftGenerator {
  /**
   * 生成条件から下書きを 1 件作る。
   * @param request - 生成条件（{@link IssueDraftRequest}）。
   * @returns ID を持たない下書き（{@link GeneratedIssueDraft}）。
   * @throws {Error} 生成に失敗した場合（API エラー・出力がスキーマに適合しない等）。
   */
  generate(request: IssueDraftRequest): Promise<GeneratedIssueDraft>;
}
