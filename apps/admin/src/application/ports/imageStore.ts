// 画像の保管ポート。admin が入稿画像を公開ストレージ（Cloudflare R2）へ置き、公開 URL を返す。
// application は「保存できるか」「置いて公開 URL を得る」だけを知り、S3 署名等の詳細は infrastructure に閉じる。

/**
 * 保管する画像 1 枚。
 * @property key - 保存先のオブジェクトキー（バケット内の相対パス）。
 * @property bytes - 画像のバイト列。
 * @property contentType - MIME タイプ（`image/jpeg` など）。
 */
export interface ImageUpload {
  key: string;
  bytes: Uint8Array;
  contentType: string;
}

/**
 * 画像を公開ストレージへ保管する契約。
 */
export interface ImageStore {
  /**
   * 画像を保管できるか（R2 の資格情報が揃っているか）を返す。
   * @returns 保管できるなら `true`。
   */
  canStore(): boolean;

  /**
   * 画像を保管し、公開 URL を返す。
   * @param upload - 保管する画像（{@link ImageUpload}）。
   * @returns 公開 URL（reader が `<img src>` で読める絶対 URL）。
   * @throws {Error} 保管に失敗した場合、または資格情報が未設定の場合。
   */
  put(upload: ImageUpload): Promise<string>;
}
