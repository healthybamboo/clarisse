import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";

/** JSON Schema の最小限の形（走査に必要な部分だけ）。 */
type JsonSchemaNode = Record<string, unknown>;

/**
 * 共通の JSON Schema → OpenAI strict モードが受け付ける JSON Schema（T = JsonSchemaNode）。
 *
 * OpenAI の `strict: true` は他社より要求が厳しく、**すべてのオブジェクトに
 * `additionalProperties: false`** と **全プロパティを `required` に列挙**することを要求する
 * （満たさないとリクエストごとエラー）。共通スキーマを手で二重管理せずに済むよう、送信直前に
 * ここで正規化する。純粋関数なので、共通スキーマを増やしても崩れないことをテストで固定できる。
 */
@injectable()
export class OpenAiJsonSchemaMapper implements Mapper<JsonSchemaNode, JsonSchemaNode> {
  /**
   * スキーマを OpenAI strict モード向けに正規化する（入力は変更しない）。
   * @param schema - 共通の JSON Schema。
   * @returns 正規化した JSON Schema。
   */
  map(schema: JsonSchemaNode): JsonSchemaNode {
    return this.normalize(schema);
  }

  /**
   * ノードを再帰的に正規化する。
   * @param node - 走査中のスキーマノード。
   * @returns 正規化したノード。
   */
  private normalize(node: JsonSchemaNode): JsonSchemaNode {
    const next: JsonSchemaNode = { ...node };

    if (next.type === "object" && this.isRecord(next.properties)) {
      const properties: JsonSchemaNode = {};
      for (const [key, value] of Object.entries(next.properties)) {
        properties[key] = this.isRecord(value) ? this.normalize(value) : value;
      }
      next.properties = properties;
      next.additionalProperties = false;
      next.required = Object.keys(properties);
    }

    if (next.type === "array" && this.isRecord(next.items)) {
      next.items = this.normalize(next.items);
    }

    return next;
  }

  /**
   * 値が走査対象のオブジェクトかを判定する。
   * @param value - 判定する値。
   * @returns プレーンなオブジェクトなら `true`。
   */
  private isRecord(value: unknown): value is JsonSchemaNode {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
