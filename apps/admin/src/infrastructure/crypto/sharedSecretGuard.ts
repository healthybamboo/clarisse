// Node 専用: 共有シークレット（env）で内部エンドポイントを守る番人。
// 画面（人間）ではなく、クラスタ内のティッカー（k8s CronJob）が叩く口に付ける。
import { timingSafeEqual } from "node:crypto";

/**
 * 共有シークレットで内部エンドポイントの呼び出しを検証する。
 *
 * 期待値は env から渡す（k3s Secret）。**未設定なら誰も通さない**——「秘密が無い＝素通し」に
 * すると、設定を忘れた環境で定期生成の口が全世界に開いてしまうため（fail closed）。
 * 比較は {@link timingSafeEqual} で長さと内容の両方を定時間に扱う。
 */
export class SharedSecretGuard {
  private readonly expected: Buffer | null;

  /**
   * @param secret - 期待する共有シークレット。未設定なら `null`。
   */
  constructor(secret: string | null) {
    this.expected = secret === null || secret === "" ? null : Buffer.from(secret, "utf8");
  }

  /**
   * 検証できる状態か（＝共有シークレットが設定されているか）を返す。
   * @returns 設定されていれば `true`。
   */
  isConfigured(): boolean {
    return this.expected !== null;
  }

  /**
   * 提示された値が共有シークレットと一致するかを判定する。
   * @param presented - リクエストヘッダで提示された値。無ければ `null`／`undefined`。
   * @returns 一致すれば `true`。未設定・未提示・不一致なら `false`。
   */
  authorize(presented: string | null | undefined): boolean {
    if (this.expected === null || presented === null || presented === undefined) return false;
    const actual = Buffer.from(presented, "utf8");
    // 長さが違うと timingSafeEqual が投げるので、先に長さで弾く（長さ自体は秘密ではない）。
    if (actual.length !== this.expected.length) return false;
    return timingSafeEqual(actual, this.expected);
  }
}
