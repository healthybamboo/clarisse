import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { Clock } from "../../ports/clock.ts";
import type { TrendCandidate, TrendRegion } from "../../ports/trendDiscoverer.ts";
import type { TrendDiscovererRegistry } from "../../ports/trendDiscovererRegistry.ts";
import { resolveEffort } from "../aiSettings/aiEffort.ts";
import { AiProvider } from "../aiSettings/aiProvider.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";
import { GetCategories } from "../category/getCategories.ts";
import { matchCategoryName } from "../category/matchCategoryName.ts";
import { isDuplicateOfAny } from "./topicSimilarity.ts";
import { buildTrendDiscardReport, type TrendDiscardReport } from "./trendDiscardReport.ts";
import { isRecentTrend, TREND_RECENCY_DAYS } from "./trendRecency.ts";

/** 一度に拾うトレンド候補の既定数（編集者が画面で選ぶぶん）。 */
const DISCOVER_COUNT = 6;

/**
 * トレンド発見の絞り込み条件（すべて任意）。
 * @property count - 拾う候補数の目安。未指定なら既定数。
 * @property focus - 探す分野の手掛かり（カテゴリの表示名など）。未指定なら分野を限定しない。
 * @property withinDays - 中心に据えてよい新しさ（日数）。未指定なら {@link TREND_RECENCY_DAYS}。
 * @property region - 探す国/地域（{@link TrendRegion}）。未指定・`null` なら国を限定せず国際ニュースを拾う。
 * @property exclude - すでに扱っている主題（重複を避けるために除外する見出し）。未指定なら除外しない。
 */
export interface TrendDiscoveryQuery {
  count?: number;
  focus?: string | null;
  withinDays?: number;
  region?: TrendRegion | null;
  exclude?: readonly string[];
}

/**
 * 発見したトレンド候補 1 件（カテゴリを登録済みカテゴリの ID に解決済み）。
 * @property headline - 主題の見出し（生成の topic に渡す）。
 * @property summary - 要点（生成の context に渡す）。
 * @property occurredOn - その出来事の日（`YYYY-MM-DD`）。画面に出して鮮度を確かめられるようにする。
 * @property categoryId - AI が分類したカテゴリの ID。AI の返した名前が登録済みカテゴリと
 *   一致しなかった・分類できなかったなら `null`（＝未選択。既定カテゴリへは寄せない）。
 */
export interface DiscoveredTrend {
  headline: string;
  summary: string;
  occurredOn: string | null;
  categoryId: string | null;
}

/**
 * トレンド取得 1 回ぶんの結果。
 *
 * 採用ぶんだけでなく**手前の各段が何を返したか**（検索の出典数・AI の生候補数）も持ち帰る。
 * 0 件で終わった回の原因が「検索が空」「AI が候補なしと判断」「鮮度で全部落ちた」のどれなのかを、
 * 記録だけで切り分けられるようにするため。
 * @property trends - 採用した候補（{@link DiscoveredTrend}）。
 * @property returned - AI が返した生の候補数（鮮度で落とす前）。
 * @property sourceCount - 検索が拾った実在ソースの数。把握できない経路なら `null`（＝不明）。
 * @property discarded - 鮮度で落とした内訳（{@link TrendDiscardReport}）。
 * @property duplicates - 重複として落とした候補の数（{@link isDuplicateOfAny}）。
 * @property withinDays - 適用した期間（日数）。文言の組み立てに使う。
 */
export interface TrendDiscoveryOutcome {
  trends: DiscoveredTrend[];
  returned: number;
  sourceCount: number | null;
  discarded: TrendDiscardReport;
  duplicates: number;
  withinDays: number;
}

/** プロバイダの表示名（未対応エラーの文言に使う）。 */
const PROVIDER_LABEL: Readonly<Record<AiProvider, string>> = {
  [AiProvider.Anthropic]: "Anthropic",
  [AiProvider.OpenAI]: "OpenAI",
  [AiProvider.Gemini]: "Gemini",
};

/**
 * いま話題のニュース主題を Web 検索で拾うユースケース（トレンドから作る導線の入口）。
 *
 * 取得は**設定の実効プロバイダ**の Web 検索で行う（OpenAI = Responses の web_search、Anthropic =
 * web_search）。Web 検索に未対応のプロバイダ（現状 Gemini）や鍵未設定なら、その旨のエラーを返す。
 * 編集者はここで得た候補から 1 つ選んで、通常の生成へ渡す。
 *
 * カテゴリは AI に分類させる。**登録済みカテゴリの表示名だけを選択肢として見せ**、返ってきた名前を
 * {@link matchCategoryName} で照合して ID に直す（一致しなければ `null` ＝未選択）。画面側で
 * 「先頭の選択肢（＝速報）に全部当たる」のを防ぐのがねらい。
 */
@injectable()
export class DiscoverTrends {
  constructor(
    @inject(TOKENS.TREND_DISCOVERER_REGISTRY) private readonly registry: TrendDiscovererRegistry,
    @inject(TOKENS.GET_AI_SETTINGS) private readonly settings: GetAiSettings,
    @inject(GetCategories) private readonly categories: GetCategories,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * いま話題の主題候補を拾う。
   *
   * 件数と分野を絞れる（定期生成はカテゴリごとに必要な本数だけ拾うために使う）。
   * @param query - 絞り込み条件（{@link TrendDiscoveryQuery}）。省略時は分野を限定せず既定件数。
   * @returns 採用した候補と、鮮度で落とした内訳（{@link TrendDiscoveryOutcome}）。
   * @throws {Error} 使える AI プロバイダが無い・そのプロバイダが Web 検索に未対応の場合。
   */
  async execute(query: TrendDiscoveryQuery = {}): Promise<TrendDiscoveryOutcome> {
    const { effective } = await this.settings.execute();
    if (!effective) {
      throw new Error("使える AI プロバイダがありません（API キーが未設定です）。");
    }
    const discoverer = await this.registry.find(effective.provider);
    if (!discoverer) {
      throw new Error(
        `${PROVIDER_LABEL[effective.provider]} はトレンド取得（Web 検索）に未対応です。` +
          "設定で OpenAI か Anthropic を選んでください。",
      );
    }
    const categories = await this.categories.execute();
    const asOfIso = this.clock.nowIso();
    const withinDays = query.withinDays ?? TREND_RECENCY_DAYS;
    const discovery = await discoverer.discover({
      model: effective.model,
      effort: resolveEffort(effective.provider, effective.model, effective.effort),
      count: query.count ?? DISCOVER_COUNT,
      focus: query.focus ?? null,
      asOfIso,
      withinDays,
      // 選択肢は EN 表示名（プロンプトが英語なので揃える）。照合は EN/JA/slug のどれでも通る。
      categories: categories.map((category) => t(category.name, "en")),
      region: query.region ?? null,
    });
    // 期間はプロンプトでも指示しているが、**モデルの申告を信じずここでも落とす**。古い出来事を
    // 中心に据えた記事は「いまの話」にならないので、通してしまうと後段では取り返せない。
    // 重複も同じ理由でここで落とす。1 回の検索でも同じ出来事を別の言い回しで並べてくることがあり、
    // 呼び出し側が渡した「すでに扱っている主題」とも突き合わせる。
    const kept: TrendCandidate[] = [];
    const discarded: (string | null)[] = [];
    const seen: string[] = [...(query.exclude ?? [])];
    let duplicates = 0;
    for (const candidate of discovery.candidates) {
      if (!isRecentTrend(candidate.occurredOn, asOfIso, withinDays)) {
        discarded.push(candidate.occurredOn);
        continue;
      }
      if (isDuplicateOfAny(candidate.headline, seen)) {
        duplicates += 1;
        continue;
      }
      seen.push(candidate.headline);
      kept.push(candidate);
    }

    return {
      trends: kept.map((candidate) => ({
        headline: candidate.headline,
        summary: candidate.summary,
        occurredOn: candidate.occurredOn,
        categoryId: matchCategoryName(categories, candidate.category)?.id ?? null,
      })),
      // 手前の段の実績をそのまま持ち帰る。0 件になった回の原因を記録だけで切り分けるため。
      returned: discovery.candidates.length,
      sourceCount: discovery.sourceCount,
      discarded: buildTrendDiscardReport(discarded),
      duplicates,
      withinDays,
    };
  }
}
