import { EpistemicLabel, type Event, type Issue, NodePosition } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import {
  EPISTEMIC_LABEL_LABELS,
  epistemicTagClass,
  NODE_POSITION_LABELS,
} from "../domainLabels.ts";
import type { EditorGraph, EditorNode } from "./editorGraph.viewModel.ts";
import { NodeInspector } from "./NodeInspector.tsx";

/**
 * 「因果マップ」タブに渡す表示情報。
 * @property issue - 編集中の {@link Issue}。
 * @property selectedNodeId - インスペクタで開いているノード ID。未選択なら `undefined`。
 * @property newNodeIds - 「原因/未来を追加」で採番するノード ID（UUID 文字列）。
 * @property newEdgeId - 「エッジを追加」で採番するエッジ ID（UUID 文字列）。
 * @property aiEnabled - AI が使えるなら `true`。「AI で広げる」ボタンの出し分けに使う。
 * @property linkQuery - 「既存事象を検索してリンク」の検索語。検索していないなら `undefined`。
 * @property linkResults - 検索にヒットした既存事象（この地図に無いもの）。検索前は `undefined`。
 */
export interface CausalTabProps {
  issue: Issue;
  graph: EditorGraph;
  selectedNodeId?: string;
  newNodeIds: { cause: string; future: string };
  newEdgeId: string;
  aiEnabled: boolean;
  linkQuery?: string;
  linkResults?: readonly Event[];
}

/**
 * 同じ位置づけのノードを親子（入れ子）で並べる。
 * @param nodes - その位置づけのノード群。
 * @param parentId - 親 ID。最上位は `null`。
 * @returns 表示順に並べた子ノード。
 */
function childrenOf(nodes: readonly EditorNode[], parentId: string | null): EditorNode[] {
  const ids = new Set(nodes.map((n) => n.id));
  return nodes
    .filter((n) =>
      parentId === null ? n.parentId === null || !ids.has(n.parentId) : n.parentId === parentId,
    )
    .sort((a, b) => a.order - b.order);
}

/**
 * ノード 1 件のカード（クリックでインスペクタに開く）。
 * @param props.issue - 編集中の Issue（リンク先の組み立てに使う）。
 * @param props.node - 表示するノード。
 * @param props.selected - 選択中なら `true`。
 * @param props.childCount - 子ノード数。
 * @returns ノードカードの React 要素。
 */
function NodeCard({
  issue,
  node,
  selected,
  childCount,
}: {
  issue: Issue;
  node: EditorNode;
  selected: boolean;
  childCount: number;
}) {
  const tone = node.position === NodePosition.Cause ? "cause" : "future";
  return (
    <a
      className={`ncard ${tone}${selected ? " sel" : ""}`}
      href={`/issues/${issue.id}/edit?tab=causal&node=${node.id}`}
      aria-current={selected ? "true" : undefined}
    >
      <div className="nb">
        <div className="r1">
          <span className={`tag ${epistemicTagClass(node.label, node.position)}`}>
            {EPISTEMIC_LABEL_LABELS[node.label]}
          </span>
          <span className="tt">{t(node.title, "ja")}</span>
        </div>
        {childCount > 0 ? <div className="meta">子{childCount}件</div> : null}
      </div>
      <span className="prob">{node.confidence}%</span>
    </a>
  );
}

/**
 * 1 つの位置づけ（原因 or 未来）のノードを入れ子で描く。
 * @param props.issue - 編集中の Issue。
 * @param props.nodes - その位置づけのノード群。
 * @param props.parentId - 描画する階層の親 ID。
 * @param props.selectedNodeId - 選択中のノード ID。
 * @returns ノードリストの React 要素。
 */
function NodeList({
  issue,
  nodes,
  parentId,
  selectedNodeId,
}: {
  issue: Issue;
  nodes: readonly EditorNode[];
  parentId: string | null;
  selectedNodeId?: string;
}) {
  const rows = childrenOf(nodes, parentId);
  if (rows.length === 0) return null;
  return (
    <div className={`nlist${parentId === null ? "" : " sub"}`}>
      {rows.map((node) => (
        <div className="nrow" key={node.id}>
          <NodeCard
            issue={issue}
            node={node}
            selected={node.id === selectedNodeId}
            childCount={childrenOf(nodes, node.id).length}
          />
          <NodeList
            issue={issue}
            nodes={nodes}
            parentId={node.id}
            selectedNodeId={selectedNodeId}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * 追加直後のノードに入れる初期値。
 *
 * `CausalNode.isValid()` が英語見出しの非空を要求するため、空では作れない。追加後に
 * インスペクタで書き換える前提の仮の見出しを入れる。
 */
const NEW_NODE_DEFAULTS: Readonly<
  Record<
    NodePosition.Cause | NodePosition.Future,
    { titleEn: string; titleJa: string; label: EpistemicLabel }
  >
> = {
  [NodePosition.Cause]: {
    titleEn: "New cause",
    titleJa: "新しい原因",
    label: EpistemicLabel.Fact,
  },
  [NodePosition.Future]: {
    titleEn: "New outlook",
    titleJa: "新しい未来",
    label: EpistemicLabel.Prediction,
  },
};

/** 追加直後のノードに入れる既定の確からしさ（0–100）。 */
const NEW_NODE_CONFIDENCE = 50;

/**
 * 「原因/未来を追加」ボタン（POST でノードを 1 件足し、インスペクタを開いた状態へ戻る）。
 * @param props.issue - 編集中の Issue。
 * @param props.position - 追加するノードの位置づけ（原因 or 未来）。
 * @param props.nodeId - 採番済みのノード ID。
 * @returns 追加フォームの React 要素。
 */
function AddNodeForm({
  issue,
  position,
  nodeId,
}: {
  issue: Issue;
  position: NodePosition.Cause | NodePosition.Future;
  nodeId: string;
}) {
  const defaults = NEW_NODE_DEFAULTS[position];
  return (
    <form method="post" action={`/issues/${issue.id}/nodes`}>
      <input type="hidden" name="id" value={nodeId} />
      <input type="hidden" name="position" value={position} />
      <input type="hidden" name="titleEn" value={defaults.titleEn} />
      <input type="hidden" name="titleJa" value={defaults.titleJa} />
      <input type="hidden" name="label" value={defaults.label} />
      <input type="hidden" name="confidence" value={NEW_NODE_CONFIDENCE} />
      <button className="btn btn--sm" type="submit">
        ＋ {NODE_POSITION_LABELS[position]}を追加
      </button>
    </form>
  );
}

/** 「AI で広げる」1 回で追加生成する最上位ノード数の目安。 */
const EXPAND_COUNT = 3;

/**
 * 「AI で原因/未来を広げる」ボタン（焦点事象を起点に AI 生成して追記する）。
 *
 * AI が使えるとき（プロバイダ＋モデルあり）だけ描く。生成には時間がかかるので、押した後の
 * 二度押しを避けるため送信で無効化する余地はあるが、admin は静的 SSR なのでここでは素の submit。
 * @param props.issue - 編集中の Issue。
 * @param props.direction - 広げる向き（原因 or 未来）。
 * @returns 広げるフォームの React 要素。
 */
function ExpandForm({
  issue,
  direction,
}: {
  issue: Issue;
  direction: NodePosition.Cause | NodePosition.Future;
}) {
  return (
    <form method="post" action={`/issues/${issue.id}/expand`}>
      <input type="hidden" name="direction" value={direction} />
      <input type="hidden" name="count" value={EXPAND_COUNT} />
      <button className="btn btn--sm btn--ghost" type="submit">
        ✨ AI で{NODE_POSITION_LABELS[direction]}を広げる
      </button>
    </form>
  );
}

/**
 * 検索結果の 1 件を、原因/未来どちらの向きでもリンクできるカード。
 * @param props.issue - 編集中の Issue（POST 先の組み立てに使う）。
 * @param props.event - リンク候補の既存事象。
 * @param props.query - いま入力されている検索語（失敗時に持ち回るため hidden で送る）。
 * @returns 検索結果カードの React 要素。
 */
function LinkResultCard({ issue, event, query }: { issue: Issue; event: Event; query: string }) {
  return (
    <div className="ncard">
      <div className="nb">
        <div className="r1">
          <span className="tt">{t(event.title, "ja") || t(event.title, "en")}</span>
        </div>
        <div className="meta">
          {event.slug.value} · {event.confidence.value}%
        </div>
      </div>
      <span className="add">
        {[NodePosition.Cause, NodePosition.Future].map((direction) => (
          <form key={direction} method="post" action={`/issues/${issue.id}/link-event`}>
            <input type="hidden" name="eventId" value={event.id} />
            <input type="hidden" name="direction" value={direction} />
            <input type="hidden" name="linkQuery" value={query} />
            <button className="btn btn--sm" type="submit">
              {direction === NodePosition.Cause ? "原因にリンク" : "未来にリンク"}
            </button>
          </form>
        ))}
      </span>
    </div>
  );
}

/**
 * 「既存の事象を検索してリンク」パネル。
 *
 * 事象はイシューをまたいで共有されるので（設計: design/EVENT_GRAPH.md, approach B）、新規に作らず
 * 既存事象を検索して原因/未来に足せる。admin は静的 SSR なので、検索は GET フォームで編集画面を
 * 再描画して結果を出す（`?linkQuery=`）。
 * @param props.issue - 編集中の Issue。
 * @param props.query - 現在の検索語。未検索なら `undefined`。
 * @param props.results - ヒットした既存事象（この地図に無いもの）。未検索なら `undefined`。
 * @returns 検索リンクパネルの React 要素。
 */
function LinkExistingPanel({
  issue,
  query,
  results,
}: {
  issue: Issue;
  query?: string;
  results?: readonly Event[];
}) {
  return (
    <>
      <div className="spine" />
      <div className="rolehd">🔗 既存の事象をリンク</div>
      <form className="linkform" method="get" action={`/issues/${issue.id}/edit`}>
        <input type="hidden" name="tab" value="causal" />
        <input
          type="search"
          name="linkQuery"
          defaultValue={query ?? ""}
          placeholder="見出し・slug で検索"
          aria-label="既存の事象を検索"
        />
        <button className="btn btn--sm" type="submit">
          検索
        </button>
      </form>
      {results === undefined ? (
        <div className="panel">
          <div className="panel-b hint">
            検索すると、他のイシューでも使われている既存の事象を原因/未来として足せます。
          </div>
        </div>
      ) : results.length === 0 ? (
        <div className="panel">
          <div className="panel-b hint">
            一致する事象がありません（既にこの地図にある事象は出ません）。
          </div>
        </div>
      ) : (
        <div className="nlist">
          {results.map((event) => (
            <div className="nrow" key={event.id}>
              <LinkResultCard issue={issue} event={event} query={query ?? ""} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * 「因果マップ」タブ。原因 → 注目 → 未来の縦の背骨と、右のノードインスペクタで構成する。
 *
 * クライアント JS を出さないため、ノードの選択は URL（`?node=`）で表す。
 * @param props - 表示情報（{@link CausalTabProps}）。
 * @returns 因果マップタブの React 要素。
 */
export function CausalTab({
  issue,
  graph,
  selectedNodeId,
  newNodeIds,
  newEdgeId,
  aiEnabled,
  linkQuery,
  linkResults,
}: CausalTabProps) {
  const nodes = graph.nodes;
  const causes = nodes.filter((n) => n.position === NodePosition.Cause);
  const futures = nodes.filter((n) => n.position === NodePosition.Future);
  const focal = nodes.find((n) => n.position === NodePosition.Focal);
  const selected = nodes.find((n) => n.id === selectedNodeId);

  return (
    <div className="edwrap">
      <div>
        <div className="rolehd cause">
          ▲ 原因 — なぜ起きたか
          <span className="add">
            {aiEnabled ? <ExpandForm issue={issue} direction={NodePosition.Cause} /> : null}
            <AddNodeForm issue={issue} position={NodePosition.Cause} nodeId={newNodeIds.cause} />
          </span>
        </div>
        {causes.length === 0 ? (
          <div className="panel">
            <div className="panel-b hint">まだ原因ノードがありません。</div>
          </div>
        ) : (
          <NodeList issue={issue} nodes={causes} parentId={null} selectedNodeId={selectedNodeId} />
        )}

        <div className="spine" />
        <div className="rolehd focus">● 注目 — 見出しノード</div>
        {focal ? (
          <a
            className="focusband"
            href={`/issues/${issue.id}/edit?tab=causal&node=${focal.id}`}
            aria-current={focal.id === selectedNodeId ? "true" : undefined}
          >
            <div className="nb">
              <div className="rt">{t(focal.title, "ja")}</div>
              <div className="meta">原因と未来が集まる、このイシューの中心</div>
            </div>
            <span className="tag tag--focus">注目</span>
          </a>
        ) : (
          <div className="error" role="alert">
            焦点ノードがありません。因果マップには焦点ノードがちょうど 1 つ必要です。
          </div>
        )}
        <div className="spine" />

        <div className="rolehd future">
          ▼ 未来 — この先
          <span className="add">
            {aiEnabled ? <ExpandForm issue={issue} direction={NodePosition.Future} /> : null}
            <AddNodeForm issue={issue} position={NodePosition.Future} nodeId={newNodeIds.future} />
          </span>
        </div>
        {futures.length === 0 ? (
          <div className="panel">
            <div className="panel-b hint">まだ未来ノードがありません。</div>
          </div>
        ) : (
          <NodeList issue={issue} nodes={futures} parentId={null} selectedNodeId={selectedNodeId} />
        )}

        <LinkExistingPanel issue={issue} query={linkQuery} results={linkResults} />
      </div>

      {selected ? (
        <NodeInspector issue={issue} graph={graph} node={selected} newEdgeId={newEdgeId} />
      ) : (
        <div className="inspector">
          <div className="insp-h">
            <h3>ノード詳細</h3>
          </div>
          <div className="insp-b hint">
            左のノードを選ぶと、ここで種別・見出し・確からしさ・エッジを編集できます。
          </div>
        </div>
      )}
    </div>
  );
}
