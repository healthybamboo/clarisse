// Node 専用: Google Chat の incoming webhook へ通知を投げる {@link Notifier} 実装。
// Google Chat は `{"text": "…"}` の JSON を POST で受け取る（カード形式もあるが、運用通知には
// テキストで足りる）。宛先 URL はキーを含む秘密情報なので、エラーにも URL を混ぜない。
import type { Notifier } from "../../application/ports/notifier.ts";

/** リクエストのタイムアウト（ms）。生成処理を巻き込んで待たせないよう短めに切る。 */
const FETCH_TIMEOUT_MS = 5000;

/** 1 通に載せる本文の上限（文字）。Google Chat 側の上限より十分手前で切る。 */
const MAX_TEXT_LENGTH = 3800;

/**
 * Google Chat へテキスト通知を送る {@link Notifier}。
 *
 * タイムアウトは `AbortController` で切り、エラー応答（非 2xx）は例外にする。長すぎる本文は
 * 末尾を落として送る（上限超過で丸ごと届かないより、切り詰めてでも届いた方がよい）。
 * DI コンテナから直接解決するため引数を持たない。
 */
export class GoogleChatNotifier implements Notifier {
  /**
   * 宛先の Webhook へテキストを 1 通送る。
   * @param webhookUrl - Google Chat の incoming webhook URL（キーを含む。ログに出さない）。
   * @param text - 送る本文（{@link MAX_TEXT_LENGTH} を超えたら切り詰める）。
   * @throws {Error} タイムアウト・ネットワーク不通・非 2xx 応答の場合。
   */
  async send(webhookUrl: string, text: string): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json; charset=UTF-8" },
        body: JSON.stringify({ text: this.truncate(text) }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Google Chat が ${response.status} を返しました`);
      }
    } catch (error) {
      if (controller.signal.aborted) {
        throw new Error(`Google Chat への送信がタイムアウトしました（${FETCH_TIMEOUT_MS}ms）`);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * 本文を上限内に収める。
   * @param text - 元の本文。
   * @returns 上限以下ならそのまま、超えていれば末尾を `…` に置き換えた本文。
   */
  private truncate(text: string): string {
    return text.length <= MAX_TEXT_LENGTH ? text : `${text.slice(0, MAX_TEXT_LENGTH - 1)}…`;
  }
}
