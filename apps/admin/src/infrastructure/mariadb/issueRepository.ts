import type { AuthoredIssue, IssueRepository, NewAuthoredIssue } from "@clarisse/domain";
import { desc } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import { Tokens } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import { AuthoredIssueMapper } from "./mapper/authoredIssueMapper.ts";
import { NewIssueRowMapper } from "./mapper/newIssueRowMapper.ts";
import { issues } from "./schema.ts";

/**
 * MariaDB（Drizzle）による {@link IssueRepository} 実装。行↔ドメインの写像は Mapper に閉じる。
 */
@injectable()
export class MariaDbIssueRepository implements IssueRepository {
  constructor(
    @inject(Tokens.mariaDb) private readonly db: MariaDb,
    @inject(AuthoredIssueMapper) private readonly rowMapper: AuthoredIssueMapper,
    @inject(NewIssueRowMapper) private readonly insertMapper: NewIssueRowMapper,
  ) {}

  /**
   * 全 issue を新しい順（`published_at` 降順）に取得する。
   * @returns 新しい順の {@link AuthoredIssue} 一覧。
   */
  async list(): Promise<AuthoredIssue[]> {
    const rows = await this.db.select().from(issues).orderBy(desc(issues.publishedAt));
    return rows.map((row) => this.rowMapper.map(row));
  }

  /**
   * 新規 issue を挿入する。id は採番（UUID）する。
   * @param input - 検証済みの新規入力。
   * @returns 採番した id（UUID）。
   */
  async create(input: NewAuthoredIssue): Promise<string> {
    const id = crypto.randomUUID();
    await this.db.insert(issues).values(this.insertMapper.map(input, id));
    return id;
  }
}
