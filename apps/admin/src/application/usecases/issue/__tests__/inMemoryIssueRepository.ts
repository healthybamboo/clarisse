import { Issue, NodePosition } from "@clarisse/domain";
import type { DeliveryRecord } from "../../../delivery/deliveryRecord.ts";
import type { IssueRepository } from "../../../ports/issueRepository.ts";
import type { HeroImageEntry } from "../heroImageEntry.ts";

/**
 * ユースケーステスト用の in-memory {@link IssueRepository} fake。
 *
 * 本物の {@link import("../../../../infrastructure/mariadb/issueRepository.ts").MariaDbIssueRepository}
 * と同じく、保存時に因果マップの焦点ノードから `focalEventId` を導いて格納する（アプリのユースケースは
 * 保存→再読込した Issue の `focalEventId` を前提にするため、fake もその挙動を再現する）。
 * 配信運用メタ（最終更新日時 / 最終適用日時）も本物と同じ規則で更新する: 保存で最終更新日時が
 * {@link InMemoryIssueRepository.now} へ動き、publish の記録は両方を同一時刻に揃える。
 */
export class InMemoryIssueRepository implements IssueRepository {
  readonly store = new Map<string, Issue>();
  /** ID → 配信運用メタ（本物の `updated_at` / `last_published_at` に相当）。 */
  readonly deliveryRecords = new Map<string, DeliveryRecord>();
  /** 保存時に `updatedAt` へ書き込む時刻。テストが差し替えて編集の前後を作れる。 */
  now = "2026-01-01T00:00:00Z";

  async findAll(): Promise<Issue[]> {
    return [...this.store.values()];
  }

  async findHeroImages(): Promise<HeroImageEntry[]> {
    return [...this.store.values()].flatMap((issue) =>
      issue.heroImageUrl === null
        ? []
        : [
            {
              issueId: issue.id,
              issueTitle: issue.title,
              issueStatus: issue.status,
              url: issue.heroImageUrl,
              provenance: issue.heroImageProvenance,
            },
          ],
    );
  }

  async findById(id: string): Promise<Issue | null> {
    return this.store.get(id) ?? null;
  }

  async save(issue: Issue): Promise<void> {
    const focal = issue.causalMap.nodes.find((node) => node.position === NodePosition.Focal);
    const stored = focal ? new Issue({ ...issue, focalEventId: focal.id }) : issue;
    this.store.set(issue.id, stored);
    const current = this.deliveryRecords.get(issue.id);
    this.deliveryRecords.set(issue.id, {
      id: issue.id,
      updatedAt: this.now,
      lastPublishedAt: current?.lastPublishedAt ?? null,
    });
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
    this.deliveryRecords.delete(id);
  }

  async findDeliveryRecords(): Promise<DeliveryRecord[]> {
    return [...this.deliveryRecords.values()];
  }

  async findDeliveryRecord(id: string): Promise<DeliveryRecord | null> {
    return this.deliveryRecords.get(id) ?? null;
  }

  async markPublished(id: string, publishedAtIso: string): Promise<void> {
    this.deliveryRecords.set(id, {
      id,
      updatedAt: publishedAtIso,
      lastPublishedAt: publishedAtIso,
    });
  }

  async clearPublishedMark(id: string): Promise<void> {
    const current = this.deliveryRecords.get(id);
    if (!current) return;
    this.deliveryRecords.set(id, { ...current, lastPublishedAt: null });
  }
}
