import type { Issue } from "@clarisse/domain";
import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { IssueRepository } from "../../application/ports/issueRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { IssueMapper } from "./mapper/issue.mapper.ts";
import type { IssueRowSetMapper } from "./mapper/issueRowSet.mapper.ts";
import type { IssueRow, NewCausalNode } from "./mapper/issueRowSet.ts";
import { causalEdges, causalMaps, causalNodes, issues } from "./schema/index.ts";

/**
 * Issue 集約の MariaDB 実装（{@link IssueRepository}）。
 *
 * 集約は複数テーブルに跨るため、読み取りは行を集めて {@link IssueMapper} で組み立て、書き込みは
 * {@link IssueRowSetMapper} で挿入行一式に写してトランザクションで upsert する。行↔ドメインの
 * 変換はマッパーに閉じ、本クラスは問い合わせと集約の組み立て（オーケストレーション）のみを担う。
 */
@injectable()
export class MariaDbIssueRepository implements IssueRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.ISSUE_MAPPER) private readonly toDomain: IssueMapper,
    @inject(TOKENS.ISSUE_ROW_SET_MAPPER) private readonly toRows: IssueRowSetMapper,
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
   * Issue 行から因果マップの子行を読み、集約を組み立てる。
   * @param issue - トピック行。
   * @returns 組み立てた {@link Issue}。
   */
  private async assemble(issue: IssueRow): Promise<Issue> {
    const [map] = await this.db.select().from(causalMaps).where(eq(causalMaps.topicId, issue.id));
    const nodes = map
      ? await this.db.select().from(causalNodes).where(eq(causalNodes.causalMapId, map.id))
      : [];
    const edges = map
      ? await this.db.select().from(causalEdges).where(eq(causalEdges.causalMapId, map.id))
      : [];
    return this.toDomain.map({ issue, nodes, edges });
  }

  /**
   * Issue を upsert する（因果マップの子は全置換）。1 トランザクションで反映する。
   * @param issue - 保存する {@link Issue}。
   */
  async save(issue: Issue): Promise<void> {
    const rows = this.toRows.map(issue);
    await this.db.transaction(async (tx) => {
      await tx
        .insert(issues)
        .values(rows.issue)
        .onDuplicateKeyUpdate({
          set: {
            slug: rows.issue.slug,
            categoryId: rows.issue.categoryId,
            title: rows.issue.title,
            lead: rows.issue.lead,
            publishStatus: rows.issue.publishStatus,
            publishedAt: rows.issue.publishedAt,
          },
        });
      await tx
        .insert(causalMaps)
        .values(rows.causalMap)
        .onDuplicateKeyUpdate({ set: { focalNodeId: rows.causalMap.focalNodeId } });

      // 子は全置換。ノードは自己参照 FK（parent_id）を持つため、一括 DELETE の前に parent_id を
      // NULL にして自己参照を外す（親を子より先に消しても FK に触れないように）。挿入は親→子順。
      await tx.delete(causalEdges).where(eq(causalEdges.causalMapId, rows.causalMap.id));
      await tx
        .update(causalNodes)
        .set({ parentId: null })
        .where(eq(causalNodes.causalMapId, rows.causalMap.id));
      await tx.delete(causalNodes).where(eq(causalNodes.causalMapId, rows.causalMap.id));
      if (rows.nodes.length > 0) {
        await tx.insert(causalNodes).values(this.orderByParent(rows.nodes));
      }
      if (rows.edges.length > 0) {
        await tx.insert(causalEdges).values(rows.edges);
      }
    });
  }

  /**
   * Issue を削除する（因果マップの子ごと）。1 トランザクションで反映する。
   * @param id - 削除する Issue の ID。
   */
  async delete(id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [map] = await tx.select().from(causalMaps).where(eq(causalMaps.topicId, id));
      if (map) {
        // ノードは自己参照 FK（parent_id）を持つため、一括 DELETE の前に parent_id を NULL にする。
        await tx.delete(causalEdges).where(eq(causalEdges.causalMapId, map.id));
        await tx
          .update(causalNodes)
          .set({ parentId: null })
          .where(eq(causalNodes.causalMapId, map.id));
        await tx.delete(causalNodes).where(eq(causalNodes.causalMapId, map.id));
        await tx.delete(causalMaps).where(eq(causalMaps.id, map.id));
      }
      await tx.delete(issues).where(eq(issues.id, id));
    });
  }

  /**
   * 自己参照 FK（`parent_id`）を満たすよう、親を子より先に並べる（挿入順の安全化）。
   * @param nodes - 挿入するノード行。
   * @returns 親が子より前に来るよう並べ替えたノード行。
   */
  private orderByParent(nodes: NewCausalNode[]): NewCausalNode[] {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const placed = new Set<string>();
    const ordered: NewCausalNode[] = [];
    const place = (node: NewCausalNode): void => {
      if (placed.has(node.id)) return;
      const parent = node.parentId ? byId.get(node.parentId) : undefined;
      if (parent) {
        place(parent);
      }
      placed.add(node.id);
      ordered.push(node);
    };
    for (const node of nodes) {
      place(node);
    }
    return ordered;
  }
}
