import type { AuthoredIssue, Category, Mapper, PublishPayload } from "@clarisse/domain";
import { authoredIssueToIssueMapper } from "./authoredIssueToIssueMapper";

/**
 * {@link AuthoredIssue} 群 → {@link PublishPayload}（T = PublishPayload）。
 *
 * 各イシューを {@link AuthoredIssueToIssueMapper} で配信ドメインへ写し、カテゴリを id 単位で重複排除する。
 */
export class PublishPayloadMapper implements Mapper<AuthoredIssue[], PublishPayload> {
  /**
   * authored issue 群を publish ペイロードへ組み立てる。
   * @param authored - admin の authored issue。
   * @returns カテゴリ（重複排除済み）と配信イシュー。
   */
  map(authored: AuthoredIssue[]): PublishPayload {
    const categories = new Map<string, Category>();
    for (const it of authored) {
      const id = `cat-${it.category}`;
      if (!categories.has(id)) {
        categories.set(id, { id, slug: it.category, name: { en: it.category, ja: it.category } });
      }
    }
    return {
      categories: [...categories.values()],
      issues: authored.map((it) => authoredIssueToIssueMapper.map(it)),
    };
  }
}

/**
 * ステートレスな共有インスタンス。
 */
export const publishPayloadMapper = new PublishPayloadMapper();
