import {
  Confidence,
  type EpistemicLabel,
  Event,
  type Mapper,
  PublishStatus,
  Slug,
  Source,
} from "@clarisse/domain";
import { type I18nText, parseI18n } from "@clarisse/i18n";
import type { PEventRow } from "../schema/d1";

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
 * D1 行 → ドメイン {@link Event}（T = Event）。
 *
 * `epistemic_label` は publish で書かれた信頼できる値として復元する。D1 には**公開済みの行だけ**が
 * 載るので、状態は常に {@link PublishStatus.Published} として復元する（列を持たない）。
 */
export class EventMapper implements Mapper<PEventRow, Event> {
  /**
   * `p_event` 行をドメイン {@link Event} へ写す。
   * @param row - `p_event` の行。
   * @returns 復元した {@link Event}。
   */
  map(row: PEventRow): Event {
    return new Event({
      id: row.id,
      slug: new Slug(row.slug),
      title: parseI18n(row.title) ?? { en: "", ja: "" },
      description: parseI18n(row.description) ?? { en: "", ja: "" },
      confidence: new Confidence(row.confidence),
      label: row.epistemicLabel as EpistemicLabel,
      status: PublishStatus.Published,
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
