import type { Mapper } from "@clarisse/domain";
import type { InferSelectModel } from "drizzle-orm";
import { injectable } from "tsyringe";
import type { NotificationSettingsSummary } from "../../../application/ports/notificationSettingsRepository.ts";
import { parseEvents } from "../../../application/usecases/notification/notificationEvent.ts";
import type { notificationSettings } from "../schema/index.ts";

/** `notification_settings` の SELECT 行型（スキーマから派生）。 */
export type NotificationSettingsRow = InferSelectModel<typeof notificationSettings>;

/**
 * `notification_settings` の行 → 画面表示用の要約（T = NotificationSettingsSummary）。
 *
 * **暗号文（宛先 URL）には触れない**（開封は Repository の仕事）。ここは行を表示用の形に写すだけで、
 * `usable` は呼び出し側が開封を試した結果を渡す。`events` 列は {@link parseEvents} で配列に戻し、
 * 未知のイベント値は落とす。
 */
@injectable()
export class NotificationSettingsMapper
  implements Mapper<NotificationSettingsRow, NotificationSettingsSummary>
{
  /**
   * 行を要約へ写す（`usable` は既定で `false`）。
   * @param row - `notification_settings` の 1 行。
   * @returns 表示用の要約。
   */
  map(row: NotificationSettingsRow): NotificationSettingsSummary {
    return this.mapWith(row, false);
  }

  /**
   * 開封可否を添えて行を要約へ写す。
   * @param row - `notification_settings` の 1 行。
   * @param usable - 現在のマスタ鍵で宛先を開封できたなら `true`。
   * @returns 表示用の要約。
   */
  mapWith(row: NotificationSettingsRow, usable: boolean): NotificationSettingsSummary {
    return {
      hint: row.hint,
      enabled: row.enabled,
      events: parseEvents(row.events),
      updatedAt: row.updatedAt,
      usable,
    };
  }
}
