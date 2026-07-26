// Node 専用: Claude API でイシューの下書き（因果マップ込み）を書かせるアダプタ。
// application の {@link IssueDraftGenerator} を実装し、Anthropic 固有の呼び出し方をここに閉じる。
//
// 2 段構え（ディープリサーチ）で動く:
//   Phase A（調査）: web 検索ツールで実在記事を集め、出典つきの調査文をテキストで得る。
//   Phase B（構造化）: 調査文と「実際に取得した URL の許可リスト」を渡し、structured outputs で
//                       因果マップ JSON を作らせる。各ノードの出典 URL は許可リストからのみ引かせる。
// こうして「どの記事がどう述べているか」を実在ソースに結びつけ、URL の捏造を防ぐ。
import type Anthropic from "@anthropic-ai/sdk";
import type {
  GeneratedIssueDraft,
  IssueDraftGenerator,
  IssueDraftRequest,
} from "../../../application/ports/issueDraftGenerator.ts";
import { logAiCallError } from "../aiErrorLog.ts";
import { AiIssueDraftSchema } from "../issueDraft.schema.ts";
import {
  buildResearchPrompt,
  buildSourcedStructurePrompt,
  ISSUE_DRAFT_SYSTEM_PROMPT,
  ISSUE_RESEARCH_SYSTEM_PROMPT,
  SOURCED_DRAFT_JSON_INSTRUCTION,
} from "../issueDraftPrompt.ts";
import type { GeneratedIssueDraftMapper } from "../mapper/generatedIssueDraft.mapper.ts";
import { buildSystem, createAnthropicClient, isSubscriptionToken } from "./anthropicClient.ts";

/** 構造化フェーズの出力上限。因果マップ 1 つぶんの JSON に十分で、HTTP タイムアウトにも掛からない。 */
const STRUCTURE_MAX_TOKENS = 16000;
/** 調査フェーズの出力上限（テキストの調査文なので控えめ）。 */
const RESEARCH_MAX_TOKENS = 8000;
/** web 検索の実行回数上限（1 回の生成あたり）。 */
const WEB_SEARCH_MAX_USES = 8;
/** サーバ側ツールループが `pause_turn` で止まったときの再開上限（無限ループ防止）。 */
const MAX_PAUSE_RESUMES = 4;

/** 調査フェーズで実際に取得できた記事（構造化フェーズの許可リストに使う）。 */
interface RetrievedSource {
  url: string;
  title: string;
}

/**
 * Claude API を使った {@link IssueDraftGenerator} の実装（ディープリサーチ対応）。
 *
 * web 検索は `web_search_20260209`（現行 Claude モデル向け）。適応的思考を有効にして、
 * 因果の妥当性にモデルの推論時間を使わせる。受け取った JSON はさらに zod で検証してから写す。
 *
 * DI コンテナからは registry 経由で組み立てるため `@injectable` は付けず、鍵とマッパーを直接受ける。
 */
export class ClaudeIssueDraftGenerator implements IssueDraftGenerator {
  private readonly client: Anthropic;
  private readonly usesOAuth: boolean;

  /**
   * @param apiKey - Anthropic API キー。
   * @param mapper - 検証済み出力を下書きへ写すマッパー。
   */
  constructor(
    apiKey: string,
    private readonly mapper: GeneratedIssueDraftMapper,
  ) {
    this.client = createAnthropicClient(apiKey);
    this.usesOAuth = isSubscriptionToken(apiKey);
  }

  /**
   * 生成条件から下書きを 1 件作る（調査 → 構造化の 2 段）。
   * @param request - 生成条件（{@link IssueDraftRequest}）。
   * @returns ID を持たない下書き（{@link GeneratedIssueDraft}）。
   * @throws {Error} API が拒否した・出力が切り詰められた・JSON がスキーマに適合しない場合。
   */
  async generate(request: IssueDraftRequest): Promise<GeneratedIssueDraft> {
    try {
      const research = await this.research(request);
      return await this.structure(request, research.brief, research.sources);
    } catch (error) {
      logAiCallError("issue-generate:anthropic", error);
      throw error;
    }
  }

  /**
   * Phase A: web 検索で実在記事を集め、出典つきの調査文と取得 URL の一覧を得る。
   * @param request - 生成条件。
   * @returns 調査文（{@link RetrievedSource} 一覧つき）。
   * @throws {Error} API が生成を拒否した場合。
   */
  private async research(
    request: IssueDraftRequest,
  ): Promise<{ brief: string; sources: RetrievedSource[] }> {
    const messages: Anthropic.MessageParam[] = [
      { role: "user", content: buildResearchPrompt(request) },
    ];
    const texts: string[] = [];
    const sources: RetrievedSource[] = [];

    for (let resume = 0; resume <= MAX_PAUSE_RESUMES; resume += 1) {
      const response = await this.client.messages.create({
        model: request.model,
        max_tokens: RESEARCH_MAX_TOKENS,
        system: buildSystem(this.usesOAuth, ISSUE_RESEARCH_SYSTEM_PROMPT),
        thinking: { type: "adaptive" },
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: WEB_SEARCH_MAX_USES }],
        messages,
      });

      if (response.stop_reason === "refusal") {
        throw new Error("AI が調査を拒否しました。主題を見直してください。");
      }
      this.collect(response, texts, sources);

      if (response.stop_reason !== "pause_turn") break;
      // サーバ側ツールループが途中で止まった。同じ会話を送り直すと自動で再開する。
      messages.push({ role: "assistant", content: response.content });
    }

    return { brief: texts.join("\n").trim(), sources: this.dedupe(sources) };
  }

  /**
   * Phase B: 調査文と許可 URL から因果マップ JSON を作らせて写す。
   *
   * 出典つきスキーマは巨大で `output_config` の制約デコードがグラミナ上限を超える（"compiled grammar
   * is too large"）ため、サーバ側の構造化出力は使わない。代わりに {@link SOURCED_DRAFT_JSON_INSTRUCTION}
   * で形を prompt に明示し、返ってきた JSON を {@link AiIssueDraftSchema} で検証して形を担保する。
   * @param request - 生成条件。
   * @param brief - 調査フェーズの文章。
   * @param sources - 許可する取得済み URL。
   * @returns ID を持たない下書き。
   * @throws {Error} API が拒否した・出力が切れた・JSON がスキーマに適合しない場合。
   */
  private async structure(
    request: IssueDraftRequest,
    brief: string,
    sources: readonly RetrievedSource[],
  ): Promise<GeneratedIssueDraft> {
    const response = await this.client.messages.create({
      model: request.model,
      max_tokens: STRUCTURE_MAX_TOKENS,
      system: buildSystem(this.usesOAuth, ISSUE_DRAFT_SYSTEM_PROMPT),
      thinking: { type: "adaptive" },
      messages: [
        {
          role: "user",
          content: `${buildSourcedStructurePrompt(request, brief, sources)}\n\n${SOURCED_DRAFT_JSON_INSTRUCTION}`,
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      throw new Error("AI が生成を拒否しました。主題を見直してください。");
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error("AI の出力が長すぎて途中で切れました。原因/未来の件数を減らしてください。");
    }

    const texts: string[] = [];
    for (const block of response.content) {
      if (block.type === "text") texts.push(block.text);
    }
    const text = texts.join("\n").trim();
    if (!text) {
      throw new Error("AI の応答にテキストが含まれていません。");
    }
    return this.mapper.map(AiIssueDraftSchema.parse(this.extractJson(text)));
  }

  /**
   * モデル応答のテキストから JSON オブジェクトを取り出す。
   *
   * 制約デコードを使わないため、前置きや ```json フェンスが混じりうる。最初の `{` から最後の `}` までを
   * 1 つのオブジェクトとみなして切り出す（本文の JSON は 1 つだけという前提）。
   * @param text - モデルが返したテキスト（複数ブロックを結合済み）。
   * @returns パース済みの JSON 値。
   * @throws {Error} JSON オブジェクトが見つからない・壊れている場合。
   */
  private extractJson(text: string): unknown {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end === -1 || end < start) {
      throw new Error("AI の応答に JSON が含まれていません。");
    }
    return JSON.parse(text.slice(start, end + 1));
  }

  /**
   * 1 応答からテキストと web 検索結果（実在 URL）を取り出して蓄積する。
   * @param response - Claude の応答。
   * @param texts - テキストの蓄積先。
   * @param sources - 取得ソースの蓄積先。
   */
  private collect(response: Anthropic.Message, texts: string[], sources: RetrievedSource[]): void {
    for (const block of response.content) {
      if (block.type === "text" && block.text.trim().length > 0) {
        texts.push(block.text);
      } else if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
        for (const result of block.content) {
          if (result.type === "web_search_result") {
            sources.push({ url: result.url, title: result.title });
          }
        }
      }
    }
  }

  /**
   * 取得ソースを URL で重複排除する（同じ記事を複数回引いても 1 件にする）。
   * @param sources - 取得ソース。
   * @returns URL がユニークなソース列（初出順）。
   */
  private dedupe(sources: readonly RetrievedSource[]): RetrievedSource[] {
    const seen = new Set<string>();
    const out: RetrievedSource[] = [];
    for (const s of sources) {
      if (!seen.has(s.url)) {
        seen.add(s.url);
        out.push(s);
      }
    }
    return out;
  }
}
