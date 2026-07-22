// Node 専用: Google Gemini でイシューの下書き（因果マップ込み）を書かせるアダプタ。
// application の {@link IssueDraftGenerator} を実装し、Gemini 固有の呼び出し方をここに閉じる。
import { GoogleGenAI } from "@google/genai";
import type {
  GeneratedIssueDraft,
  IssueDraftGenerator,
  IssueDraftRequest,
} from "../../../application/ports/issueDraftGenerator.ts";
import { AiIssueDraftSchema, ISSUE_DRAFT_JSON_SCHEMA } from "../issueDraft.schema.ts";
import { buildIssueDraftPrompt, ISSUE_DRAFT_SYSTEM_PROMPT } from "../issueDraftPrompt.ts";
import type { GeneratedIssueDraftMapper } from "../mapper/generatedIssueDraft.mapper.ts";

/**
 * Gemini を使った {@link IssueDraftGenerator} の実装。
 *
 * 現行の推奨面である Interactions API を使う（旧 `generateContent` とは別系統で、フィールド名も
 * snake_case）。**`store: false` を明示する** — Interactions は既定でリクエストをサーバ側に保持する
 * ので、編集中の記事を預けっぱなしにしない。受け取った JSON は zod で検証してから写す。
 *
 * DI コンテナからは registry 経由で組み立てるため `@injectable` は付けず、鍵とマッパーを直接受ける。
 */
export class GeminiIssueDraftGenerator implements IssueDraftGenerator {
  private readonly client: GoogleGenAI;

  /**
   * @param apiKey - Gemini API キー。
   * @param mapper - 検証済み出力を下書きへ写すマッパー。
   */
  constructor(
    apiKey: string,
    private readonly mapper: GeneratedIssueDraftMapper,
  ) {
    this.client = new GoogleGenAI({ apiKey });
  }

  /**
   * 生成条件から下書きを 1 件作る。
   * @param request - 生成条件（{@link IssueDraftRequest}）。
   * @returns ID を持たない下書き（{@link GeneratedIssueDraft}）。
   * @throws {Error} 生成が完了しなかった・応答が空・JSON がスキーマに適合しない場合。
   */
  async generate(request: IssueDraftRequest): Promise<GeneratedIssueDraft> {
    const interaction = await this.call(request);

    if (interaction.status !== "completed") {
      throw new Error(`AI が生成を完了できませんでした（status: ${interaction.status}）。`);
    }

    const text = interaction.output_text;
    if (!text) {
      throw new Error("AI の応答にテキストが含まれていません（安全フィルタの可能性）。");
    }
    return this.mapper.map(AiIssueDraftSchema.parse(JSON.parse(text)));
  }

  /**
   * Interactions API を呼ぶ。失敗時はどのモデルで落ちたかを添えて投げ直す。
   *
   * SDK のエラーは「API error occurred」程度しか語らないことがあり、そのまま画面に出しても
   * 原因が分からないため、モデル名を足して切り分けできるようにする。
   * @param request - 生成条件。
   * @returns Interactions API の応答。
   * @throws {Error} 呼び出しが失敗した場合。
   */
  private async call(request: IssueDraftRequest) {
    try {
      return await this.client.interactions.create({
        model: request.model,
        system_instruction: ISSUE_DRAFT_SYSTEM_PROMPT,
        input: buildIssueDraftPrompt(request),
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: ISSUE_DRAFT_JSON_SCHEMA,
        },
        // 既定ではリクエストがサーバ側に保持されるため、明示的に無効化する。
        store: false,
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Gemini の呼び出しに失敗しました（model: ${request.model}）: ${detail}`);
    }
  }
}
