import { type Category, type Event, type Issue, NodePosition } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { StatusPill } from "./components/StatusPill.tsx";
import { CausalTab } from "./issueEditor/CausalTab.tsx";
import type { EditorGraph } from "./issueEditor/editorGraph.viewModel.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 事象中心エディタに渡す表示情報。
 * @property focal - 中心に据えている {@link Event}。
 * @property graph - 焦点まわりのグラフ（{@link EditorGraph}）。
 * @property categories - 「issue として抜き出す」ときのカテゴリ選択肢。
 * @property focusedIssues - この事象を焦点にしている既存の {@link Issue}（無ければ空配列）。
 * @property newIssueId - 抜き出しで採番する Issue ID（UUID 文字列）。
 * @property selectedNodeId - インスペクタで開いているノード ID。未選択なら `undefined`。
 * @property newNodeIds - ノード追加で採番する ID（UUID 文字列）。
 * @property newEdgeId - エッジ追加で採番する ID（UUID 文字列）。
 * @property aiEnabled - AI（プロバイダ＋モデル）が使えるなら `true`。
 * @property linkQuery - 「既存事象を検索してリンク」の検索語。検索していないなら `undefined`。
 * @property linkResults - 検索にヒットした既存事象。検索前は `undefined`。
 * @property flash - 直前の操作結果メッセージ。
 * @property error - 直前の失敗理由。
 */
export interface EventEditorPageProps {
  focal: Event;
  graph: EditorGraph;
  categories: readonly Category[];
  focusedIssues: readonly Issue[];
  newIssueId: string;
  selectedNodeId?: string;
  newNodeIds: { cause: string; future: string };
  newEdgeId: string;
  aiEnabled: boolean;
  linkQuery?: string;
  linkResults?: readonly Event[];
  flash?: string;
  error?: string;
}

/**
 * 「issue として抜き出す」パネル（カテゴリを選んで下書きの Issue を起こす）。
 * @param props.focal - 中心の事象。
 * @param props.categories - カテゴリ選択肢。
 * @param props.focusedIssues - 既にこの事象を焦点にしている Issue。
 * @param props.newIssueId - 採番済みの Issue ID。
 * @returns 抜き出しパネルの React 要素。
 */
function ExtractPanel({
  focal,
  categories,
  focusedIssues,
  newIssueId,
}: {
  focal: Event;
  categories: readonly Category[];
  focusedIssues: readonly Issue[];
  newIssueId: string;
}) {
  return (
    <div className="panel">
      <div className="panel-h">
        <h2>issue として抜き出す</h2>
      </div>
      <div className="panel-b">
        <div className="hint">
          この事象を焦点にした<b>下書きのイシュー</b>を作ります。事象と因果リンクは共有なので、
          抜き出しても<b>この地図とは繋がったまま</b>（コピーも移動もしません）。下書きのうちは
          reader のトップには出ません。
        </div>
        {focusedIssues.length > 0 ? (
          <div className="hint">
            この事象は既にイシューになっています:{" "}
            {focusedIssues.map((issue) => (
              <a key={issue.id} href={`/issues/${issue.id}/edit?tab=causal`}>
                {issue.slug.value}
              </a>
            ))}
          </div>
        ) : null}
        {categories.length === 0 ? (
          <div className="hint">
            抜き出すにはカテゴリが必要です。<a href="/categories">カテゴリ</a>
            を先に登録してください。
          </div>
        ) : (
          <form method="post" action={`/events/${focal.id}/extract-issue`} className="frow">
            <input type="hidden" name="issueId" value={newIssueId} />
            <select className="select" name="categoryId" aria-label="カテゴリ">
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {t(category.name, "ja")}
                </option>
              ))}
            </select>
            <button className="btn btn--primary" type="submit">
              issue として抜き出す
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * 事象を中心にした編集画面（issue を作らない編集セッション）。
 *
 * イシュー編集の「因果マップ」タブをそのまま流用し、フォームの宛先だけ `/events/<id>` に差し替える。
 * ここでの編集は**共有の事象グラフそのもの**を直接触る（記事＝イシューはまだ無い）。記事にすると
 * 決めたら「issue として抜き出す」で下書きを起こす。
 * @param props - 表示情報（{@link EventEditorPageProps}）。
 * @returns 事象中心エディタの React 要素。
 */
export function EventEditorPage({
  focal,
  graph,
  categories,
  focusedIssues,
  newIssueId,
  selectedNodeId,
  newNodeIds,
  newEdgeId,
  aiEnabled,
  linkQuery,
  linkResults,
  flash,
  error,
}: EventEditorPageProps) {
  const causes = graph.nodes.filter((node) => node.position === NodePosition.Cause).length;
  const futures = graph.nodes.filter((node) => node.position === NodePosition.Future).length;

  return (
    <>
      <PageHead
        title={t(focal.title, "ja") || t(focal.title, "en")}
        description={
          <span className={styles.metaLine}>
            <span>events/{focal.slug.value}</span>
            <span>·</span>
            <span>
              原因{causes}件 · 未来{futures}件 · エッジ{graph.edges.length}本
            </span>
          </span>
        }
        actions={
          <>
            <StatusPill status={focal.status} />
            <span className={styles.publishHint}>まだ記事（イシュー）ではありません</span>
          </>
        }
      />

      <FlashMessage flash={flash} error={error} />

      <div className="panel">
        <div className="panel-b hint">
          ここは<b>事象を中心にした編集</b>です。原因・未来を足したり、既存の事象をリンクしたり、 AI
          で広げたりできますが、<b>イシュー（記事）はまだ作られていません</b>。編集した内容は
          共有の因果グラフに保存され、この事象を焦点にするどのイシューからも見えます。
        </div>
      </div>

      <ExtractPanel
        focal={focal}
        categories={categories}
        focusedIssues={focusedIssues}
        newIssueId={newIssueId}
      />

      <CausalTab
        basePath={`/events/${focal.id}`}
        graph={graph}
        selectedNodeId={selectedNodeId}
        newNodeIds={newNodeIds}
        newEdgeId={newEdgeId}
        aiEnabled={aiEnabled}
        linkQuery={linkQuery}
        linkResults={linkResults}
      />
    </>
  );
}
