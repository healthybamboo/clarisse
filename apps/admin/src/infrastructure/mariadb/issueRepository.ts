import { CausalMap, ImageCredit, Issue, Slug } from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import { eq, inArray, isNotNull, sql } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { DeliveryRecord } from "../../application/delivery/deliveryRecord.ts";
import type { EventGraphRepository } from "../../application/ports/eventGraphRepository.ts";
import type { IssueRepository } from "../../application/ports/issueRepository.ts";
import type { HeroImageEntry } from "../../application/usecases/issue/heroImageEntry.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { CausalLinkRowMapper } from "./mapper/causalLinkRow.mapper.ts";
import type { DeliveryRecordMapper } from "./mapper/deliveryRecord.mapper.ts";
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
    @inject(TOKENS.DELIVERY_RECORD_MAPPER) private readonly deliveryMapper: DeliveryRecordMapper,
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
   * ヘッダー画像が設定されている Issue を、一覧に要る列だけで取る。
   *
   * 集約を組み立てない（{@link assemble} は焦点事象の近傍グラフを引くので、記事の数だけクエリが
   * 増える）。画像を持つ行だけを 1 クエリで読み、見出しは i18n を解いて返す。
   * @returns 画像 1 件 = 1 行の {@link HeroImageEntry}（見出し順）。
   */
  async findHeroImages(): Promise<HeroImageEntry[]> {
    const rows = await this.db
      .select({
        issueId: issues.id,
        title: issues.title,
        publishStatus: issues.publishStatus,
        heroImageUrl: issues.heroImageUrl,
        heroImageProvenance: issues.heroImageProvenance,
      })
      .from(issues)
      .where(isNotNull(issues.heroImageUrl))
      .orderBy(issues.title);
    return rows.flatMap((row) =>
      // where で絞っているが、型のうえでは null 許容のまま。ここで落として非 null を確定させる。
      row.heroImageUrl === null
        ? []
        : [
            {
              issueId: row.issueId,
              issueTitle: parseI18n(row.title) ?? EMPTY,
              issueStatus: row.publishStatus,
              url: row.heroImageUrl,
              provenance: row.heroImageProvenance,
            },
          ],
    );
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
      heroImageCredit:
        issue.heroImageCreditOutlet !== null && issue.heroImageCreditUrl !== null
          ? new ImageCredit({
              outlet: issue.heroImageCreditOutlet,
              url: issue.heroImageCreditUrl,
            })
          : null,
      heroImageProvenance: issue.heroImageProvenance,
      causalMap,
    });
  }

  /**
   * Issue を保存する。因果マップを事象・リンクへ分解し、**事象は upsert（決して削除しない）**、
   * リンクは差分（この焦点の旧近傍にあって新集合に無いものだけ削除）で反映する。
   *
   * 事象は複数のイシューから共有されうるので（設計: design/EVENT_GRAPH.md, approach B）、あるイシューの
   * 保存で事象を消してはならない。編集から外れた事象は孤立事象として残る（配信の枝には出ない）。
   * @param issue - 保存する {@link Issue}。
   */
  async save(issue: Issue): Promise<void> {
    const parts = this.graphMapper.toParts(issue.causalMap, issue.status);
    const issueRow = this.rowMapper.map(issue, parts.focalEventId);
    const eventRows = parts.events.map((event) => this.eventRowMapper.map(event));
    const linkRows = parts.links.map((link) => this.linkRowMapper.map(link));
    const nextLinkIds = new Set(linkRows.map((row) => row.id));

    // 旧近傍のリンクのうち、今回の因果マップに無いものだけを外す（事象は消さない）。
    const [existing] = await this.db.select().from(issues).where(eq(issues.id, issue.id));
    const stale =
      existing?.focalEventId != null
        ? await this.graphs.findGraphAround(existing.focalEventId, ISSUE_GRAPH_DEPTH)
        : null;
    const removedLinkIds = (stale?.links ?? [])
      .map((link) => link.id)
      .filter((id) => !nextLinkIds.has(id));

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
            // 集約は `issues` 行 ＋ 事象/リンクなので、体裁が同じでも因果マップだけ変わることがある。
            // `ON UPDATE CURRENT_TIMESTAMP` は行の値が変わったときしか発火せず、その編集を取り
            // こぼす。集約の保存＝編集操作なので、最終更新日時は必ず進める（配信状態の判定基準）。
            updatedAt: sql`CURRENT_TIMESTAMP`,
          },
        });
      // 外れたリンクを消す（事象は FK 先なので残す。孤立事象は配信に出ない）。
      if (removedLinkIds.length > 0) {
        await tx.delete(causalLinks).where(inArray(causalLinks.id, removedLinkIds));
      }
      // 事象・リンクは upsert（共有事象を壊さない）。
      for (const row of eventRows) {
        await tx.insert(events).values(row).onDuplicateKeyUpdate({ set: row });
      }
      for (const row of linkRows) {
        await tx.insert(causalLinks).values(row).onDuplicateKeyUpdate({ set: row });
      }
    });
  }

  /**
   * Issue を削除する。焦点近傍のリンクは外すが、**事象は残す**（共有されうるので消さない。
   * 設計: design/EVENT_GRAPH.md, approach B）。孤立した事象は配信の枝に出ない。
   * @param id - 削除する Issue の ID。
   */
  async delete(id: string): Promise<void> {
    const [existing] = await this.db.select().from(issues).where(eq(issues.id, id));
    const graph =
      existing?.focalEventId != null
        ? await this.graphs.findGraphAround(existing.focalEventId, ISSUE_GRAPH_DEPTH)
        : null;
    const linkIds = graph?.links.map((link) => link.id) ?? [];

    await this.db.transaction(async (tx) => {
      if (linkIds.length > 0) {
        await tx.delete(causalLinks).where(inArray(causalLinks.id, linkIds));
      }
      await tx.delete(issues).where(eq(issues.id, id));
    });
  }

  /**
   * すべての Issue の配信運用メタデータを取得する。
   * @returns {@link DeliveryRecord} の配列。1 件も無ければ空配列。
   */
  async findDeliveryRecords(): Promise<DeliveryRecord[]> {
    const rows = await this.db
      .select({
        id: issues.id,
        updatedAt: issues.updatedAt,
        lastPublishedAt: issues.lastPublishedAt,
      })
      .from(issues);
    return rows.map((row) => this.deliveryMapper.map(row));
  }

  /**
   * ID で 1 件の配信運用メタデータを取得する。
   * @param id - 対象の Issue ID。
   * @returns 該当する {@link DeliveryRecord}。存在しなければ `null`。
   */
  async findDeliveryRecord(id: string): Promise<DeliveryRecord | null> {
    const [row] = await this.db
      .select({
        id: issues.id,
        updatedAt: issues.updatedAt,
        lastPublishedAt: issues.lastPublishedAt,
      })
      .from(issues)
      .where(eq(issues.id, id));
    return row ? this.deliveryMapper.map(row) : null;
  }

  /**
   * 配信キャッシュへ反映した時刻を記録する。
   *
   * `updated_at` は `ON UPDATE CURRENT_TIMESTAMP` なので、この UPDATE でも DB 時刻へ動いてしまう。
   * それだと「配信した直後なのに未適用」に見えるため、**両方の列へ同じ時刻を明示的に書く**
   * （明示値は ON UPDATE より優先される）。
   * @param id - 対象の Issue ID。
   * @param publishedAtIso - 反映した時刻（ISO 8601 UTC）。
   */
  async markPublished(id: string, publishedAtIso: string): Promise<void> {
    const at = this.toDbDateTime(publishedAtIso);
    await this.db
      .update(issues)
      .set({ lastPublishedAt: at, updatedAt: at })
      .where(eq(issues.id, id));
  }

  /**
   * 配信キャッシュから取り下げたことを記録する（最終適用日時をクリアする）。
   * @param id - 対象の Issue ID。
   */
  async clearPublishedMark(id: string): Promise<void> {
    await this.db.update(issues).set({ lastPublishedAt: null }).where(eq(issues.id, id));
  }

  /**
   * ISO 8601 UTC を MariaDB の `DATETIME` リテラルへ整える。
   * @param iso - ISO 8601 UTC の時刻。
   * @returns `YYYY-MM-DD HH:mm:ss` 形式の文字列。
   */
  private toDbDateTime(iso: string): string {
    return iso.slice(0, 19).replace("T", " ");
  }
}
