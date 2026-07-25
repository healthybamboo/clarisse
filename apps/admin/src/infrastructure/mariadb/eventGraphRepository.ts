import type { CausalLink, Event } from "@clarisse/domain";
import { EventGraph } from "@clarisse/domain";
import { desc, eq, inArray, like, or } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { EventGraphRepository } from "../../application/ports/eventGraphRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { CausalLinkMapper } from "./mapper/causalLink.mapper.ts";
import type { CausalLinkRowMapper } from "./mapper/causalLinkRow.mapper.ts";
import type { EventMapper } from "./mapper/event.mapper.ts";
import type { EventRowMapper } from "./mapper/eventRow.mapper.ts";
import { causalLinks, events } from "./schema/index.ts";

/**
 * 事象グラフの MariaDB 実装（{@link EventGraphRepository}）。
 *
 * グラフは共有なので全件は読まず、焦点から**幅優先で 1 段ずつ**近傍を広げる（深さは小さく、
 * 再帰 SQL を書かずに型付きクエリだけで済ませる）。行↔ドメインの変換はマッパーに閉じ、
 * 本クラスは問い合わせと組み立てのみを担う。
 */
@injectable()
export class MariaDbEventGraphRepository implements EventGraphRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.EVENT_MAPPER) private readonly toEvent: EventMapper,
    @inject(TOKENS.EVENT_ROW_MAPPER) private readonly toEventRow: EventRowMapper,
    @inject(TOKENS.CAUSAL_LINK_MAPPER) private readonly toLink: CausalLinkMapper,
    @inject(TOKENS.CAUSAL_LINK_ROW_MAPPER) private readonly toLinkRow: CausalLinkRowMapper,
  ) {}

  /**
   * ID で 1 件の事象を取得する。
   * @param id - 事象の ID。
   * @returns 該当する {@link Event}。存在しなければ `null`。
   */
  async findEvent(id: string): Promise<Event | null> {
    const [row] = await this.db.select().from(events).where(eq(events.id, id));
    return row ? this.toEvent.map(row) : null;
  }

  /**
   * slug で 1 件の事象を取得する。
   * @param slug - 事象の slug。
   * @returns 該当する {@link Event}。存在しなければ `null`。
   */
  async findEventBySlug(slug: string): Promise<Event | null> {
    const [row] = await this.db.select().from(events).where(eq(events.slug, slug));
    return row ? this.toEvent.map(row) : null;
  }

  /**
   * 直近に更新された事象を返す。
   * @param limit - 最大件数。
   * @returns 更新が新しい順の {@link Event} 配列。
   */
  async findRecentEvents(limit: number): Promise<Event[]> {
    const rows = await this.db.select().from(events).orderBy(desc(events.updatedAt)).limit(limit);
    return rows.map((row) => this.toEvent.map(row));
  }

  /**
   * 見出し・slug の部分一致で事象を探す。
   * @param query - 検索語。空・空白のみなら直近の事象を返す。
   * @param limit - 最大件数。
   * @returns 一致した {@link Event} 配列（更新が新しい順）。
   */
  async searchEvents(query: string, limit: number): Promise<Event[]> {
    const trimmed = query.trim();
    if (trimmed === "") return this.findRecentEvents(limit);
    const needle = `%${trimmed}%`;
    const rows = await this.db
      .select()
      .from(events)
      .where(or(like(events.title, needle), like(events.slug, needle)))
      .orderBy(desc(events.updatedAt))
      .limit(limit);
    return rows.map((row) => this.toEvent.map(row));
  }

  /**
   * 焦点から深さ N までの近傍グラフを切り出す。
   * @param focalEventId - 中心に据える事象の ID。
   * @param depth - たどる深さ（焦点の直下が 1）。
   * @returns 焦点を含む {@link EventGraph}。焦点が無ければ空のグラフ。
   */
  async findGraphAround(focalEventId: string, depth: number): Promise<EventGraph> {
    const focal = await this.findEvent(focalEventId);
    if (focal === null) return new EventGraph({ events: [], links: [] });

    const collected = new Map<string, Event>([[focal.id, focal]]);
    const links = new Map<string, CausalLink>();
    let frontier = [focal.id];

    for (let step = 0; step < depth && frontier.length > 0; step += 1) {
      const rows = await this.db
        .select()
        .from(causalLinks)
        .where(
          or(inArray(causalLinks.fromEventId, frontier), inArray(causalLinks.toEventId, frontier)),
        );
      const nextIds = new Set<string>();
      for (const row of rows) {
        links.set(row.id, this.toLink.map(row));
        for (const id of [row.fromEventId, row.toEventId]) {
          if (!collected.has(id)) nextIds.add(id);
        }
      }
      if (nextIds.size === 0) break;
      const eventRows = await this.db
        .select()
        .from(events)
        .where(inArray(events.id, [...nextIds]));
      for (const row of eventRows) {
        collected.set(row.id, this.toEvent.map(row));
      }
      frontier = [...nextIds];
    }
    // 端で切れたリンク（片端が近傍の外）は落とす。dangling を持ち込まないため。
    const kept = [...links.values()].filter(
      (link) => collected.has(link.fromEventId) && collected.has(link.toEventId),
    );
    return new EventGraph({ events: [...collected.values()], links: kept });
  }

  /**
   * 事象を新規保存または更新する。
   * @param event - 保存する {@link Event}。
   */
  async saveEvent(event: Event): Promise<void> {
    const row = this.toEventRow.map(event);
    await this.db.insert(events).values(row).onDuplicateKeyUpdate({ set: row });
  }

  /**
   * ID で事象を削除する（先に繋がるリンクを外す）。
   * @param id - 削除する事象の ID。
   */
  async deleteEvent(id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(causalLinks)
        .where(or(eq(causalLinks.fromEventId, id), eq(causalLinks.toEventId, id)));
      await tx.delete(events).where(eq(events.id, id));
    });
  }

  /**
   * 因果リンクを新規保存または更新する。
   * @param link - 保存する {@link CausalLink}。
   */
  async saveLink(link: CausalLink): Promise<void> {
    const row = this.toLinkRow.map(link);
    await this.db.insert(causalLinks).values(row).onDuplicateKeyUpdate({ set: row });
  }

  /**
   * ID で因果リンクを削除する。
   * @param id - 削除するリンクの ID。
   */
  async deleteLink(id: string): Promise<void> {
    await this.db.delete(causalLinks).where(eq(causalLinks.id, id));
  }
}
