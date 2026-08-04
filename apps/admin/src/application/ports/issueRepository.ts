import type { Issue } from "@clarisse/domain";
import type { DeliveryRecord } from "../delivery/deliveryRecord.ts";
import type { HeroImageEntry } from "../usecases/issue/heroImageEntry.ts";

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
   * ヘッダー画像が設定されている Issue を、一覧に要る列だけで取る。
   *
   * **集約を組み立てない**（因果マップの近傍グラフまで引くと記事の数だけクエリが増える）。
   * 画像を持つ記事だけを返す。
   * @returns 画像 1 件 = 1 行の {@link HeroImageEntry}。1 件も無ければ空配列。
   */
  findHeroImages(): Promise<HeroImageEntry[]>;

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

  /**
   * すべての Issue の配信運用メタデータを取得する（一覧のバッジ表示用）。
   *
   * 配信状態は記事の中身ではないのでドメイン型には載せず、行由来の DTO で返す。
   * @returns {@link DeliveryRecord} の配列。1 件も無ければ空配列。
   */
  findDeliveryRecords(): Promise<DeliveryRecord[]>;

  /**
   * ID で 1 件の配信運用メタデータを取得する（詳細のバッジ表示用）。
   * @param id - 対象の Issue ID（UUID 文字列）。
   * @returns 該当する {@link DeliveryRecord}。存在しなければ `null`。
   */
  findDeliveryRecord(id: string): Promise<DeliveryRecord | null>;

  /**
   * 配信キャッシュへ反映した時刻を記録する（最終更新日時も同じ時刻に揃える）。
   *
   * 「配信直後は必ず適用済み」に見えるよう、最終更新日時と最終適用日時へ**同一の時刻**を書く。
   * @param id - 対象の Issue ID（UUID 文字列）。
   * @param publishedAtIso - 反映した時刻（ISO 8601 UTC）。
   */
  markPublished(id: string, publishedAtIso: string): Promise<void>;

  /**
   * 配信キャッシュから取り下げたことを記録する（最終適用日時をクリアして未配信に戻す）。
   * @param id - 対象の Issue ID（UUID 文字列）。
   */
  clearPublishedMark(id: string): Promise<void>;
}
