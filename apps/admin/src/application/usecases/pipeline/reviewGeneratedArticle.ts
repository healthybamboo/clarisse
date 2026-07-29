import { NodePosition } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { ArticleReviewSubject } from "../../ports/articleReviewer.ts";
import type { ArticleReviewerRegistry } from "../../ports/articleReviewerRegistry.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";
import type { UrlReachabilityChecker } from "../../ports/urlReachabilityChecker.ts";
import type { ArticleReview } from "../../review/articleReview.ts";
import { describeFailedChecks, runMechanicalChecks } from "../../review/mechanicalChecks.ts";
import { decideVerdict, scoreFromChecksOnly } from "../../review/reviewDecision.ts";
import { DEFAULT_AI_EFFORT, resolveEffort } from "../aiSettings/aiEffort.ts";
import { AiProvider } from "../aiSettings/aiProvider.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";
import { GetPipelineSettings } from "./getPipelineSettings.ts";

/** 採点が Anthropic 以外の設定でも動くよう、既定に使う Anthropic モデル。 */
const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5";

/**
 * 生成した記事を審査するユースケース。
 *
 * 二段構えにする。**見れば分かる欠陥は機械チェックで確実に落とし**（出典が無い・リンクが切れて
 * いる・立場が足りない）、読まないと分からないこと（事実の整合・因果の妥当性・中立性・読みやすさ）
 * だけを AI に採点させる。AI が使えないときは機械チェックだけで点を出すので、鍵が無くても運用は止まらない。
 */
@injectable()
export class ReviewGeneratedArticle {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly opinionMaps: OpinionMapRepository,
    @inject(TOKENS.URL_REACHABILITY_CHECKER) private readonly links: UrlReachabilityChecker,
    @inject(TOKENS.ARTICLE_REVIEWER_REGISTRY) private readonly registry: ArticleReviewerRegistry,
    @inject(TOKENS.GET_AI_SETTINGS) private readonly settings: GetAiSettings,
    @inject(GetPipelineSettings) private readonly pipeline: GetPipelineSettings,
  ) {}

  /**
   * 記事を審査して点数と判定を返す。
   * @param issueId - 審査する issue の ID。
   * @returns 審査結果（{@link ArticleReview}）。
   * @throws {Error} issue が見つからない場合。
   */
  async execute(issueId: string): Promise<ArticleReview> {
    const issue = await this.issues.findById(issueId);
    if (!issue) throw new Error(`イシューが見つかりません（id: ${issueId}）。`);

    const nodes = issue.causalMap.nodes;
    const focal = nodes.find((node) => node.position === NodePosition.Focal);
    const sources = nodes.flatMap((node) => node.sources);
    const stances =
      issue.focalEventId === null
        ? []
        : ((await this.opinionMaps.findByEvent(issue.focalEventId))[0]?.stances ?? []);

    const brokenSourceCount = await this.countBrokenLinks(sources.map((source) => source.url));
    const checks = runMechanicalChecks({
      sourceCount: sources.length,
      brokenSourceCount,
      causeCount: nodes.filter((node) => node.position === NodePosition.Cause).length,
      futureCount: nodes.filter((node) => node.position === NodePosition.Future).length,
      focalDescriptionLength: focal === undefined ? 0 : t(focal.description, "ja").trim().length,
      stanceCount: stances.length,
    });

    const scored = await this.score(issue, focal, sources, stances);
    const { passingScore } = await this.pipeline.execute();
    const failures = describeFailedChecks(checks);

    return {
      score: scored?.score ?? scoreFromChecksOnly(checks),
      verdict: decideVerdict(checks, scored?.score ?? scoreFromChecksOnly(checks), passingScore),
      checks,
      notes: [failures, scored?.notes ?? "AI 採点は行いませんでした（機械チェックのみ）"]
        .filter((part) => part.length > 0)
        .join("\n"),
    };
  }

  /**
   * 出典 URL のうち到達できないものを数える。
   *
   * 到達確認は外部への往復なので**並行**で行う。判定そのものは寛容側（404/410 だけを壊れた扱い）
   * なので、ボット遮断やペイウォールで生きた記事を弾くことはない。
   * @param urls - 確認する URL。
   * @returns 到達できなかった URL の数。
   */
  private async countBrokenLinks(urls: readonly string[]): Promise<number> {
    const results = await Promise.all(
      urls.map(async (url) =>
        url.trim().length === 0 ? false : await this.links.isReachable(url),
      ),
    );
    return results.filter((reachable) => !reachable).length;
  }

  /**
   * AI に採点させる。使える採点器が無ければ `null`（機械チェックだけで点を出す）。
   * @param issue - 対象の issue。
   * @param focal - 中心の事象ノード。無ければ `undefined`。
   * @param sources - 因果マップ全体の出典。
   * @param stances - 意見マップの立場。
   * @returns 点数と講評。採点器が無い・採点に失敗したなら `null`。
   */
  private async score(
    issue: Awaited<ReturnType<IssueRepository["findById"]>> & object,
    focal: { description: unknown } | undefined,
    sources: readonly { outlet: string; title: string; url: string }[],
    stances: readonly { oneLine: unknown }[],
  ): Promise<{ score: number; notes: string } | null> {
    const reviewer = await this.registry.find();
    if (!reviewer) return null;

    const { effective } = await this.settings.execute();
    const model =
      effective && effective.provider === AiProvider.Anthropic
        ? effective.model
        : DEFAULT_ANTHROPIC_MODEL;
    const subject: ArticleReviewSubject = {
      title: t(issue.title, "ja"),
      lead: t(issue.lead, "ja"),
      focal: focal === undefined ? "" : t(focal.description, "ja"),
      causes: issue.causalMap.nodes
        .filter((node) => node.position === NodePosition.Cause)
        .map((node) => `${t(node.title, "ja")}: ${t(node.description, "ja")}`),
      futures: issue.causalMap.nodes
        .filter((node) => node.position === NodePosition.Future)
        .map((node) => `${t(node.title, "ja")}: ${t(node.description, "ja")}`),
      sources: sources.map((source) => `${source.outlet} / ${source.title} / ${source.url}`),
      stances: stances.map((stance) => t(stance.oneLine, "ja")),
    };

    try {
      return await reviewer.review({
        model,
        effort: resolveEffort(AiProvider.Anthropic, model, effective?.effort ?? DEFAULT_AI_EFFORT),
        subject,
      });
    } catch {
      // 採点できなくても審査は続ける（機械チェックだけで判定する）。落とすと運用が止まる。
      return null;
    }
  }
}
