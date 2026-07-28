import { PublishStatus } from "@clarisse/domain";
import { readerIssueUrl } from "../readerUrl.ts";

/**
 * 公開ページ（reader）へのプレビューリンクに渡す情報。
 * @property baseUrl - reader の基底 URL（`READER_BASE_URL` 由来）。未設定なら `null`。
 * @property slug - イシューの slug。
 * @property status - イシューの公開状態。配信済み（{@link PublishStatus.Published}）のときだけリンクを出す。
 * @property className - リンクに当てるグローバルクラス。既定は `btn btn--sm`。
 */
export interface ReaderPreviewLinkProps {
  baseUrl: string | null;
  slug: string;
  status: PublishStatus;
  className?: string;
}

/**
 * 配信済みイシューの公開ページを別タブで開くリンク。
 *
 * 配信前（下書き・取り下げ済み）や reader の基底 URL が未設定のときは何も描画しない
 * （リンク切れを見せない）。admin は静的 SSR なので素の `<a>` だけを出す。
 * @param props - 表示情報（{@link ReaderPreviewLinkProps}）。
 * @returns リンクの React 要素。出せる条件を満たさなければ `null`。
 */
export function ReaderPreviewLink({
  baseUrl,
  slug,
  status,
  className = "btn btn--sm",
}: ReaderPreviewLinkProps) {
  if (status !== PublishStatus.Published) return null;
  const href = readerIssueUrl(baseUrl, slug);
  if (href === null) return null;
  return (
    <a className={className} href={href} target="_blank" rel="noreferrer">
      公開ページ ↗
    </a>
  );
}
