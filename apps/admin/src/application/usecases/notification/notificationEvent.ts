// 通知を出すきっかけ（イベント種別）と、それを 1 カラムへ畳む/戻す純粋関数。
// admin の運用設定であってドメイン（reader へ配信される概念）ではないので @clarisse/domain には置かない。

/**
 * 通知を送るきっかけとなるイベント。
 *
 * - `AiGenerationCompleted` … AI 生成（イシューの下書き生成 / 意見マップ生成）が終わったとき
 *
 * 値は永続化（`notification_settings.events`）に載る安定した文字列。**イベントを増やすときは
 * ここに値を足すだけでよい**（保存形式も画面のチェックボックスも、この列挙から導出する）。
 */
export enum NotificationEvent {
  AiGenerationCompleted = "AI_GENERATION_COMPLETED",
}

/** 購読イベントを 1 カラムへ畳むときの区切り文字。イベント値に現れない文字を選ぶ。 */
const EVENT_SEPARATOR = ",";

/**
 * 購読イベントの集合を 1 カラム用の文字列へ畳む。
 *
 * 出力は {@link NotificationEvent} の宣言順で、重複と未知の値は落とす（保存形式を正規化して、
 * 同じ購読集合が常に同じ文字列になるようにする）。
 * @param events - 購読するイベント。順不同・重複可。
 * @returns カンマ区切りの文字列。1 件も無ければ空文字。
 */
export function packEvents(events: readonly NotificationEvent[]): string {
  return Object.values(NotificationEvent)
    .filter((known) => events.includes(known))
    .join(EVENT_SEPARATOR);
}

/**
 * 1 カラムの文字列を購読イベントの集合へ戻す。
 *
 * 未知の値（廃止したイベント・手で書き換えられた行）は黙って落とす。
 * @param packed - {@link packEvents} が畳んだ文字列。空文字でもよい。
 * @returns 購読イベント（宣言順）。1 件も無ければ空配列。
 */
export function parseEvents(packed: string): NotificationEvent[] {
  const tokens = new Set(packed.split(EVENT_SEPARATOR).map((token) => token.trim()));
  return Object.values(NotificationEvent).filter((known) => tokens.has(known));
}
