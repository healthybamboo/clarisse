// Node 専用: DB に置く機密値（AI プロバイダの API キー）の封緘/開封。
// マスタ鍵は env（k3s Secret）に 1 つだけ置き、値そのものは DB に暗号文で持つ。
// これが守るのは「DB 側だけが漏れたとき」——ダンプ・バックアップ・レプリカ・SQL 経由の読み取り。
// マスタ鍵ごと（＝ホストや env ごと）漏れた場合は守れない。そこは認証とホストの管理の仕事。
import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";

/** 封緘形式の版。将来アルゴリズムを変えるときに古い暗号文と区別するための接頭辞。 */
const VERSION = "v1";

/** AES-256-GCM の鍵長（バイト）。 */
export const SECRET_KEY_BYTES = 32;

/** GCM の nonce 長（バイト）。 */
const IV_BYTES = 12;

/**
 * マスタ鍵で機密値を封緘・開封する。
 *
 * 封緘結果は `v1.<iv>.<tag>.<暗号文>`（各 base64url）の 1 文字列で、そのまま 1 カラムに入る。
 * GCM なので改ざんは開封時に検出される（鍵が違う・値をいじられた場合は例外）。
 */
export class SecretBox {
  private readonly key: Buffer;

  /**
   * @param key - 32 バイトのマスタ鍵。
   * @throws {Error} 鍵長が 32 バイトでない場合。
   */
  constructor(key: Buffer) {
    if (key.length !== SECRET_KEY_BYTES) {
      throw new Error(`master key must be ${SECRET_KEY_BYTES} bytes, got ${key.length}`);
    }
    this.key = key;
  }

  /**
   * 平文を封緘する。
   * @param plaintext - 封緘する値（API キー）。
   * @returns 1 カラムに収まる封緘済み文字列。
   */
  seal(plaintext: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [
      VERSION,
      iv.toString("base64url"),
      tag.toString("base64url"),
      body.toString("base64url"),
    ].join(".");
  }

  /**
   * 封緘済み文字列を開封する。
   * @param sealed - {@link seal} が返した文字列。
   * @returns 平文。
   * @throws {Error} 形式が不正・鍵が違う・改ざんされている場合。
   */
  open(sealed: string): string {
    const [version, iv, tag, body] = sealed.split(".");
    if (version !== VERSION || !iv || !tag || !body) {
      throw new Error("sealed value is malformed");
    }
    const decipher = createDecipheriv("aes-256-gcm", this.key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(body, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  }

  /**
   * 2 つのマスタ鍵が同じかを定数時間で比べる（鍵の入れ替え検知用）。
   * @param other - 比較する鍵。
   * @returns 同じなら `true`。
   */
  hasSameKey(other: Buffer): boolean {
    return other.length === this.key.length && timingSafeEqual(other, this.key);
  }
}
