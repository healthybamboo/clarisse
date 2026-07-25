import { CausalMap, Issue, Slug } from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import { eq, inArray } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { EventGraphRepository } from "../../application/ports/eventGraphRepository.ts";
import type { IssueRepository } from "../../application/ports/issueRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { CausalLinkRowMapper } from "./mapper/causalLinkRow.mapper.ts";
import type { EventRowMapper } from "./mapper/eventRow.mapper.ts";
import { ISSUE_GRAPH_DEPTH, type IssueGraphMapper } from "./mapper/issueGraph.mapper.ts";
import type { IssueRow, IssueRowMapper } from "./mapper/issueRow.mapper.ts";
import { causalLinks, events, issues } from "./schema/index.ts";

const EMPTY = { en: "", ja: "" };

/**
 * Issue 集約の MariaDB 実装（{@link IssueRepository}）。
 *
 * イシューは「トピックの体裁（`issues` 行）＋ 焦点まわりの因果グラフ」で構成される。因果グラフは
 * 共有の事象（`events`）とリンク（`causal_links`）に一本化したので（設計: design/EVENT_GRAPH.md）、
 * 読み取りは {@link EventGraphRepository} で焦点近傍を切り出して {@link IssueGraphMapper} が因果マップへ
 * 組み立て、書き込みは因果マップを事象・リンクへ分解して upsert する（イシューの旧グラフは削除して置換）。
 */
@injectable()
export class MariaDbIssueRepository implements IssueRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
    @inject(TOKENS.ISSUE_GRAPH_MAPPER) private readonly graphMapper: IssueGraphMapper,
    @inject(TOKENS.ISSUE_ROW_MAPPER) private readonly rowMapper: IssueRowMapper,
    @inject(TOKENS.EVENT_ROW_MAPPER) private readonly eventRowMapper: EventRowMapper,
    @inject(TOKENS.CAUSAL_LINK_ROW_MAPPER) private readonly linkRowMapper: CausalLinkRowMapper,
  ) {}

  /**
   * すべての Issue を取得する（各々の因果マップを復元する）。
   * @returns Issue の配列。1 件も無ければ空配列。
   */
  async findAll(): Promise<Issue[]> {
    const rows = await this.db.select().from(issues);
    return Promise.all(rows.map((row) => this.assemble(row)));
  }

  /**
   * ID で 1 件の Issue を取得する。
   * @param id - Issue の ID。
   * @returns 該当する {@link Issue}。存在しなければ `null`。
   */
  async findById(id: string): Promise<Issue | null> {
    const [row] = await this.db.select().from(issues).where(eq(issues.id, id));
    return row ? this.assemble(row) : null;
  }

  /**
   * Issue 行 ＋ 焦点近傍の事象グラフから集約を組み立てる。
   * @param issue - トピック行。
   * @returns 組み立てた {@link Issue}。
   */
  private async assemble(issue: IssueRow): Promise<Issue> {
    const causalMap = issue.focalEventId
      ? this.graphMapper.toCausalMap(
          issue.focalEventId,
          await this.graphs.findGraphAround(issue.focalEventId, ISSUE_GRAPH_DEPTH),
        )
      : new CausalMap({ nodes: [], edges: [] });
    return new Issue({
      id: issue.id,
      slug: new Slug(issue.slug),
      categoryId: issue.categoryId,
      focalEventId: issue.focalEventId,
      title: parseI18n(issue.title) ?? EMPTY,
      lead: parseI18n(issue.lead) ?? EMPTY,
      status: issue.publishStatus,
      publishedAt: issue.publishedAt,
      heroImageUrl: issue.heroImageUrl,
      causalMap,
    });
  }

  /**
   * Issue を upsert する。因果マップを事象・リンクへ分解し、旧グラフを消してから置き換える。
   * @param issue - 保存する {@link Issue}。
   */
  async save(issue: Issue): Promise<void> {
    const parts = this.graphMapper.toParts(issue.causalMap, issue.status);
    const issueRow = this.rowMapper.map(issue, parts.focalEventId);
    const eventRows = parts.events.map((event) => this.eventRowMapper.map(event));
    const linkRows = parts.links.map((link) => this.linkRowMapper.map(link));

    // 旧グラフ（現在の焦点から到達できる事象・リンク）を集めて置換する。共有はまだ無い（approach A）ので、
    // このイシューの焦点近傍＝このイシューのグラフとみなせる。
    const [existing] = await this.db.select().from(issues).where(eq(issues.id, issue.id));
    const stale =
      existing?.focalEventId != null
        ? await this.graphs.findGraphAround(existing.focalEventId, ISSUE_GRAPH_DEPTH)
        : null;
    const staleLinkIds = stale?.links.map((link) => link.id) ?? [];
    const staleEventIds = stale?.events.map((event) => event.id) ?? [];

    await this.db.transaction(async (tx) => {
      await tx
        .insert(issues)
        .values(issueRow)
        .onDuplicateKeyUpdate({
          set: {
            slug: issueRow.slug,
            categoryId: issueRow.categoryId,
            focalEventId: issueRow.focalEventId,
            title: issueRow.title,
            lead: issueRow.lead,
            publishStatus: issueRow.publishStatus,
            publishedAt: issueRow.publishedAt,
            heroImageUrl: issueRow.heroImageUrl,
          },
        });
      // リンク → 事象 の順に消す（causal_links が events を参照する FK のため）。
      if (staleLinkIds.length > 0) {
        await tx.delete(causalLinks).where(inArray(causalLinks.id, staleLinkIds));
      }
      if (staleEventIds.length > 0) {
        await tx.delete(events).where(inArray(events.id, staleEventIds));
      }
      if (eventRows.length > 0) {
        await tx.insert(events).values(eventRows);
      }
      if (linkRows.length > 0) {
        await tx.insert(causalLinks).values(linkRows);
      }
    });
  }

  /**
   * Issue を削除する（焦点近傍の事象・リンクごと）。
   * @param id - 削除する Issue の ID。
   */
  async delete(id: string): Promise<void> {
    const [existing] = await this.db.select().from(issues).where(eq(issues.id, id));
    const graph =
      existing?.focalEventId != null
        ? await this.graphs.findGraphAround(existing.focalEventId, ISSUE_GRAPH_DEPTH)
        : null;
    const linkIds = graph?.links.map((link) => link.id) ?? [];
    const eventIds = graph?.events.map((event) => event.id) ?? [];

    await this.db.transaction(async (tx) => {
      if (linkIds.length > 0) {
        await tx.delete(causalLinks).where(inArray(causalLinks.id, linkIds));
      }
      if (eventIds.length > 0) {
        await tx.delete(events).where(inArray(events.id, eventIds));
      }
      await tx.delete(issues).where(eq(issues.id, id));
    });
  }
}
