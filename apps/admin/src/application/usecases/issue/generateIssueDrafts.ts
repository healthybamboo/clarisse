import { inject, injectable } from "tsyringe";
import { isRateLimitError } from "../../jobs/rateLimit.ts";
import { type AttachedOpinionMap, GenerateIssueDraft } from "./generateIssueDraft.ts";
import type { IssueGenerationCommand } from "./issueGenerationCommand.ts";

/**
 * まとめ生成の 1 件ぶんの結果。
 * @property index - 投入順の位置（0 始まり）。成功と失敗を別配列に分けても**実行順を復元できる**ように持つ。
 * @property topic - 生成を試みた主題。
 * @property issueId - 成功時に作成した Issue の ID。失敗時は `null`。
 * @property error - 失敗理由。成功時は `null`。
 * @property opinion - 付随して作った意見マップの結果（{@link AttachedOpinionMap}）。issue の生成自体に
 *   失敗した件では `null`（意見マップに着手していない）。
 */
export interface IssueDraftBatchItemResult {
  index: number;
  topic: string;
  issueId: string | null;
  error: string | null;
  opinion: AttachedOpinionMap | null;
}

/**
 * まとめ生成の結果。
 * @property created - 生成に成功した件（試行順）。
 * @property failed - 生成に失敗した件（理由つき・試行順）。
 * @property rateLimited - API のレート上限に当たって途中で止めたなら `true`。
 * @property cancelled - 人の中止指示で途中で止めたなら `true`。
 * @property skipped - 上限・中止で止めたため**着手しなかった**件数。止めていなければ 0。
 */
export interface IssueDraftBatchResult {
  created: IssueDraftBatchItemResult[];
  failed: IssueDraftBatchItemResult[];
  rateLimited: boolean;
  cancelled: boolean;
  skipped: number;
}

/**
 * 1 件終えるたびに呼ばれる進捗通知。
 * @param done - ここまでに決着した件数（成功・失敗を問わない）。
 * @param total - 処理対象の総数。
 * @returns 進捗の記録が非同期なら Promise（await される）。
 */
export type IssueDraftBatchProgress = (
  done: number,
  total: number,
  snapshot: IssueDraftBatchResult,
) => Promise<void> | void;

/**
 * 1 件終えるたびに「続けてよいか」を尋ねる問い合わせ。
 *
 * 人が中止したかどうかを実行側が知るための口。**呼び出しの途中では止めない**（作りかけの記事を
 * 残さないため）ので、判定は 1 件の区切りでだけ行う。
 * @returns 中止したいなら `true`。
 */
export type IssueDraftBatchStopSignal = () => Promise<boolean> | boolean;

/**
 * 進捗通知へ渡す、その時点までの結果の写し（純粋関数）。
 *
 * 内部の結果オブジェクトはこのあとも書き換わるので、**そのまま渡さず配列を写して**から渡す
 * （受け取った側が保持しても、あとから中身が変わらないようにする）。
 * @param result - いまの結果。
 * @returns 同じ内容の独立した結果。
 */
function snapshotOf(result: IssueDraftBatchResult): IssueDraftBatchResult {
  return {
    created: [...result.created],
    failed: [...result.failed],
    rateLimited: result.rateLimited,
    cancelled: result.cancelled,
    skipped: result.skipped,
  };
}

/**
 * 複数の主題から下書きをまとめて生成するユースケース（直列）。
 *
 * トレンド候補を複数選んで一括生成するための入口。1 件ずつ {@link GenerateIssueDraft} を**直列**で呼び、
 * 途中の失敗で全体を止めない（成功分は残し、失敗は理由を集める）。直列にするのは、AI 呼び出しの
 * レート・コストを抑え、slug の一意採番（既存 Issue の参照）を素直に保つため。
 *
 * ただし**レート上限（{@link isRateLimitError}）だけは例外**で、そこで安全に停止する: 上限に当たった
 * あとに残りを投げても同じく弾かれるだけなので、何本作れたかを結果に残して打ち切る
 * （エラーで全部を落とさない・無駄な呼び出しを続けない）。
 */
@injectable()
export class GenerateIssueDrafts {
  constructor(@inject(GenerateIssueDraft) private readonly single: GenerateIssueDraft) {}

  /**
   * 複数の生成条件を直列に処理し、成功・失敗をまとめて返す。
   * @param commands - interface 層で検証済みの生成条件（{@link IssueGenerationCommand}）の配列。
   * @param onProgress - 1 件決着するたびに呼ぶ進捗通知（任意。{@link IssueDraftBatchProgress}）。
   *   **その時点までの結果**を受け取れるので、呼び出し元は途中経過をそのまま記録できる。
   * @param shouldStop - 1 件終えるたびに中止を確認する問い合わせ（任意。
   *   {@link IssueDraftBatchStopSignal}）。`true` を返すと、そこで打ち切る。
   * @returns 生成結果（{@link IssueDraftBatchResult}）。成功も失敗も試行順で入る。
   */
  async execute(
    commands: readonly IssueGenerationCommand[],
    onProgress?: IssueDraftBatchProgress,
    shouldStop?: IssueDraftBatchStopSignal,
  ): Promise<IssueDraftBatchResult> {
    const total = commands.length;
    const result: IssueDraftBatchResult = {
      created: [],
      failed: [],
      rateLimited: false,
      cancelled: false,
      skipped: 0,
    };
    for (const [index, command] of commands.entries()) {
      try {
        // 1 本ごとの通知は出さない。1 回のバッチで数十通届くのを避け、決着時に 1 通へまとめる。
        const { issue, opinion } = await this.single.execute(command, { notify: false });
        result.created.push({
          index,
          topic: command.topic,
          issueId: issue.id,
          error: null,
          opinion,
        });
        if (opinion.rateLimited) {
          // issue は作れたが意見マップで上限に当たった。この記事は成功として残したうえで、
          // 残りに着手しても同じく弾かれるだけなので打ち切る。
          result.rateLimited = true;
          result.skipped = total - index - 1;
          await onProgress?.(index + 1, total, snapshotOf(result));
          return result;
        }
      } catch (error) {
        if (isRateLimitError(error)) {
          // 上限に当たった回は打ち切る。着手しなかった残りは skipped として数える
          //（この 1 件も未着手扱い＝再実行できる状態のまま残す）。
          result.rateLimited = true;
          result.skipped = total - index;
          return result;
        }
        const message = error instanceof Error ? error.message : String(error);
        result.failed.push({
          index,
          topic: command.topic,
          issueId: null,
          error: message,
          opinion: null,
        });
      }
      await onProgress?.(index + 1, total, snapshotOf(result));
      if (await shouldStop?.()) {
        // 中止指示。この 1 件は作り終えているので成果として残し、残りには着手しない。
        result.cancelled = true;
        result.skipped = total - index - 1;
        return result;
      }
    }
    return result;
  }
}
