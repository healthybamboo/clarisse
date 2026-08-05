// Node 専用: Basic 認証で管理画面を守る番人。人間が使う画面に付ける
// （機械が叩く内部エンドポイントは {@link SharedSecretGuard} が別に守る）。
import { timingSafeEqual } from "node:crypto";

/**
 * Basic 認証で管理画面の閲覧を検証する。
 *
 * 期待値は `"user:pass"` 形式で env から渡す（k3s Secret）。**未設定なら素通しする**——
 * {@link SharedSecretGuard} と違って fail closed にしない。ここを閉じると、秘密を入れ忘れた環境で
 * 運用者自身が管理画面に入れなくなる（＝復旧の手段ごと閉ざす）。素通しの状態は起動時に警告する。
 *
 * 比較は {@link timingSafeEqual} で定時間に行う。
 */
export class BasicAuthGuard {
  private readonly expected: Buffer | null;

  /**
   * @param credentials - 期待する `"user:pass"`。未設定なら `null`。
   */
  constructor(credentials: string | null) {
    this.expected =
      credentials === null || credentials === "" ? null : Buffer.from(credentials, "utf8");
  }

  /**
   * 認証を課している状態か（＝資格情報が設定されているか）を返す。
   * @returns 設定されていれば `true`。
   */
  isConfigured(): boolean {
    return this.expected !== null;
  }

  /**
   * `Authorization` ヘッダが期待する資格情報に一致するかを判定する。
   * @param authorizationHeader - リクエストの `Authorization` ヘッダ値。無ければ `null`／`undefined`。
   * @returns 通過してよければ `true`。**未設定なら常に `true`**（素通し）。
   */
  authorize(authorizationHeader: string | null | undefined): boolean {
    if (this.expected === null) return true;
    if (!authorizationHeader) return false;

    const [scheme, encoded] = authorizationHeader.split(" ");
    // scheme は大文字小文字を区別しない（RFC 7617）。`basic` を送るクライアントを弾かない。
    if (scheme?.toLowerCase() !== "basic" || !encoded) return false;

    // `Buffer.from(_, "base64")` は不正な入力でも投げず、読めたぶんだけを返す。壊れた値は
    // 長さか内容で落ちるので、ここで例外を捕まえる必要はない。
    const actual = Buffer.from(encoded, "base64");
    // 長さが違うと timingSafeEqual が投げるので、先に長さで弾く（長さ自体は秘密ではない）。
    if (actual.length !== this.expected.length) return false;
    return timingSafeEqual(actual, this.expected);
  }
}
