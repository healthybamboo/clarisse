// v_topic_card 行 → 記事カードのビューモデルへの解決（home / list で共用）。i18n をサーバ解決する。
import type { schema } from "@clarisse/db";
import { ImageProvenance } from "@clarisse/domain";
import type { Locale } from "@clarisse/i18n";
import { t } from "@clarisse/i18n";
import { formatPublishedDate } from "../../lib/publishedDate";
import { resolveHeroImageUrl } from "./heroImage.resolve";
import type { TopicCardView } from "./home.viewModel";

/**
 * `v_topic_card` の行を指定ロケールで記事カードのビューモデルへ解決する。
 * @param row - `v_topic_card` の行。
 * @param locale - 解決するロケール。
 * @returns 解決済みの {@link TopicCardView}。
 */
export function resolveTopicCard(row: schema.VTopicCardRow, locale: Locale): TopicCardView {
  const heroImageUrl = resolveHeroImageUrl(
    row.heroImageUrl,
    row.heroImageCreditOutlet,
    row.heroImageCreditUrl,
  );
  return {
    topicId: row.topicId,
    slug: row.slug,
    title: t(row.title, locale),
    categoryId: row.categoryId,
    categoryName: t(row.categoryName, locale),
    categoryColorToken: row.categoryColorToken,
    heroImageUrl,
    // 出さない画像に「AI生成画像」と添えても指すものが無い（落ちた行は代替ビジュアルになる）。
    heroImageAiGenerated:
      heroImageUrl !== null && row.heroImageProvenance === ImageProvenance.AiGenerated,
    isBreaking: row.isBreaking === 1,
    publishedAt: row.publishedAt,
    publishedAtLabel: formatPublishedDate(row.publishedAt, locale),
  };
}
