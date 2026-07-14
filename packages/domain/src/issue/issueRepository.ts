import type { Issue } from "./models";

// 集約 Issue が要求する永続化境界（ドメイン契約）。純粋な I/F なので domain に置く
// （infrastructure が実装し、ユースケースはコンストラクタ注入で受け取る）。編集元(MariaDB)
// のアダプタが実装する。

/**
 * Issue 集約のリポジトリ契約。
 *
 * 永続化の詳細（SQL・ドライバ）は実装に閉じ、ドメイン型（{@link Issue}）でやり取りする。
 */
export interface IssueRepository {
  /**
   * すべての Issue を取得する。
   * @returns Issue の配列。1 件も無ければ空配列。
   */
  findAll(): Promise<Issue[]>;

  /**
   * ID で 1 件の Issue を取得する。
   * @param id - 取得する Issue の ID（UUID 文字列）。
   * @returns 該当する {@link Issue}。存在しなければ `null`。
   */
  findById(id: string): Promise<Issue | null>;

  /**
   * Issue を新規保存または更新する（upsert）。
   * @param issue - 保存する {@link Issue}。
   */
  save(issue: Issue): Promise<void>;
}
