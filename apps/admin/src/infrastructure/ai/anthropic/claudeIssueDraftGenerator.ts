// Node 専用: Claude API でイシューの下書き（因果マップ込み）を書かせるアダプタ。
// application の {@link IssueDraftGenerator} を実装し、Anthropic 固有の呼び出し方をここに閉じる。
import Anthropic from "@anthropic-ai/sdk";
import type {
  GeneratedIssueDraft,
  IssueDraftGenerator,
  IssueDraftRequest,
} from "../../../application/ports/issueDraftGenerator.ts";
import { AiIssueDraftSchema, ISSUE_DRAFT_JSON_SCHEMA } from "../issueDraft.schema.ts";
import { buildIssueDraftPrompt, ISSUE_DRAFT_SYSTEM_PROMPT } from "../issueDraftPrompt.ts";
import type { GeneratedIssueDraftMapper } from "../mapper/generatedIssueDraft.mapper.ts";

/** 生成 1 回あたりの出力上限。因果マップ 1 つぶんの JSON には十分で、HTTP タイムアウトにも掛からない。 */
const MAX_TOKENS = 16000;

/**
 * Claude API を使った {@link IssueDraftGenerator} の実装。
 *
 * 出力は structured outputs（`output_config.format`）で形を強制し、受け取った JSON はさらに zod で
 * 検証してから写す（外部境界なので型を信頼しない）。適応的思考を有効にして、因果の妥当性に
 * モデルの推論時間を使わせる。
 *
 * DI コンテナからは registry 経由で組み立てるため `@injectable` は付けず、鍵とマッパーを直接受ける。
 */
export class ClaudeIssueDraftGenerator implements IssueDraftGenerator {
  private readonly client: Anthropic;

  /**
   * @param apiKey - Anthropic API キー。
   * @param mapper - 検証済み出力を下書きへ写すマッパー。
   */
  constructor(
    apiKey: string,
    private readonly mapper: GeneratedIssueDraftMapper,
  ) {
    this.client = new Anthropic({ apiKey });
  }

  /**
   * 生成条件から下書きを 1 件作る。
   * @param request - 生成条件（{@link IssueDraftRequest}）。
   * @returns ID を持たない下書き（{@link GeneratedIssueDraft}）。
   * @throws {Error} API が拒否した・出力が切り詰められた・JSON がスキーマに適合しない場合。
   */
  async generate(request: IssueDraftRequest): Promise<GeneratedIssueDraft> {
    const response = await this.client.messages.create({
      model: request.model,
      max_tokens: MAX_TOKENS,
      system: ISSUE_DRAFT_SYSTEM_PROMPT,
      thinking: { type: "adaptive" },
      output_config: { format: { type: "json_schema", schema: ISSUE_DRAFT_JSON_SCHEMA } },
      messages: [{ role: "user", content: buildIssueDraftPrompt(request) }],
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
}
