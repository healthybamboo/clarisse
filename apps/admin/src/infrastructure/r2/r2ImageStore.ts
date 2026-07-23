import { AwsClient } from "aws4fetch";
import { injectable } from "tsyringe";
import type { ImageStore, ImageUpload } from "../../application/ports/imageStore.ts";
import type { R2Config } from "../config/types.ts";

/**
 * 画像保管の Cloudflare R2 実装（{@link ImageStore}）。
 *
 * admin は Node なので Worker バインディングではなく **S3 互換 API（SigV4）** で PUT する（`aws4fetch`
 * で署名）。R2 の region は `auto`。保存後は公開バケット/カスタムドメインの URL を返す（reader は
 * その URL を `<img src>` で読むだけで、R2 バインディングは要らない）。設定が無ければ入稿を拒否する。
 */
@injectable()
export class R2ImageStore implements ImageStore {
  private readonly client: AwsClient | null;
  private readonly endpoint: string | null;

  /**
   * R2 設定から S3 クライアントを組み立てる。`config` が `null`（未設定）なら put を拒否する。
   * @param config - R2 接続設定（{@link R2Config}）。未設定なら `null`。
   */
  constructor(private readonly config: R2Config | null) {
    if (config) {
      this.client = new AwsClient({
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        service: "s3",
        region: "auto",
      });
      this.endpoint = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
    } else {
      this.client = null;
      this.endpoint = null;
    }
  }

  /**
   * 画像を保管できるか（R2 設定が揃っているか）を返す。
   * @returns 保管できるなら `true`。
   */
  canStore(): boolean {
    return this.client !== null;
  }

  /**
   * 画像を R2 へ PUT し、公開 URL を返す。
   * @param upload - 保管する画像（{@link ImageUpload}）。
   * @returns 公開 URL（`publicBaseUrl` + `/` + キー）。
   * @throws {Error} R2 未設定、または PUT が失敗した場合。
   */
  async put(upload: ImageUpload): Promise<string> {
    if (!this.client || !this.endpoint || !this.config) {
      throw new Error("R2 が設定されていないため、画像を保管できません。");
    }
    const key = upload.key.replace(/^\/+/, "");
    const response = await this.client.fetch(`${this.endpoint}/${key}`, {
      method: "PUT",
      body: upload.bytes as BodyInit,
      headers: { "Content-Type": upload.contentType },
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`R2 upload failed (HTTP ${response.status}): ${detail.slice(0, 200)}`);
    }
    return `${this.config.publicBaseUrl}/${key}`;
  }
}
