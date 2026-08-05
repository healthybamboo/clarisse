import { type Category, PublishStatus, type Region } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import { GenerationJobKind } from "../../jobs/generationJobKind.ts";
import { isRateLimitError } from "../../jobs/rateLimit.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { TrendRegion } from "../../ports/trendDiscoverer.ts";
import { distributeArticleQuota } from "../../schedule/articleQuota.ts";
import { assignRegions, rotationOf } from "../../schedule/regionRotation.ts";
import { GetCategories } from "../category/getCategories.ts";
import { EnqueueGenerationJob } from "../generationJob/enqueueGenerationJob.ts";
import { DiscoverTrends } from "../issue/discoverTrends.ts";
import { GetIssues } from "../issue/getIssues.ts";
import type { IssueGenerationCommand } from "../issue/issueGenerationCommand.ts";
import { mergeTrendDiscardReports, type TrendDiscardReport } from "../issue/trendDiscardReport.ts";
import { GetRegions } from "../region/getRegions.ts";

/** 定期生成で作る因果ノードの数（原因・未来それぞれ）。画面の既定値と揃える。 */
const NODE_COUNT = 3;

/**
 * 1 回のバッチ投入の結果。
 * @property jobId - 積んだ生成ジョブの ID。1 件も積まなかったなら `null`。
 * @property queued - 積んだ主題の数（＝これから作られる下書きの上限）。
 * @property categories - 実際に主題を拾えたカテゴリ数。
 * @property attempted - トレンド取得を試したカテゴリ数（割当本数が 1 以上のもの）。**0 なら公開中の
 *   カテゴリが無い**——AI の問題ではないので、そう言い切れるように持つ。
 * @property returned - AI が返した生の候補の合計（鮮度で落とす前）。
 * @property sources - 検索が拾った実在ソースの合計。把握できない経路しか使わなかったなら `null`。
 * @property regions - この回で回った地域の数。**0 なら地域が 1 件も登録されていない**（＝国を
 *   限定せず国際ニュースだけを拾った）。日本のニュースが出ない原因がここなら記録から分かる。
 * @property duplicates - すでにある記事・この回の他カテゴリと重なるとして落とした候補の数。
 * @property discarded - 鮮度で落とした候補の内訳（{@link TrendDiscardReport}）。**1 本も積めなかった
 *   回の原因**（書式違いで日付が読めない / 本当に古い話題しか無い）を記録から切り分けるために持つ。
 * @property failures - カテゴリごとのトレンド取得の失敗（「カテゴリ名: 理由」）。**画面に出すために持つ**
 *   ——ログにだけ書くと「起動したのに 0 件」の理由が運用者から見えない。
 * @property rateLimited - トレンド取得の途中でレート上限に当たって打ち切ったなら `true`。
 */
export interface ScheduledBatchResult {
  jobId: string | null;
  queued: number;
  categories: number;
  attempted: number;
  returned: number;
  sources: number | null;
  regions: number;
  duplicates: number;
  rateLimited: boolean;
  discarded: TrendDiscardReport;
  failures: string[];
}

/**
 * トレンドを各カテゴリで拾い、まとめて 1 本のバックグラウンド生成ジョブに積むユースケース。
 *
 * 定期生成の中身。**新しい実行機構は持たない**——積むところまでが仕事で、実際の生成は既存の
 * ジョブ基盤（{@link EnqueueGenerationJob} →`InProcessGenerationJobQueue` →`RunGenerationJob`）が
 * 直列に処理する。1 回ぶんを **1 ジョブ**にまとめるので、完了通知も 1 通になる（何本できたかと
 * 記事の一覧がまとまって届く）。
 *
 * カテゴリごとに割当本数（{@link distributeArticleQuota}）を決め、その本数だけ**そのカテゴリの
 * 分野に絞って**トレンドを拾う。トレンド取得が**レート上限**（{@link isRateLimitError}）に当たった
 * 時点で以降のカテゴリは諦め、**そこまでに拾えたぶんだけを積む**（全部を捨てない・無駄な呼び出しを
 * 続けない）。上限以外の失敗はそのカテゴリだけ飛ばして続ける。
 */
@injectable()
export class RunScheduledBatchGeneration {
  constructor(
    @inject(GetCategories) private readonly categories: GetCategories,
    @inject(GetRegions) private readonly regions: GetRegions,
    @inject(GetIssues) private readonly issues: GetIssues,
    @inject(DiscoverTrends) private readonly trends: DiscoverTrends,
    @inject(EnqueueGenerationJob) private readonly enqueue: EnqueueGenerationJob,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * 目標本数ぶんの生成をカテゴリ横断で積む。
   * @param targetCount - この回で作りたい記事の本数。
   * @param triggeredAtIso - この回の予定時刻（ISO 8601 UTC）。ジョブの表示名に使う。
   * @returns 投入結果（{@link ScheduledBatchResult}）。
   * @throws {Error} 使える AI プロバイダが無い場合（トレンド取得が投げる例外をそのまま伝える）。
   */
  async execute(targetCount: number, triggeredAtIso: string): Promise<ScheduledBatchResult> {
    const categories = (await this.categories.execute()).filter(
      (category) => category.status === PublishStatus.Published,
    );
    const quota = distributeArticleQuota(targetCount, categories.length);
    // 地域は登録されているぶんだけ回す。1 件も無ければ地域を指定しない（＝これまでどおり国際）。
    const regions = await this.regions.execute();
    const regionOf = assignRegions(categories.length, regions.length, rotationOf(triggeredAtIso));
    // すでにある記事の見出しを重複判定の材料にする。これが無いと、同じ出来事を毎回作り直す。
    const existing = (await this.issues.execute()).map((issue) => t(issue.title, "ja"));

    const commands: IssueGenerationCommand[] = [];
    let covered = 0;
    let attempted = 0;
    let returned = 0;
    // 検索の出典数は経路によっては観測できない（不明）。1 つでも観測できたカテゴリがあれば合算し、
    // 全部が不明なら `null` のままにする——0 件（＝検索が空）と不明を混同させないため。
    let sources: number | null = null;
    let rateLimited = false;
    // 鮮度で落とした内訳をカテゴリ横断で合算する（0 件だった回の原因を記録に残すため）。
    let discarded: TrendDiscardReport = { total: 0, undated: 0, stale: 0, samples: [] };
    // 失敗は握りつぶさず持ち帰る。全カテゴリで失敗すると 0 件になるが、ログにしか書かないと
    // 画面には「対象なし」としか出ず、原因が運用者から見えない。
    const failures: string[] = [];
    // 重複判定の材料。既存記事から始め、この回で採った主題を足していく（カテゴリ間の重なりも防ぐ）。
    const seen: string[] = [...existing];
    let duplicates = 0;

    for (const [index, category] of categories.entries()) {
      const count = quota[index] ?? 0;
      if (count === 0) continue;
      attempted += 1;
      try {
        // 除外リストはその時点の写しを渡す（同じ配列を渡すと、呼び出し先が見る内容が後から増える）。
        const found = await this.collect(category, count, this.regionAt(regions, regionOf[index]), [
          ...seen,
        ]);
        commands.push(...found.commands);
        for (const command of found.commands) seen.push(command.topic);
        duplicates += found.duplicates;
        discarded = mergeTrendDiscardReports(discarded, found.discarded);
        returned += found.returned;
        if (found.sourceCount !== null) sources = (sources ?? 0) + found.sourceCount;
        if (found.commands.length > 0) covered += 1;
      } catch (error) {
        if (isRateLimitError(error)) {
          rateLimited = true;
          break;
        }
        // 1 カテゴリの失敗で回ごと落とさない（他のカテゴリぶんは作れる）。
        const reason = error instanceof Error ? error.message : String(error);
        failures.push(`${t(category.name, "ja")}: ${reason}`);
        console.warn(`[schedule] トレンド取得に失敗しました (${category.name.en}):`, reason);
      }
    }

    const stats = {
      categories: covered,
      attempted,
      returned,
      sources,
      regions: regions.length,
      duplicates,
      rateLimited,
      discarded,
    };
    if (commands.length === 0) {
      return { jobId: null, queued: 0, ...stats, failures };
    }
    const job = await this.enqueue.execute({
      id: this.ids.next(),
      label: this.labelOf(triggeredAtIso, covered, commands.length),
      params: { kind: GenerationJobKind.IssueDrafts, commands },
    });
    return { jobId: job.id, queued: commands.length, ...stats, failures };
  }

  /**
   * 1 カテゴリぶんの主題を拾って生成条件に直す。
   *
   * カテゴリは**そのカテゴリに絞って拾った以上その分野で確定**なので、AI が候補ごとに付けた分類
   * （{@link DiscoverTrends} が解決する `categoryId`）ではなく、走査中のカテゴリを割り当てる。
   * こうすると 1 回の定期生成が必ずカテゴリ横断になり、「全部が同じカテゴリ（速報）になる」ことが
   * 構造的に起こらない。AI の分類は照合に失敗すると未選択になり得るので、ここでは使わない。
   * 地域も同じく**この呼び出しで確定**する。地域を渡さないと検索は英語圏の世界ニュースに偏り、
   * 国内ニュースが一切出てこない。
   * @param category - 対象カテゴリ。
   * @param count - 拾いたい本数。
   * @param region - 探す国/地域（{@link TrendRegion}）。`null` なら限定しない。
   * @param seen - すでに扱っている主題（重複として落とす材料）。
   * @returns 生成条件（多く返ってきても `count` で切る）と、この 1 カテゴリぶんの取得実績
   *   （鮮度で落とした内訳・重複で落とした数・AI の生候補数・検索の出典数）。
   * @throws {Error} トレンド取得に失敗した場合。
   */
  private async collect(
    category: Category,
    count: number,
    region: TrendRegion | null,
    seen: readonly string[],
  ): Promise<{
    commands: IssueGenerationCommand[];
    discarded: TrendDiscardReport;
    duplicates: number;
    returned: number;
    sourceCount: number | null;
  }> {
    const outcome = await this.trends.execute({
      count,
      focus: category.name.en,
      region,
      exclude: seen,
    });
    return {
      commands: outcome.trends.slice(0, count).map((candidate) => ({
        id: this.ids.next(),
        categoryId: category.id,
        topic: candidate.headline,
        context: candidate.summary,
        causeCount: NODE_COUNT,
        futureCount: NODE_COUNT,
      })),
      discarded: outcome.discarded,
      duplicates: outcome.duplicates,
      returned: outcome.returned,
      sourceCount: outcome.sourceCount,
    };
  }

  /**
   * 割り当てられた添字の地域を、トレンド取得に渡す形へ直す。
   * @param regions - 登録されている地域。
   * @param index - {@link assignRegions} が割り当てた添字（未割り当てなら `undefined`）。
   * @returns 渡す地域（{@link TrendRegion}）。地域が無い・添字が範囲外なら `null`。
   */
  private regionAt(regions: readonly Region[], index: number | undefined): TrendRegion | null {
    if (index === undefined) return null;
    const region = regions[index];
    return region ? { code: region.code, name: t(region.name, "en") } : null;
  }

  /**
   * ジョブ一覧・通知に出す表示名を組み立てる。
   * @param triggeredAtIso - この回の予定時刻（ISO 8601 UTC）。
   * @param categories - 主題を拾えたカテゴリ数。
   * @param queued - 積んだ主題の数。
   * @returns 1 行の表示名。
   */
  private labelOf(triggeredAtIso: string, categories: number, queued: number): string {
    const at = triggeredAtIso.slice(0, 16).replace("T", " ");
    return `定期生成 ${at} UTC（${categories} カテゴリ / ${queued} 本）`;
  }
}
