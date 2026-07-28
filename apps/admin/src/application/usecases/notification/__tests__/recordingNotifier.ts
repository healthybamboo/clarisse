import type { Notifier } from "../../../ports/notifier.ts";

/**
 * 送信内容を記録するだけのテスト用 {@link Notifier}。
 *
 * 実際の HTTP は叩かない。`failure` を渡すと毎回その例外で失敗する（送信失敗の扱いを検証するため）。
 */
export class RecordingNotifier implements Notifier {
  /** 送信された `{ webhookUrl, text }` を送信順に記録する。 */
  readonly sent: { webhookUrl: string; text: string }[] = [];

  /**
   * @param failure - 送信を失敗させる場合の例外。`null` なら常に成功する。
   */
  constructor(private readonly failure: Error | null = null) {}

  /**
   * 送信内容を記録する（失敗させる設定なら例外を投げる）。
   * @param webhookUrl - 宛先。
   * @param text - 本文。
   * @throws {Error} 失敗させる設定の場合。
   */
  async send(webhookUrl: string, text: string): Promise<void> {
    if (this.failure) throw this.failure;
    this.sent.push({ webhookUrl, text });
  }
}
