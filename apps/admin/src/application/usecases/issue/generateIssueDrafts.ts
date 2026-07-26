import { inject, injectable } from "tsyringe";
import { GenerateIssueDraft } from "./generateIssueDraft.ts";
import type { IssueGenerationCommand } from "./issueGenerationCommand.ts";

/**
 * まとめ生成の 1 件ぶんの結果。
 * @property topic - 生成を試みた主題。
 * @property issueId - 成功時に作成した Issue の ID。失敗時は `null`。
 * @property error - 失敗理由。成功時は `null`。
 */
export interface IssueDraftBatchItemResult {
  topic: string;
  issueId: string | null;
  error: string | null;
}

/**
 * まとめ生成の結果。
 * @property created - 生成に成功した件（試行順）。
 * @property failed - 生成に失敗した件（理由つき・試行順）。
 */
export interface IssueDraftBatchResult {
  created: IssueDraftBatchItemResult[];
  failed: IssueDraftBatchItemResult[];
}

/**
 * 複数の主題から下書きをまとめて生成するユースケース（直列）。
 *
 * トレンド候補を複数選んで一括生成するための入口。1 件ずつ {@link GenerateIssueDraft} を**直列**で呼び、
 * 途中の失敗で全体を止めない（成功分は残し、失敗は理由を集める）。直列にするのは、AI 呼び出しの
 * レート・コストを抑え、slug の一意採番（既存 Issue の参照）を素直に保つため。
 */
@injectable()
export class GenerateIssueDrafts {
  constructor(@inject(GenerateIssueDraft) private readonly single: GenerateIssueDraft) {}

  /**
   * 複数の生成条件を直列に処理し、成功・失敗をまとめて返す。
   * @param commands - interface 層で検証済みの生成条件（{@link IssueGenerationCommand}）の配列。
   * @returns 生成結果（{@link IssueDraftBatchResult}）。成功も失敗も試行順で入る。
   */
  async execute(commands: readonly IssueGenerationCommand[]): Promise<IssueDraftBatchResult> {
    const result: IssueDraftBatchResult = { created: [], failed: [] };
    for (const command of commands) {
      try {
        const issue = await this.single.execute(command);
        result.created.push({ topic: command.topic, issueId: issue.id, error: null });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        result.failed.push({ topic: command.topic, issueId: null, error: message });
      }
    }
    return result;
  }
}
