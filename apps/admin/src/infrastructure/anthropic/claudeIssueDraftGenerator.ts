// Node 専用: Claude API でイシューの下書き（因果マップ込み）を書かせるアダプタ。
// application の {@link IssueDraftGenerator} を実装し、モデル/鍵の詳細をここに閉じる。
import Anthropic from "@anthropic-ai/sdk";
import { inject, injectable } from "tsyringe";
import type {
  GeneratedIssueDraft,
  IssueDraftGenerator,
  IssueDraftRequest,
} from "../../application/ports/issueDraftGenerator.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AnthropicConfig } from "../config/types.ts";
import { AiIssueDraftSchema, ISSUE_DRAFT_JSON_SCHEMA } from "./issueDraft.schema.ts";
import type { GeneratedIssueDraftMapper } from "./mapper/generatedIssueDraft.mapper.ts";

/** 生成 1 回あたりの出力上限。因果マップ 1 つぶんの JSON には十分で、HTTP タイムアウトにも掛からない。 */
const MAX_TOKENS = 16000;

/**
 * 因果マップの書き方をモデルに教えるシステムプロンプト。
 *
 * Clarisse の因果マップは「原因 → 注目 → 未来」の 1 本の背骨で、ノードは主張 1 つ・確からしさ付き。
 * ここで形と作法（憶測は confidence を下げる／両論あるものは DISPUTED）を明示する。
 */
const SYSTEM_PROMPT = `You build causal maps for Clarisse, a news product that explains *why* something happened and *what follows from it*.

A causal map has one focal node (the news event itself), a set of causes above it, and a set of outlooks below it. Each node is a single claim, written so a reader who knows nothing about the topic can follow it.

Rules:
- Every node needs both English and Japanese text. The Japanese is a natural rewrite, not a literal translation.
- \`confidence\` is your honest probability that the claim is true, 0-100. Established facts sit high; contested readings and forecasts sit low. Do not put everything at 80.
- \`label\`: FACT for something established, BACKGROUND for standing conditions that made it possible, PREDICTION for what may follow, DISPUTED when credible sources disagree.
- \`weight\` (0.0-1.0) is how strongly this node bears on its parent — the main driver is near 1.0, a minor contributor near 0.2.
- Use \`children\` for a cause behind a cause, or a knock-on effect of an outlook. At most two per node, and only when it genuinely adds explanation. Otherwise pass [].
- Causes explain the focal event. Outlooks follow from it. Do not restate the focal event as a cause or an outlook.
- Prefer specific, checkable claims over vague ones. If you are not confident a detail is real, leave it out rather than inventing a number, name, or date.

Return only the structured object.`;

/**
 * Claude API を使った {@link IssueDraftGenerator} の実装。
 *
 * 出力は structured outputs（`output_config.format`）で形を強制し、受け取った JSON は
 * さらに zod で検証してから写す（外部境界なので型を信頼しない）。適応的思考を有効にして、
 * 因果の妥当性にモデルの推論時間を使わせる。
 */
@injectable()
export class ClaudeIssueDraftGenerator implements IssueDraftGenerator {
  private readonly client: Anthropic;

  constructor(
    @inject(TOKENS.ANTHROPIC_CONFIG) private readonly config: AnthropicConfig,
    @inject(TOKENS.GENERATED_ISSUE_DRAFT_MAPPER)
    private readonly mapper: GeneratedIssueDraftMapper,
  ) {
    this.client = new Anthropic({ apiKey: config.apiKey });
  }

  /**
   * 生成条件から下書きを 1 件作る。
   * @param request - 生成条件（{@link IssueDraftRequest}）。
   * @returns ID を持たない下書き（{@link GeneratedIssueDraft}）。
   * @throws {Error} API が拒否した・出力が切り詰められた・JSON がスキーマに適合しない場合。
   */
  async generate(request: IssueDraftRequest): Promise<GeneratedIssueDraft> {
    const response = await this.client.messages.create({
      model: this.config.model,
      max_tokens: MAX_TOKENS,
      system: SYSTEM_PROMPT,
      thinking: { type: "adaptive" },
      output_config: { format: { type: "json_schema", schema: ISSUE_DRAFT_JSON_SCHEMA } },
      messages: [{ role: "user", content: this.buildPrompt(request) }],
    });

    if (response.stop_reason === "refusal") {
      throw new Error("AI が生成を拒否しました。主題を見直してください。");
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error("AI の出力が長すぎて途中で切れました。原因/未来の件数を減らしてください。");
    }

    const text = response.content.find((block) => block.type === "text")?.text;
    if (!text) {
      throw new Error("AI の応答にテキストが含まれていません。");
    }
    return this.mapper.map(AiIssueDraftSchema.parse(JSON.parse(text)));
  }

  /**
   * 生成条件を 1 通のユーザーメッセージへ組み立てる。
   * @param request - 生成条件。
   * @returns モデルへ渡す本文。
   */
  private buildPrompt(request: IssueDraftRequest): string {
    const lines = [
      `Topic: ${request.topic}`,
      `Produce ${request.causeCount} top-level causes and ${request.futureCount} top-level outlooks.`,
    ];
    if (request.context) {
      lines.push(`Additional context from the editor:\n${request.context}`);
    }
    return lines.join("\n\n");
  }
}
