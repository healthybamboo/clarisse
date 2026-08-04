// 画像生成のポート。記事のヘッダー画像を AI に描かせる。消費側 admin の application 層に契約を置き、
// infrastructure の AI アダプタが実装する（依存性逆転）。
//
// 生成した画像は**必ず AI 生成として扱う**（出所は呼び出し側が付ける）。モデルや API の違いは
// 実装に閉じ、application は「作れるか」「作って画像バイト列を得る」だけを知る。

/**
 * 生成された画像 1 枚。
 * @property bytes - 画像のバイト列。
 * @property contentType - MIME タイプ（`image/png` など）。保管時にそのまま使う。
 */
export interface GeneratedImage {
  bytes: Uint8Array;
  contentType: string;
}

/**
 * 画像生成の依頼。
 * @property prompt - 画像の指示文。
 */
export interface ImageGenerationRequest {
  prompt: string;
}

/**
 * 記事のヘッダー画像を生成する契約。
 */
export interface ImageGenerator {
  /**
   * 生成できるか（資格情報が揃っているか）を返す。
   *
   * **生成できない環境でも運用は止めない**ための問い合わせ口。画像生成は記事生成とは別のプロバイダ
   * （OpenAI）の鍵を使うので、記事が作れる設定でも画像だけ作れないことがある。呼び出し側はこれを見て
   * 導線を隠す・その段を飛ばす。
   * @returns 生成できるなら `true`。
   */
  canGenerate(): boolean;

  /**
   * 指示文から画像を 1 枚生成する。
   * @param request - 生成の依頼（{@link ImageGenerationRequest}）。
   * @returns 生成された画像（{@link GeneratedImage}）。
   * @throws {Error} 資格情報が未設定・API が拒否した・応答に画像が含まれない場合。
   */
  generate(request: ImageGenerationRequest): Promise<GeneratedImage>;
}
