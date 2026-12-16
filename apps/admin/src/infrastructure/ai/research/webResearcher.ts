// web リサーチ（実在記事の収集）の契約。イシュー生成・意見マップ生成の Phase A は「web 検索で
// 実在ソースを集め、出典つきブリーフを書く」という同型の処理なので、ここに 1 つの契約として括り出し、
// 生成器はこの契約にだけ依存する（infra-local な運用契約なので実装と同居させる）。
import type { AiEffort } from "../../../application/usecases/aiSettings/aiEffort.ts";

/**
 * web 検索で取得した実在ソース（引用候補）。
 * @property url - 記事の URL。
 * @property title - 記事の見出し。
 */
export interface ResearchedSource {
  url: string;
  title: string;
}

/**
 * web リサーチの依頼。生成器が「何を・どのモデルで・どれだけ考えて・何回まで検索して調べるか」を渡す。
 * @property model - 使用するモデル ID。
 * @property effort - 思考の深さ（{@link AiEffort}）。`null` なら実装は effort を渡さない
 *   （モデルが非対応なので送るとエラーになる）。
 * @property systemPrompt - リサーチ役に与えるシステムプロンプト。
 * @property userPrompt - 調べてほしい主題を書いたユーザーメッセージ。
 * @property maxSearches - 1 リクエスト内で許す web 検索の最大回数。
 */
export interface WebResearchRequest {
  model: string;
  effort: AiEffort | null;
  systemPrompt: string;
  userPrompt: string;
  maxSearches: number;
}

/**
 * web リサーチの結果。
 * @property brief - 出典つきの平文ブリーフィング（次段の構造化がこれを使う）。**必ず非空**
 *   （空になる経路は実装が例外を投げる。空のまま次段へ渡すと「材料が無い」ことに気づけないため）。
 * @property sources - URL で重複排除した実在ソース（{@link ResearchedSource}）。**検索が結果を
 *   返さなければ空**になりうる。0 件をどう扱うか（続行するか落とすか）は消費側の判断。
 */
export interface WebResearchResult {
  brief: string;
  sources: ResearchedSource[];
}

/**
 * web 検索で実在記事を集め、出典つきブリーフを返す契約。
 *
 * 生成器はコンストラクタでこの契約を受け取り、Phase A の検索をここへ委譲する。
 */
export interface WebResearcher {
  /**
   * 主題を web 検索で調べ、出典つきブリーフと実在ソースを返す。
   * @param request - リサーチの依頼（{@link WebResearchRequest}）。
   * @returns ブリーフと実在ソース（{@link WebResearchResult}）。検索が空なら `sources` は空配列。
   * @throws {Error} リサーチが拒否された・経路が利用不能・応答が空だった場合。
   */
  research(request: WebResearchRequest): Promise<WebResearchResult>;
}
