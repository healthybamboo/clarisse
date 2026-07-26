import { Issue, NodePosition } from "@clarisse/domain";
import type { IssueRepository } from "../../../ports/issueRepository.ts";

/**
 * ユースケーステスト用の in-memory {@link IssueRepository} fake。
 *
 * 本物の {@link import("../../../../infrastructure/mariadb/issueRepository.ts").MariaDbIssueRepository}
 * と同じく、保存時に因果マップの焦点ノードから `focalEventId` を導いて格納する（アプリのユースケースは
 * 保存→再読込した Issue の `focalEventId` を前提にするため、fake もその挙動を再現する）。
 */
export class InMemoryIssueRepository implements IssueRepository {
  readonly store = new Map<string, Issue>();

  async findAll(): Promise<Issue[]> {
    return [...this.store.values()];
  }

  async findById(id: string): Promise<Issue | null> {
    return this.store.get(id) ?? null;
  }

  async save(issue: Issue): Promise<void> {
    const focal = issue.causalMap.nodes.find((node) => node.position === NodePosition.Focal);
    const stored = focal ? new Issue({ ...issue, focalEventId: focal.id }) : issue;
    this.store.set(issue.id, stored);
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}
