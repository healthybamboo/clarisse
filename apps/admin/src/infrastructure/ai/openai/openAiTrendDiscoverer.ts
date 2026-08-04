// Node 専用: OpenAI の Responses API（web_search ツール）で「いまのトレンド」を拾うアダプタ。
// application の {@link TrendDiscoverer} を実装し、OpenAI 固有の呼び出し方をここに閉じる。
// Responses は web_search と structured outputs を同時に使えるので、調査＋整形を 1 回で行う。
import OpenAI from "openai";
import type {
  TrendDiscoverer,
  TrendDiscovery,
  TrendDiscoveryRequest,
} from "../../../application/ports/trendDiscoverer.ts";
import { logAiCallError } from "../aiErrorLog.ts";
import type { OpenAiJsonSchemaMapper } from "../mapper/openAiJsonSchema.mapper.ts";
import { AiTrendListSchema, buildTrendListJsonSchema } from "../trend.schema.ts";
import { buildTrendDiscoverPrompt, TREND_DISCOVER_SYSTEM_PROMPT } from "../trendPrompt.ts";

/** structured outputs のスキーマ名（OpenAI 側のラベル。内容には影響しない）。 */
const SCHEMA_NAME = "trend_list";

/**
 * OpenAI を使った {@link TrendDiscoverer} の実装（web_search 対応）。
 *
 * `tools: [{ type: "web_search" }]` でライブ検索を有効化し、`text.format` に JSON Schema を渡して
 * 候補リストを直接得る。strict モードは要求が厳しいので共通スキーマを {@link OpenAiJsonSchemaMapper}
 * で正規化してから渡す。受け取った JSON はさらに zod で検証する。
 *
 * DI コンテナからは registry 経由で組み立てるため `@injectable` は付けず、鍵とマッパーを直接受ける。
 */
export class OpenAiTrendDiscoverer implements TrendDiscoverer {
  private readonly client: OpenAI;

  /**
   * @param apiKey - OpenAI API キー。
   * @param schemaMapper - 共通スキーマを strict モード向けに正規化するマッパー。
   */
  constructor(
    apiKey: string,
    private readonly schemaMapper: OpenAiJsonSchemaMapper,
  ) {
    this.client = new OpenAI({ apiKey });
  }

  /**
   * いま話題の主題候補を拾う（web_search＋構造化を 1 回で）。
   *
   * 検索と整形が 1 回の呼び出しに閉じるため、**何件の実在ソースを拾ったかは観測できない**
   * （構造化出力には検索結果の注釈が乗らない）。よって `sourceCount` は `null`（不明）を返す。
   * @param request - 発見の条件（{@link TrendDiscoveryRequest}）。
   * @returns 候補と検索の実績（{@link TrendDiscovery}）。`sourceCount` は常に `null`。
   * @throws {Error} モデルが拒否した・出力が切れた・JSON がスキーマに適合しない場合。
   */
  async discover(request: TrendDiscoveryRequest): Promise<TrendDiscovery> {
    const response = await this.client.responses
      .create({
        model: request.model,
        tools: [{ type: "web_search" }],
        input: [
          { role: "system", content: TREND_DISCOVER_SYSTEM_PROMPT },
          { role: "user", content: buildTrendDiscoverPrompt(request) },
        ],
        text: {
          format: {
            type: "json_schema",
            name: SCHEMA_NAME,
            schema: this.schemaMapper.map(buildTrendListJsonSchema(request.categories)),
            strict: true,
          },
        },
      })
      .catch((error: unknown) => {
        logAiCallError("trend-discover:openai", error);
        throw error;
      });

    this.assertNotRefused(response);
    if (response.status === "incomplete") {
      throw new Error("AI の出力が途中で切れました。件数を減らしてください。");
    }
    const text = response.output_text;
    if (!text) {
      throw new Error("AI の応答にテキストが含まれていません。");
    }
    return { candidates: AiTrendListSchema.parse(JSON.parse(text)).trends, sourceCount: null };
  }

  /**
   * 安全上の拒否が含まれていれば、その理由を添えて中断する。
   * @param response - Responses API の応答。
   * @throws {Error} 拒否されていた場合。
   */
  private assertNotRefused(response: OpenAI.Responses.Response): void {
    for (const output of response.output) {
      if (output.type !== "message") continue;
      for (const item of output.content) {
        if (item.type === "refusal") {
          throw new Error(`AI がトレンド取得を拒否しました: ${item.refusal}`);
        }
      }
    }
  }
}
