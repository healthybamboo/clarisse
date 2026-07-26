// Node 専用: Claude API のディープリサーチ（web 検索）で意見マップの下書きを書かせるアダプタ。
// application の {@link OpinionMapDraftGenerator} を実装し、Anthropic 固有の呼び出し方をここに閉じる。
// 生成は 2 段: Phase A で web_search して各媒体の報じ方を調べ、Phase B でその結果を structured
// outputs の意見マップへ落とす（リサーチと構造化を分けることで、検索の揺れを構造化に持ち込まない）。
import type Anthropic from "@anthropic-ai/sdk";
import type {
  GeneratedOpinionMap,
  OpinionMapDraftGenerator,
  OpinionMapDraftRequest,
} from "../../../application/ports/opinionMapDraftGenerator.ts";
import type { GeneratedOpinionMapDraftMapper } from "../mapper/generatedOpinionMapDraft.mapper.ts";
import { AiOpinionMapSchema, OPINION_MAP_JSON_SCHEMA } from "../opinionMapDraft.schema.ts";
import {
  buildOpinionResearchPrompt,
  buildOpinionStructurePrompt,
  OPINION_RESEARCH_SYSTEM_PROMPT,
  OPINION_STRUCTURE_SYSTEM_PROMPT,
} from "../opinionMapDraftPrompt.ts";
import { buildSystem, createAnthropicClient, isSubscriptionToken } from "./anthropicClient.ts";

/** リサーチ段（Phase A）の 1 応答あたりの出力上限。思考＋検索結果の要約に足りる幅を取る。 */
const RESEARCH_MAX_TOKENS = 8000;

/** 構造化段（Phase B）の出力上限。意見マップ 1 つぶんの JSON には十分な幅。 */
const STRUCTURE_MAX_TOKENS = 16000;

/** web_search の最大使用回数（1 リクエスト内）。媒体ごとに数回引ける余地を持たせる。 */
const MAX_WEB_SEARCHES = 8;

/** `pause_turn` で分割されたリサーチを再開する最大回数（無限ループを避ける安全弁）。 */
const MAX_RESUMES = 4;

/**
 * web_search で取得した実在ソース（引用候補）。
 * @property url - 記事の URL。
 * @property title - 記事の見出し。
 */
interface RetrievedSource {
  url: string;
  title: string;
}

/**
 * Claude API のディープリサーチを使った {@link OpinionMapDraftGenerator} の実装。
 *
 * Phase A（リサーチ）で web_search を使い、候補媒体が問いをどう報じているかを調べて実在ソースを
 * 集める。Phase B（構造化）でそのブリーフと許可ソースだけを渡し、structured outputs で意見マップの
 * 形を強制する。受け取った JSON はさらに zod で検証してから写す（外部境界なので型を信頼しない）。
 *
 * DI コンテナからは registry 経由で組み立てるため `@injectable` は付けず、鍵とマッパーを直接受ける。
 */
export class ClaudeOpinionMapDraftGenerator implements OpinionMapDraftGenerator {
  private readonly client: Anthropic;
  /** サブスクの OAuth トークンで叩くか（true なら system に Claude Code identity を足す）。 */
  private readonly usesOAuth: boolean;

  /**
   * @param apiKey - Anthropic API キー。
   * @param mapper - 検証済み出力を意見マップの下書きへ写すマッパー。
   */
  constructor(
    apiKey: string,
    private readonly mapper: GeneratedOpinionMapDraftMapper,
  ) {
    this.client = createAnthropicClient(apiKey);
    this.usesOAuth = isSubscriptionToken(apiKey);
  }

  /**
   * 生成条件から意見マップの下書きを 1 件作る。
   * @param request - 生成条件（{@link OpinionMapDraftRequest}）。
   * @returns ID を持たない下書き（{@link GeneratedOpinionMap}）。
   * @throws {Error} API が拒否した・出力が切り詰められた・JSON がスキーマに適合しない場合。
   */
  async generate(request: OpinionMapDraftRequest): Promise<GeneratedOpinionMap> {
    const { brief, sources } = await this.research(request);

    const response = await this.client.messages.create({
      model: request.model,
      max_tokens: STRUCTURE_MAX_TOKENS,
      system: buildSystem(this.usesOAuth, OPINION_STRUCTURE_SYSTEM_PROMPT),
      thinking: { type: "adaptive" },
      output_config: { format: { type: "json_schema", schema: OPINION_MAP_JSON_SCHEMA } },
      messages: [{ role: "user", content: buildOpinionStructurePrompt(request, brief, sources) }],
    });

    if (response.stop_reason === "refusal") {
      throw new Error("AI が生成を拒否しました。問いや対象を見直してください。");
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error("AI の出力が長すぎて途中で切れました。媒体の件数を減らしてください。");
    }

    const text = response.content.find((block) => block.type === "text")?.text;
    if (!text) {
      throw new Error("AI の応答にテキストが含まれていません。");
    }
    return this.mapper.map(AiOpinionMapSchema.parse(JSON.parse(text)));
  }

  /**
   * Phase A: web_search で各媒体の報じ方を調べ、ブリーフと実在ソースを集める。
   *
   * `pause_turn` で分割された場合は、直前のアシスタントターンを積んで最大 {@link MAX_RESUMES} 回まで
   * 再開し、その間のテキストとソースを積み上げる。
   * @param request - 生成条件（{@link OpinionMapDraftRequest}）。
   * @returns 平文ブリーフ（`brief`）と、URL で重複排除した実在ソース（`sources`）。
   * @throws {Error} API がリサーチを拒否した場合。
   */
  private async research(
    request: OpinionMapDraftRequest,
  ): Promise<{ brief: string; sources: RetrievedSource[] }> {
    const messages: Anthropic.MessageParam[] = [
      { role: "user", content: buildOpinionResearchPrompt(request) },
    ];
    const texts: string[] = [];
    const sources: RetrievedSource[] = [];

    for (let attempt = 0; attempt <= MAX_RESUMES; attempt += 1) {
      const response = await this.client.messages.create({
        model: request.model,
        max_tokens: RESEARCH_MAX_TOKENS,
        system: buildSystem(this.usesOAuth, OPINION_RESEARCH_SYSTEM_PROMPT),
        thinking: { type: "adaptive" },
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: MAX_WEB_SEARCHES }],
        messages,
      });

      if (response.stop_reason === "refusal") {
        throw new Error("AI がリサーチを拒否しました。問いや対象を見直してください。");
      }

      const collected = this.collect(response);
      texts.push(...collected.texts);
      sources.push(...collected.sources);

      if (response.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: response.content });
        continue;
      }
      break;
    }

    return { brief: texts.join("\n").trim(), sources: this.dedupe(sources) };
  }

  /**
   * 1 応答からテキストと web_search 結果を取り出す。
   * @param response - `messages.create` の応答（{@link Anthropic.Message}）。
   * @returns テキストブロックの本文配列と、検索結果のソース配列。
   */
  private collect(response: Anthropic.Message): {
    texts: string[];
    sources: RetrievedSource[];
  } {
    const texts: string[] = [];
    const sources: RetrievedSource[] = [];
    for (const block of response.content) {
      if (block.type === "text") {
        texts.push(block.text);
      } else if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
        for (const result of block.content) {
          if (result.type === "web_search_result") {
            sources.push({ url: result.url, title: result.title });
          }
        }
      }
    }
    return { texts, sources };
  }

  /**
   * ソースを URL で重複排除する（先勝ち・順序保持）。
   * @param sources - 収集したソース（重複を含みうる）。
   * @returns URL が一意なソースの配列。
   */
  private dedupe(sources: RetrievedSource[]): RetrievedSource[] {
    const seen = new Set<string>();
    const unique: RetrievedSource[] = [];
    for (const source of sources) {
      if (seen.has(source.url)) continue;
      seen.add(source.url);
      unique.push(source);
    }
    return unique;
  }
}
