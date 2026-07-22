import type { PublishStatus } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";

/**
 * Issue のメタ（因果マップ以外）だけを更新する検証済みコマンド。
 *
 * エディタの「メタ」タブに 1:1 で対応する。因果マップはこのコマンドでは触らない。
 * @property id - 更新対象の Issue ID。
 * @property slug - URL slug（許可形の検証は VO `Slug` が担う）。
 * @property categoryId - カテゴリ ID。
 * @property title - 見出し（{@link I18nText}）。
 * @property lead - リード文（{@link I18nText}）。
 * @property status - 公開状態（{@link PublishStatus}）。
 * @property publishedAt - 公開時刻（ISO 8601 UTC）。未公開なら `null`。
 */
export interface IssueMetaCommand {
  id: string;
  slug: string;
  categoryId: string;
  title: I18nText;
  lead: I18nText;
  status: PublishStatus;
  publishedAt: string | null;
}
