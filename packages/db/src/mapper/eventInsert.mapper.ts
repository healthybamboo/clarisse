import type { Event, Mapper, Source } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { PEventInsert } from "../schema/d1";

/**
 * ドメイン {@link Event} → D1 挿入行（T = `p_event` 挿入行）。
 *
 * 事象はどのトピックにも属さないので親 FK を持たない（単一ソースの {@link Mapper}）。
 * 公開状態は D1 には載せない（載っている行＝公開済み）。
 */
export class EventInsertMapper implements Mapper<Event, PEventInsert> {
  /**
   * ドメイン {@link Event} を `p_event` 挿入行へ写す。
   * @param event - 変換元の {@link Event}。
   * @returns `p_event` の挿入行。
   */
  map(event: Event): PEventInsert {
    return {
      id: event.id,
      slug: event.slug.value,
      title: packI18n(event.title),
      description: packI18n(event.description),
      confidence: event.confidence.value,
      epistemicLabel: event.label,
      occurredAt: event.occurredAt,
      sources: this.packSources(event.sources),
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
