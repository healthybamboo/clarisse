// Node 専用: OpenAI でイシューの下書き（因果マップ込み）を書かせるアダプタ。
// application の {@link IssueDraftGenerator} を実装し、OpenAI 固有の呼び出し方をここに閉じる。
import OpenAI from "openai";
import type {
  GeneratedIssueDraft,
  IssueDraftGenerator,
  IssueDraftRequest,
} from "../../../application/ports/issueDraftGenerator.ts";
import { AiIssueDraftSchema, ISSUE_DRAFT_JSON_SCHEMA } from "../issueDraft.schema.ts";
import { buildIssueDraftPrompt, ISSUE_DRAFT_SYSTEM_PROMPT } from "../issueDraftPrompt.ts";
import type { GeneratedIssueDraftMapper } from "../mapper/generatedIssueDraft.mapper.ts";
import type { OpenAiJsonSchemaMapper } from "../mapper/openAiJsonSchema.mapper.ts";

/** structured outputs のスキーマ名（OpenAI 側のラベル。応答の内容には影響しない）。 */
const SCHEMA_NAME = "issue_draft";

/**
 * OpenAI を使った {@link IssueDraftGenerator} の実装。
 *
 * 現行の推奨面である Responses API を使う（`text.format` に JSON Schema を渡す形。Chat Completions の
 * `response_format` とは形が違う）。strict モードは他社より要求が厳しいので、共通スキーマを
 * {@link OpenAiJsonSchemaMapper} で正規化してから渡す。受け取った JSON はさらに zod で検証する。
 *
 * DI コンテナからは registry 経由で組み立てるため `@injectable` は付けず、鍵とマッパーを直接受ける。
 */
export class OpenAiIssueDraftGenerator implements IssueDraftGenerator {
  private readonly client: OpenAI;

  /**
   * @param apiKey - OpenAI API キー。
   * @param mapper - 検証済み出力を下書きへ写すマッパー。
   * @param schemaMapper - 共通スキーマを strict モード向けに正規化するマッパー。
   */
  constructor(
    apiKey: string,
    private readonly mapper: GeneratedIssueDraftMapper,
    private readonly schemaMapper: OpenAiJsonSchemaMapper,
  ) {
    this.client = new OpenAI({ apiKey });
  }

  /**
   * 生成条件から下書きを 1 件作る。
   * @param request - 生成条件（{@link IssueDraftRequest}）。
   * @returns ID を持たない下書き（{@link GeneratedIssueDraft}）。
   * @throws {Error} モデルが拒否した・出力が途中で切れた・JSON がスキーマに適合しない場合。
   */
  async generate(request: IssueDraftRequest): Promise<GeneratedIssueDraft> {
    const response = await this.client.responses.create({
      model: request.model,
      input: [
        { role: "system", content: ISSUE_DRAFT_SYSTEM_PROMPT },
        { role: "user", content: buildIssueDraftPrompt(request) },
      ],
      text: {
        format: {
          type: "json_schema",
          name: SCHEMA_NAME,
          schema: this.schemaMapper.map(ISSUE_DRAFT_JSON_SCHEMA),
          strict: true,
        },
      },
    });

    this.assertNotRefused(response);
    if (response.status === "incomplete") {
      throw new Error("AI の出力が途中で切れました。原因/未来の件数を減らしてください。");
    }

    const text = response.output_text;
    if (!text) {
      throw new Error("AI の応答にテキストが含まれていません。");
    }
    return this.mapper.map(AiIssueDraftSchema.parse(JSON.parse(text)));
  }

  /**
   * 安全上の拒否が含まれていれば、その理由を添えて中断する。
   *
   * Responses API では拒否がメッセージ内の `refusal` 型のコンテンツとして返るため、
   * 本文を読む前にここで弾く。
   * @param response - Responses API の応答。
   * @throws {Error} 拒否されていた場合。
   */
  private assertNotRefused(response: OpenAI.Responses.Response): void {
    for (const output of response.output) {
      if (output.type !== "message") continue;
      for (const item of output.content) {
        if (item.type === "refusal") {
          throw new Error(`AI が生成を拒否しました: ${item.refusal}`);
        }
      }
    }
  }
}
