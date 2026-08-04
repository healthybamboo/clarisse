import {
  type Category,
  type Event,
  type Issue,
  NodePosition,
  type OpinionMap,
  PublishStatus,
} from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import {
  DeliveryState,
  type DeliveryStatus,
} from "../../../application/delivery/deliveryStatus.ts";
import { DeliveryPill } from "./components/DeliveryPill.tsx";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { ReaderPreviewLink } from "./components/ReaderPreviewLink.tsx";
import { StatusPill } from "./components/StatusPill.tsx";
import { CausalTab } from "./issueEditor/CausalTab.tsx";
import type { EditorGraph } from "./issueEditor/editorGraph.viewModel.ts";
import { MetaTab } from "./issueEditor/MetaTab.tsx";
import { OpinionTab } from "./issueEditor/OpinionTab.tsx";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/** エディタで開けるタブ。実データを持つものだけを列挙する。 */
export type IssueEditorTab = "meta" | "causal" | "opinion";

/**
 * Issue エディタに渡す表示情報。
 * @property issue - 編集対象の {@link Issue}。
 * @property graph - 焦点まわりのグラフ（{@link EditorGraph}。ノード木・エッジの描画元）。
 * @property categories - カテゴリ選択肢。
 * @property tab - 開いているタブ。
 * @property selectedNodeId - 因果マップタブで選択中のノード ID。
 * @property newNodeIds - ノード追加で採番する ID（UUID 文字列）。
 * @property newEdgeId - エッジ追加で採番する ID（UUID 文字列）。
 * @property canUploadImage - ヒーロー画像の入稿（R2）が使えるなら `true`。
 * @property canGenerateImage - ヒーロー画像の AI 生成が使えるなら `true`。
 * @property aiEnabled - AI（プロバイダ＋モデル）が使えるなら `true`。「AI で広げる」導線の出し分けに使う。
 * @property linkQuery - 「既存事象を検索してリンク」の検索語。検索していないなら `undefined`。
 * @property linkResults - 検索にヒットした既存事象（この地図に無いものだけ）。検索前は `undefined`。
 * @property delivery - この issue の配信状態（{@link DeliveryStatus}）。未取得なら `null` でバッジを出さない。
 * @property opinionMap - この issue の意見マップ（1 issue 1 マップ）。まだ無ければ `null`。
 * @property opinionDelivery - 意見マップの配信状態。未取得なら `null` でバッジを出さない。
 * @property newOpinionId - 意見マップ生成で採番する ID（UUID 文字列）。
 * @property opinionAiEnabled - Anthropic が使え、意見マップの AI 生成が可能なら `true`。
 * @property readerBaseUrl - reader（公開ページ）の基底 URL。未設定なら `null` でプレビュー導線を出さない。
 * @property flash - 直前の操作結果メッセージ。
 * @property error - 直前の失敗理由。
 */
export interface IssueEditorPageProps {
  issue: Issue;
  graph: EditorGraph;
  categories: readonly Category[];
  tab: IssueEditorTab;
  selectedNodeId?: string;
  newNodeIds: { cause: string; future: string };
  newEdgeId: string;
  canUploadImage: boolean;
  canGenerateImage: boolean;
  aiEnabled: boolean;
  linkQuery?: string;
  linkResults?: readonly Event[];
  delivery?: DeliveryStatus | null;
  opinionMap?: OpinionMap | null;
  opinionDelivery?: DeliveryStatus | null;
  newOpinionId?: string;
  opinionAiEnabled?: boolean;
  readerBaseUrl?: string | null;
  flash?: string;
  error?: string;
}

/**
 * Issue エディタ（メタ／因果マップ）。
 *
 * admin は静的 SSR でクライアント JS を出さないため、モックの「タブ」は URL（`?tab=`）で切り替える。
 * モックの意見マップ・記事・自動レビュー・プレビューは対応するリポジトリ/ユースケースが未実装なので
 * 準備中として非活性で並べる（押しても何も起きない導線を作らない）。
 * @param props - 表示情報（{@link IssueEditorPageProps}）。
 * @returns エディタの React 要素。
 */
export function IssueEditorPage({
  issue,
  graph,
  categories,
  tab,
  selectedNodeId,
  newNodeIds,
  newEdgeId,
  canUploadImage,
  canGenerateImage,
  aiEnabled,
  linkQuery,
  linkResults,
  delivery = null,
  opinionMap = null,
  opinionDelivery = null,
  newOpinionId = "",
  opinionAiEnabled = false,
  readerBaseUrl = null,
  flash,
  error,
}: IssueEditorPageProps) {
  const causes = graph.nodes.filter((n) => n.position === NodePosition.Cause).length;
  const futures = graph.nodes.filter((n) => n.position === NodePosition.Future).length;
  const category = categories.find((c) => c.id === issue.categoryId);
  // 未適用（＝編集が配信に載っていない）なら publish ボタンを目立たせ、適用済みなら控えめにする。
  const needsPublish = delivery === null || delivery.state !== DeliveryState.UpToDate;

  return (
    <>
      <PageHead
        title={t(issue.title, "ja") || t(issue.title, "en")}
        description={
          <span className={styles.metaLine}>
            <span>issues/{issue.slug.value}</span>
            <span>·</span>
            <span>{category ? t(category.name, "ja") : "カテゴリ未設定"}</span>
            <span>·</span>
            <span>
              原因{causes}件 · 未来{futures}件 · エッジ{graph.edges.length}本
            </span>
          </span>
        }
        actions={
          <>
            <StatusPill status={issue.status} />
            {delivery ? <DeliveryPill delivery={delivery} /> : null}
            {/* 配信済みだけ実ページへ飛ばす（配信前はリンク切れになるので出さない）。 */}
            <ReaderPreviewLink
              baseUrl={readerBaseUrl}
              slug={issue.slug.value}
              status={issue.status}
              className="btn"
            />
            {issue.status === PublishStatus.Published ? (
              <form method="post" action={`/issues/${issue.id}/publish`}>
                <button
                  className={needsPublish ? "btn btn--primary" : "btn"}
                  type="submit"
                  title={
                    needsPublish
                      ? "編集内容がまだ配信されていません。配信すると reader へ反映されます。"
                      : "すでに最新の内容が配信済みです。押すと同じ内容で上書き配信します。"
                  }
                >
                  {needsPublish ? "配信キャッシュへ publish" : "同じ内容で再配信"}
                </button>
              </form>
            ) : (
              // 未公開のうちは publish が必ず拒否される。押せる導線を置かず、下の「メタ」タブで
              // 公開状態を切り替える手順を示す（公開状態の遷移は publish の責務ではない）。
              <span className={styles.publishHint}>「メタ」タブで公開にすると配信できる</span>
            )}
          </>
        }
      />

      <FlashMessage flash={flash} error={error} />

      <div className="tabs">
        <a className={tab === "meta" ? "on" : undefined} href={`/issues/${issue.id}/edit?tab=meta`}>
          メタ
        </a>
        <a
          className={tab === "causal" ? "on" : undefined}
          href={`/issues/${issue.id}/edit?tab=causal`}
        >
          因果マップ
          <span className="count">
            {graph.nodes.length} ノード・{graph.edges.length} エッジ
          </span>
        </a>
        <a
          className={tab === "opinion" ? "on" : undefined}
          href={`/issues/${issue.id}/edit?tab=opinion`}
        >
          意見マップ
          <span className="count">{opinionMap ? "1 件" : "0 件"}</span>
        </a>
        <span className={styles.tabSoon}>
          記事<span className="count">準備中</span>
        </span>
      </div>

      {tab === "meta" ? (
        <MetaTab
          issue={issue}
          graph={graph}
          categories={categories}
          canUploadImage={canUploadImage}
          canGenerateImage={canGenerateImage}
        />
      ) : tab === "opinion" ? (
        <OpinionTab
          issue={issue}
          opinionMap={opinionMap}
          delivery={opinionDelivery}
          aiEnabled={opinionAiEnabled}
          newOpinionId={newOpinionId}
        />
      ) : (
        <CausalTab
          basePath={`/issues/${issue.id}`}
          graph={graph}
          selectedNodeId={selectedNodeId}
          newNodeIds={newNodeIds}
          newEdgeId={newEdgeId}
          aiEnabled={aiEnabled}
          linkQuery={linkQuery}
          linkResults={linkResults}
        />
      )}
    </>
  );
}
