import type { Issue } from "@clarisse/domain";
import type { IssueRepository } from "../../../ports/issueRepository.ts";

/**
 * ユースケーステスト用の in-memory {@link IssueRepository} fake。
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
    this.store.set(issue.id, issue);
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}
