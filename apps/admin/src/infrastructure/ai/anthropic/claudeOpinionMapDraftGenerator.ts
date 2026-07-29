// Node 専用: Claude API のディープリサーチ（web 検索）で意見マップの下書きを書かせるアダプタ。
// application の {@link OpinionMapDraftGenerator} を実装し、Anthropic 固有の呼び出し方をここに閉じる。
// 生成は 2 段: Phase A で {@link WebResearcher} が各媒体の報じ方を web 検索で調べ（経路はサブスク/API
// キーで差し替わる）、Phase B でその結果を structured outputs の意見マップへ落とす（リサーチと構造化を
// 分けることで、検索の揺れを構造化に持ち込まない）。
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
import type { ResearchedSource, WebResearcher } from "../research/webResearcher.ts";
import { buildSystem, createAnthropicClient, isSubscriptionToken } from "./anthropicClient.ts";

/** 構造化段（Phase B）の出力上限。意見マップ 1 つぶんの JSON には十分な幅。 */
const STRUCTURE_MAX_TOKENS = 16000;

/** web 検索の最大使用回数（1 リクエスト内）。媒体ごとに数回引ける余地を持たせる。 */
const MAX_WEB_SEARCHES = 8;

/**
 * Claude API のディープリサーチを使った {@link OpinionMapDraftGenerator} の実装。
 *
 * Phase A（リサーチ）は {@link WebResearcher} に委譲し、候補媒体が問いをどう報じているかを調べて実在
 * ソースを集める。Phase B（構造化）でそのブリーフと許可ソースだけを渡し、structured outputs で意見
 * マップの形を強制する。受け取った JSON はさらに zod で検証してから写す（外部境界なので型を信頼しない）。
 *
 * DI コンテナからは registry 経由で組み立てるため `@injectable` は付けず、鍵・マッパー・researcher を
 * 直接受ける。
 */
export class ClaudeOpinionMapDraftGenerator implements OpinionMapDraftGenerator {
  private readonly client: Anthropic;
  /** サブスクの OAuth トークンで叩くか（true なら system に Claude Code identity を足す）。 */
  private readonly usesOAuth: boolean;

  /**
   * @param apiKey - Anthropic API キー または サブスクの OAuth トークン。
   * @param mapper - 検証済み出力を意見マップの下書きへ写すマッパー。
   * @param researcher - Phase A の web リサーチを担う {@link WebResearcher}（経路は資格情報で決まる）。
   */
  constructor(
    apiKey: string,
    private readonly mapper: GeneratedOpinionMapDraftMapper,
    private readonly researcher: WebResearcher,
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
      output_config: {
        format: { type: "json_schema", schema: OPINION_MAP_JSON_SCHEMA },
        // effort も `output_config` の中。非対応モデル（Haiku 等）では渡さない。
        ...(request.effort ? { effort: request.effort } : {}),
      },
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
   * Phase A: {@link WebResearcher} に委譲して各媒体の報じ方を調べ、ブリーフと実在ソースを得る。
   * @param request - 生成条件（{@link OpinionMapDraftRequest}）。
   * @returns 平文ブリーフ（`brief`）と、URL で重複排除した実在ソース（`sources`）。
   * @throws {Error} リサーチが拒否された・経路が利用不能な場合。
   */
  private research(
    request: OpinionMapDraftRequest,
  ): Promise<{ brief: string; sources: ResearchedSource[] }> {
    return this.researcher.research({
      model: request.model,
      effort: request.effort,
      systemPrompt: OPINION_RESEARCH_SYSTEM_PROMPT,
      userPrompt: buildOpinionResearchPrompt(request),
      maxSearches: MAX_WEB_SEARCHES,
    });
  }
}
