import type { Event, Mapper, Source } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { InferInsertModel } from "drizzle-orm";
import type { events } from "../schema/index.ts";

/** `events` の挿入行（スキーマから派生）。 */
export type NewEventRow = InferInsertModel<typeof events>;

/**
 * ドメイン {@link Event} → 編集元(MariaDB) の挿入行（T = `events` 挿入行）。
 *
 * 監査列は DB の既定値に任せる（ここでは埋めない）。
 */
export class EventRowMapper implements Mapper<Event, NewEventRow> {
  /**
   * ドメイン {@link Event} を `events` の挿入行へ写す。
   * @param event - 変換元の {@link Event}。
   * @returns `events` の挿入行。
   */
  map(event: Event): NewEventRow {
    return {
      id: event.id,
      slug: event.slug.value,
      title: packI18n(event.title),
      description: packI18n(event.description),
      confidence: event.confidence.value,
      epistemicLabel: event.label,
      sources: this.packSources(event.sources),
      publishStatus: event.status,
      occurredAt: event.occurredAt,
    };
  }

  /**
   * 出典（{@link Source}）配列を `sources` 列の JSON へ畳む。
   * @param sources - 出典の配列。
   * @returns JSON 文字列。空配列なら `null`（列を持たせない）。
   */
  private packSources(sources: readonly Source[]): string | null {
    return sources.length > 0 ? JSON.stringify(sources) : null;
  }
}
