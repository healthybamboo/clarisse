import {
  Confidence,
  type EpistemicLabel,
  Event,
  type Mapper,
  type PublishStatus,
  Slug,
  Source,
} from "@clarisse/domain";
import { type I18nText, parseI18n } from "@clarisse/i18n";
import type { InferSelectModel } from "drizzle-orm";
import type { events } from "../schema/index.ts";

/** `events` の読み取り行（スキーマから派生）。 */
export type EventRow = InferSelectModel<typeof events>;

/** `sources` JSON 列 1 要素の形（{@link Source} と対応）。 */
interface SourceJson {
  outlet: string;
  title: string;
  url: string;
  note: I18nText;
  /** 記事の代表画像（og:image）。取得できていない出典・旧データには無い。 */
  imageUrl?: string | null;
}

/**
 * 編集元(MariaDB) 行 → ドメイン {@link Event}（T = Event）。
 *
 * 監査列（`created_at`/`updated_at`）はドメインに持たせない。`epistemic_label`/`publish_status` は
 * 書き込み時に検証済みの値として復元する。
 */
export class EventMapper implements Mapper<EventRow, Event> {
  /**
   * `events` 行をドメイン {@link Event} へ写す。
   * @param row - `events` の行。
   * @returns 復元した {@link Event}。
   */
  map(row: EventRow): Event {
    return new Event({
      id: row.id,
      slug: new Slug(row.slug),
      title: parseI18n(row.title) ?? { en: "", ja: "" },
      description: parseI18n(row.description) ?? { en: "", ja: "" },
      confidence: new Confidence(row.confidence),
      label: row.epistemicLabel as EpistemicLabel,
      status: row.publishStatus as PublishStatus,
      occurredAt: row.occurredAt,
      sources: this.parseSources(row.sources),
    });
  }

  /**
   * `sources` JSON 列をドメイン {@link Source} の配列へ展開する。
   * @param raw - `sources` 列（JSON 文字列 or `null`）。
   * @returns 出典の配列。列が空・`null` なら空配列。
   */
  private parseSources(raw: string | null): Source[] {
    if (!raw) return [];
    const items = JSON.parse(raw) as SourceJson[];
    return items.map(
      (s) =>
        new Source({
          outlet: s.outlet,
          title: s.title,
          url: s.url,
          note: s.note,
          imageUrl: s.imageUrl ?? null,
        }),
    );
  }
}
