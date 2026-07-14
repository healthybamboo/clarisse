import type { Issue } from "@clarisse/domain";

// Issue 集約のリポジトリ契約。編集元(MariaDB) 専用で web(reader) は D1 を直読みするため、共有 domain
// ではなく admin の application 層に置く。admin が唯一の消費者で読み書き両方を使うので、ポートは
// 分割せず 1 つにまとめる（読み取り専用の消費者がいる共有ポートでのみ Find/Mutate 分割を検討する）。
// 実装は infrastructure（MariaDbIssueRepository）。DI トークンは TOKENS.ISSUE_REPOSITORY。

/**
 * Issue 集約のリポジトリ契約（読み書き）。
 *
 * 永続化の詳細（SQL・ドライバ）は実装に閉じ、ドメイン型（{@link Issue}）でやり取りする。内包する
 * 因果マップごと読み書きする。
 */
export interface IssueRepository {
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

  /**
   * Issue を新規保存または更新する（内包する因果マップごと upsert）。
   * @param issue - 保存する {@link Issue}。
   */
  save(issue: Issue): Promise<void>;

  /**
   * ID で Issue を削除する（内包する因果マップごと）。
   * @param id - 削除する Issue の ID（UUID 文字列）。
   */
  delete(id: string): Promise<void>;
}
