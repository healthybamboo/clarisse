// 通知（Webhook）設定の保管ポート。宛先 URL は infrastructure 側で暗号化して DB に置く。
// application は「登録されているか」「使える宛先が取り出せるか」だけを知り、暗号の詳細は知らない。
import type { NotificationEvent } from "../usecases/notification/notificationEvent.ts";

/**
 * 登録済み設定の要約（**宛先 URL の平文は含まない**）。設定画面の表示に使う。
 * @property hint - 末尾数文字だけのマスク表示用の断片。
 * @property enabled - 通知が有効なら `true`。
 * @property events - 通知するイベント。1 件も選ばれていなければ空配列。
 * @property updatedAt - 最後に登録・更新した時刻（編集元 DB の `YYYY-MM-DD HH:mm:ss`・UTC）。
 * @property usable - 現在のマスタ鍵で宛先を開封できるなら `true`。鍵を入れ替えた後は `false` になる。
 */
export interface NotificationSettingsSummary {
  hint: string;
  enabled: boolean;
  events: NotificationEvent[];
  updatedAt: string;
  usable: boolean;
}

/**
 * 通知（Webhook）設定を保管する契約。
 *
 * 設定は 1 つだけ（宛先 Webhook 1 本）。宛先の登録と購読（有効/無効・イベント選択）の更新を
 * 分けているのは、購読を変えるたびに URL を貼り直させないため。
 */
export interface NotificationSettingsRepository {
  /**
   * 画面からの宛先登録が可能か（マスタ鍵が設定されているか）を返す。
   * @returns 登録できるなら `true`。
   */
  canStore(): boolean;

  /**
   * 登録済み設定の要約を返す（宛先の平文は返さない）。
   * @returns 要約。未登録なら `null`。
   */
  load(): Promise<NotificationSettingsSummary | null>;

  /**
   * 宛先の Webhook URL（平文）を取り出す。
   * @returns 平文の URL。未登録・マスタ鍵が無い・開封できない場合は `null`。
   */
  findWebhookUrl(): Promise<string | null>;

  /**
   * 宛先の Webhook URL を登録する（既存があれば置き換え）。
   *
   * 初回登録では「有効・{@link NotificationEvent} 全種を購読」を既定にする（登録したのに何も
   * 飛ばない状態を作らないため）。既に行があるなら購読設定はそのまま保つ。
   * @param webhookUrl - 保存する平文の URL。
   * @throws {Error} マスタ鍵が未設定で暗号化できない場合（平文では保存しない）。
   */
  saveWebhookUrl(webhookUrl: string): Promise<void>;

  /**
   * 購読（有効/無効・通知するイベント）を更新する。宛先が未登録なら何もしない。
   * @param enabled - 通知を有効にするなら `true`。
   * @param events - 通知するイベント。空配列なら「どのイベントでも送らない」。
   */
  saveSubscription(enabled: boolean, events: readonly NotificationEvent[]): Promise<void>;

  /**
   * 登録済みの設定を削除する（宛先ごと消す）。
   */
  delete(): Promise<void>;
}
