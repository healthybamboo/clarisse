// いま話題になっているニュースの主題を Web 検索で拾うためのポート。消費側 admin の application 層に
// 契約を置き、infrastructure（Web 検索対応の AI アダプタ）が実装する（依存性逆転）。
// 「今のトレンド」はライブ Web 検索が要るので、実装は web_search を持つプロバイダに限る。
import type { AiEffort } from "../usecases/aiSettings/aiEffort.ts";

/**
 * 発見したトレンドの候補 1 件（ID なし・下書き生成の主題に使う）。
 * @property headline - 主題の見出し（短い 1 行。生成の topic に渡す）。
 * @property summary - 要点（なぜ今話題か・背景。生成の context に渡す）。
 */
export interface TrendCandidate {
  headline: string;
  summary: string;
}

/**
 * トレンド発見の条件。
 * @property model - 使用するモデル ID（設定画面で選んだもの）。
 * @property effort - 思考の深さ（{@link AiEffort}）。`null` なら実装は effort を渡さない
 *   （モデルが非対応なので送るとエラーになる）。
 * @property count - 拾う候補数の目安。
 * @property focus - 探す分野を絞る手掛かり（カテゴリの表示名など。例 `Technology`）。`null` なら
 *   分野を限定せず「いま話題のニュース」全般から拾う。
 */
export interface TrendDiscoveryRequest {
  model: string;
  effort: AiEffort | null;
  count: number;
  focus: string | null;
}

/**
 * いま話題のニュース主題を Web 検索で拾う契約。実装は infrastructure（web_search 対応の AI）に置く。
 */
export interface TrendDiscoverer {
  /**
   * いま話題の主題候補を拾う。
   * @param request - 発見の条件（{@link TrendDiscoveryRequest}）。
   * @returns トレンド候補（{@link TrendCandidate}）の配列。新しい/話題性の高い順。
   * @throws {Error} Web 検索や整形に失敗した場合。
   */
  discover(request: TrendDiscoveryRequest): Promise<TrendCandidate[]>;
}
