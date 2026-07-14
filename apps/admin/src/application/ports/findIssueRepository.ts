import type { Issue } from "@clarisse/domain";

// 読み取り側ポート（ISP）。編集元(MariaDB) 専用なので domain には置かず admin の application 層に置く。
// 実装は infrastructure（MariaDbIssueRepository）。DI トークンは TOKENS.FIND_ISSUE_REPOSITORY。

/**
 * Issue 集約の読み取りリポジトリ契約。
 */
export interface FindIssueRepository {
  /**
   * すべての Issue を取得する（内包する因果マップも復元する）。
   * @returns Issue の配列。1 件も無ければ空配列。
   */
  findAll(): Promise<Issue[]>;

  /**
   * ID で 1 件の Issue を取得する（内包する因果マップも復元する）。
   * @param id - 取得する Issue の ID（UUID 文字列）。
   * @returns 該当する {@link Issue}。存在しなければ `null`。
   */
  findById(id: string): Promise<Issue | null>;
}
