import { PublishStatus } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { CategoryRepository } from "../../ports/categoryRepository.ts";
import type { Clock } from "../../ports/clock.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { PageViewSource } from "../../ports/pageViewSource.ts";
import type { RankingPublisher } from "../../ports/rankingPublisher.ts";
import { articleSlugOf } from "./articlePath.ts";
import type { RankedTopic } from "./rankedTopic.ts";

/** ランキングに載せる件数。reader の表示上限（10 件）に合わせる。 */
const RANKING_SIZE = 10;
/** 集計する期間（日数）。短すぎると票が割れ、長すぎると「いま」でなくなる。 */
const WINDOW_DAYS = 7;
/** 計測から取るパス数の上限。記事以外のパスも混ざるので表示件数より多めに取る。 */
const FETCH_LIMIT = 200;

/**
 * ランキング更新 1 回ぶんの結果。
 * @property published - 配信した順位の件数。
 * @property paths - 計測が返したパスの総数（記事以外も含む）。**0 なら計測がまだ溜まっていない**。
 * @property matched - 記事に解決できたパスの数。
 * @property windowDays - 集計した期間（日数）。
 * @property host - 集計対象に絞ったホスト。`null` なら絞れていない（**本番と staging の閲覧が
 *   混ざりうる**ので、記録から気づけるように持つ）。
 */
export interface RankingRefreshResult {
  published: number;
  paths: number;
  matched: number;
  windowDays: number;
  host: string | null;
}

/**
 * 実際の閲覧実績から「いま読まれている」を作り直すユースケース。
 *
 * 直近 {@link WINDOW_DAYS} 日のパス別 PV を計測から取り、`/issues/<slug>` を**公開中の記事**に
 * 解決して上位を配信キャッシュへ総入れ替えする。並びは計測アダプタが PV 降順で返す。
 *
 * 集計は **`READER_BASE_URL` のホストに限る**。計測サイトが本番と staging をまとめて覆っている
 * ことがあり、絞らないと本番の順位が動作確認の閲覧で埋まる。
 *
 * **実績が 0 件でも配信は消さない**。計測を繋いだ直後やビーコンが落ちている間にランキングを
 * 空にすると、reader 側は「新着で埋める」フォールバックに落ちて、読者からは順位が消えたように
 * 見える。数字が取れないときは前回の順位を残す方が害が少ない。
 */
@injectable()
export class RefreshRanking {
  constructor(
    @inject(TOKENS.PAGE_VIEW_SOURCE) private readonly pageViews: PageViewSource,
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(TOKENS.CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
    @inject(TOKENS.RANKING_PUBLISHER) private readonly publisher: RankingPublisher,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
    @inject(TOKENS.READER_BASE_URL) private readonly readerBaseUrl: string | null,
  ) {}

  /**
   * 閲覧実績からランキングを作り直して配信する。
   * @returns 更新の結果（{@link RankingRefreshResult}）。
   * @throws {Error} 計測 API の呼び出し、または配信に失敗した場合。
   */
  async execute(): Promise<RankingRefreshResult> {
    const untilIso = this.clock.nowIso();
    const sinceIso = new Date(
      new Date(untilIso).getTime() - WINDOW_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString();

    // 自分の配信先ホストだけを数える。1 つの計測サイトが本番と staging を覆っていることがあり、
    // 絞らないと本番の順位に staging の動作確認が混ざる。
    const host = this.readerHost();
    const paths = await this.pageViews.topPaths({ sinceIso, untilIso, limit: FETCH_LIMIT, host });
    const [issues, categories] = await Promise.all([
      this.issues.findAll(),
      this.categories.findAll(),
    ]);
    // 公開中の記事だけを対象にする。取り下げた記事が順位に残ると、押しても読めない導線になる。
    const bySlug = new Map(
      issues
        .filter((issue) => issue.status === PublishStatus.Published)
        .map((issue) => [issue.slug.value, issue]),
    );
    const categoryNames = new Map(categories.map((category) => [category.id, category.name]));

    const entries: RankedTopic[] = [];
    // 並びは計測アダプタも PV 降順で返すが、ここでも並べ直す。順位そのものがこのユースケースの
    // 成果物なので、「どの実装を挿しても正しい順になる」を外部の約束に委ねない。
    const ordered = [...paths].sort((a, b) => b.views - a.views || b.visits - a.visits);
    for (const row of ordered) {
      if (entries.length >= RANKING_SIZE) break;
      const slug = articleSlugOf(row.path);
      if (slug === null) continue;
      const issue = bySlug.get(slug);
      if (!issue) continue;
      entries.push({
        topicId: issue.id,
        rank: entries.length + 1,
        title: issue.title,
        sourceName: categoryNames.get(issue.categoryId) ?? null,
        views: row.views,
      });
    }

    const matched = entries.length;
    // 1 件も解決できなかった回は「前回の順位を残す」。詳細は クラス doc。
    if (matched > 0) {
      await this.publisher.replace(entries);
    }
    return { published: matched, paths: paths.length, matched, windowDays: WINDOW_DAYS, host };
  }

  /**
   * 集計対象のホスト名を reader の基底 URL から導く。
   * @returns ホスト名。基底 URL が未設定・URL として読めなければ `null`（＝ホストで絞らない）。
   */
  private readerHost(): string | null {
    if (this.readerBaseUrl === null) return null;
    try {
      return new URL(this.readerBaseUrl).hostname;
    } catch {
      return null;
    }
  }
}
