import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { GenerationJob } from "../../jobs/generationJob.ts";
import type { GenerationJobRepository } from "../../ports/generationJobRepository.ts";

/** 一覧に出す既定の件数（実行中と直近の履歴が一目で分かる程度）。 */
const DEFAULT_LIMIT = 30;

/**
 * 直近のバックグラウンド生成ジョブを取得するユースケース（一覧画面用）。
 */
@injectable()
export class GetGenerationJobs {
  constructor(
    @inject(TOKENS.GENERATION_JOB_REPOSITORY)
    private readonly repository: GenerationJobRepository,
  ) {}

  /**
   * 新しい順にジョブを取る。
   * @param limit - 最大件数。省略時は 30。
   * @returns 作成時刻の降順に並んだ {@link GenerationJob}。1 件も無ければ空配列。
   */
  async execute(limit: number = DEFAULT_LIMIT): Promise<GenerationJob[]> {
    return this.repository.findRecent(limit);
  }
}
