// 通知の送信口（transport）。application は「宛先 URL に本文を届ける」ことだけを知り、
// 相手サービスのペイロード形式・タイムアウト・再試行は infrastructure の実装に閉じる。

/**
 * 通知を 1 通送る契約。
 *
 * 「送るかどうか」（有効か・そのイベントを購読しているか）は判断しない——それはユースケースの仕事で、
 * ここは渡された宛先へ届けるだけ。**失敗は例外**で返し、握り潰さない（握るかは呼び出し側が決める）。
 */
export interface Notifier {
  /**
   * 宛先の Webhook へテキストを 1 通送る。
   * @param webhookUrl - 送信先の Webhook URL（**キーを含む秘密情報**。ログに出さない）。
   * @param text - 送る本文（プレーンテキスト）。
   * @throws {Error} 送信できなかった場合（ネットワーク不通・タイムアウト・エラー応答）。
   */
  send(webhookUrl: string, text: string): Promise<void>;
}
