// Node 専用: OpenAI の画像生成でヘッダー画像を作るアダプタ。
// application の {@link ImageGenerator} を実装し、OpenAI 固有の呼び出し方をここに閉じる。
//
// 画像生成は記事生成とは**別のプロバイダの鍵**を使う（記事は Anthropic でも画像は OpenAI）。
// 鍵が無い環境でも運用を止めないよう、`canGenerate()` で先に問い合わせられるようにしてある。
import OpenAI from "openai";
import type {
  GeneratedImage,
  ImageGenerationRequest,
  ImageGenerator,
} from "../../../application/ports/imageGenerator.ts";
import { logAiCallError } from "../aiErrorLog.ts";

/** 使うモデル。ヘッダー画像に必要な質は出るので、いちばん安い mini を選ぶ。 */
const MODEL = "gpt-image-1-mini";
/** 生成品質。ヘッダー画像は縮小して並べるので low で足りる（質は審査対象外）。 */
const QUALITY = "low";
/** 生成サイズ。ヘッダーは横長で使うので landscape を選ぶ。 */
const SIZE = "1536x1024";
/** 生成画像の MIME タイプ（このモデルの既定は PNG）。 */
const CONTENT_TYPE = "image/png";

/**
 * OpenAI を使った {@link ImageGenerator} の実装。
 *
 * `gpt-image-1-mini` は base64 で画像を返す（URL は返さない）ので、バイト列に直して渡す。
 * DI コンテナからは鍵を直接受けて組み立てる。
 */
export class OpenAiImageGenerator implements ImageGenerator {
  private readonly client: OpenAI | null;

  /**
   * @param apiKey - OpenAI API キー。未設定なら `null`（生成できない状態として振る舞う）。
   */
  constructor(private readonly apiKey: string | null) {
    this.client = apiKey === null ? null : new OpenAI({ apiKey });
  }

  /**
   * 生成できるか（OpenAI の鍵が設定されているか）を返す。
   * @returns 鍵があるなら `true`。
   */
  canGenerate(): boolean {
    return this.client !== null;
  }

  /**
   * 指示文から画像を 1 枚生成する。
   * @param request - 生成の依頼（{@link ImageGenerationRequest}）。
   * @returns 生成された画像（{@link GeneratedImage}）。
   * @throws {Error} 鍵が未設定・API が失敗した・応答に画像が含まれない場合。
   */
  async generate(request: ImageGenerationRequest): Promise<GeneratedImage> {
    if (this.client === null) {
      throw new Error("OpenAI の API キーが未設定のため、画像を生成できません。");
    }
    const response = await this.client.images
      .generate({ model: MODEL, prompt: request.prompt, quality: QUALITY, size: SIZE, n: 1 })
      .catch((error: unknown) => {
        logAiCallError("image-generate:openai", error);
        throw error;
      });

    const encoded = response.data?.[0]?.b64_json;
    if (!encoded) {
      throw new Error("AI の応答に画像が含まれていません。");
    }
    return { bytes: Uint8Array.from(Buffer.from(encoded, "base64")), contentType: CONTENT_TYPE };
  }
}
