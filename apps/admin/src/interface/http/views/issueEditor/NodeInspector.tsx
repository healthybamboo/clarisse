import { NodePosition } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import {
  EPISTEMIC_LABEL_OPTIONS,
  epistemicTagClass,
  NODE_POSITION_LABELS,
} from "../domainLabels.ts";
import type { EditorGraph, EditorNode } from "./editorGraph.viewModel.ts";

/**
 * ノードインスペクタに渡す表示情報。
 * @property basePath - フォーム/リンクの宛先の基底パス（イシュー編集は `/issues/<id>`、事象中心の
 *   編集は `/events/<id>`）。
 * @property graph - 編集中のグラフ（{@link EditorGraph}。親候補・エッジ先の選択肢に使う）。
 * @property node - 選択中のノード（{@link EditorNode}）。
 * @property newEdgeId - 「エッジを追加」で採番するエッジ ID（UUID 文字列）。
 */
export interface NodeInspectorProps {
  basePath: string;
  graph: EditorGraph;
  node: EditorNode;
  newEdgeId: string;
}

/**
 * 選択中の因果ノードを編集する右ペイン（インスペクタ）。
 *
 * 位置づけ（原因/注目/未来）は所属リストで決まるので変更させない。認識ラベル・見出し・説明・
 * 確からしさ・親ノード・エッジをここで編集する。見出し/説明は日本語・英語を CSS だけのタブで
 * 切り替える（両方 DOM にあり同時に保存されるので、タブを切り替えても入力は消えない。クライアント
 * JS は出さない）。
 * @param props - 表示情報（{@link NodeInspectorProps}）。
 * @returns インスペクタの React 要素。
 */
export function NodeInspector({ basePath, graph, node, newEdgeId }: NodeInspectorProps) {
  const isFocal = node.position === NodePosition.Focal;
  // CSS タブのラジオ名はノードごとに一意にする（同一ページに複数フォームがあっても干渉しない）。
  const tabName = `lang-${node.id}`;
  // reader は焦点ノードの子から原因/未来ツリーを組み立てるので、最上位のノードは焦点にぶら下げる。
  // 同じ位置づけの他ノードを親にすると入れ子（子ノード）になる。
  const parentCandidates = graph.nodes.filter(
    (n) =>
      n.id !== node.id &&
      n.parentId !== node.id &&
      (n.position === NodePosition.Focal || n.position === node.position),
  );
  const outgoing = graph.edges.filter((edge) => edge.fromNodeId === node.id);
  const edgeTargets = graph.nodes.filter(
    (n) => n.id !== node.id && !outgoing.some((edge) => edge.toNodeId === n.id),
  );
  const nodeTitle = new Map(graph.nodes.map((n) => [n.id, t(n.title, "ja")]));

  return (
    <div className="inspector">
      <div className="insp-h">
        <span className={`tag ${epistemicTagClass(node.label, node.position)}`}>
          {NODE_POSITION_LABELS[node.position]}ノード
        </span>
        <h3>ノード詳細</h3>
      </div>

      <div className="insp-b">
        {/* 事象はイシューから独立した共有の節なので、選んだノードを中心にした地図へ潜れる。
            遷移先は issue を作らない「事象中心の編集」。焦点ノードは既に中心なので出さない。 */}
        {isFocal ? null : (
          <div className="field">
            <a className="btn btn--sm" href={`/events/${node.id}/edit`}>
              🔎 この事象を中心に見る
            </a>
            <div className="hint">
              この事象を中心にした地図へ切り替えて深掘りする（イシューは作らない）。
            </div>
          </div>
        )}

        <form method="post" action={`${basePath}/nodes/${node.id}`}>
          <input type="hidden" name="id" value={node.id} />
          <input type="hidden" name="position" value={node.position} />
          <input type="hidden" name="order" value={node.order} />

          <div className="field">
            <label htmlFor="label">種別</label>
            <select className="select" id="label" name="label" defaultValue={node.label}>
              {EPISTEMIC_LABEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <div className="hint">「諸説あり」は reader 側で破線・Disputed 表示になる。</div>
          </div>

          {/* CSS だけの言語タブ: ラジオの :checked で下のパネルを出し分ける（JS なし）。
              日本語・英語の入力は両方 DOM にあり、常にまとめて保存される。 */}
          <div className="langtabs">
            <input
              type="radio"
              name={tabName}
              id={`${tabName}-ja`}
              className="langtabs-radio langtabs-radio--ja"
              defaultChecked
            />
            <input
              type="radio"
              name={tabName}
              id={`${tabName}-en`}
              className="langtabs-radio langtabs-radio--en"
            />
            <div className="langtabs-nav">
              <label htmlFor={`${tabName}-ja`} className="langtabs-tab langtabs-tab--ja">
                日本語
              </label>
              <label htmlFor={`${tabName}-en`} className="langtabs-tab langtabs-tab--en">
                English
              </label>
            </div>

            <div className="langtabs-panel langtabs-panel--ja">
              <div className="field">
                <label htmlFor="titleJa">見出し（日本語）</label>
                <input className="input" id="titleJa" name="titleJa" defaultValue={node.title.ja} />
              </div>
              <div className="field">
                <label htmlFor="descriptionJa">説明（日本語）</label>
                <textarea
                  className="textarea textarea--tall"
                  id="descriptionJa"
                  name="descriptionJa"
                  defaultValue={node.description.ja}
                />
              </div>
            </div>

            <div className="langtabs-panel langtabs-panel--en">
              <div className="field">
                <label htmlFor="titleEn">見出し（English）</label>
                <input className="input" id="titleEn" name="titleEn" defaultValue={node.title.en} />
              </div>
              <div className="field">
                <label htmlFor="descriptionEn">説明（English）</label>
                <textarea
                  className="textarea textarea--tall"
                  id="descriptionEn"
                  name="descriptionEn"
                  defaultValue={node.description.en}
                />
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="confidence">確からしさ（この要因は本当か）</label>
            <div className="range">
              <input
                type="range"
                id="confidence"
                name="confidence"
                min={0}
                max={100}
                step={1}
                defaultValue={node.confidence}
              />
              <span className="val">{node.confidence}</span>
            </div>
            <div className="hint">0–100。保存すると右の数値が更新される。</div>
          </div>

          <div className="field">
            <label htmlFor="parentId">親ノード</label>
            <select
              className="select"
              id="parentId"
              name="parentId"
              defaultValue={node.parentId ?? ""}
              disabled={isFocal}
            >
              <option value="">（未指定・注目ノードにぶら下げる）</option>
              {parentCandidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.position === NodePosition.Focal
                    ? `注目 · ${t(candidate.title, "ja")}`
                    : t(candidate.title, "ja")}
                </option>
              ))}
            </select>
            <div className="hint">
              注目ノードを親にすると最上位、同じ位置づけのノードを親にすると入れ子になる。
            </div>
          </div>

          <div className="field">
            <label htmlFor="source0Url">出典（この主張の根拠になる記事）</label>
            <div className="hint">
              URL のある行だけ保存する。媒体・見出し・要点（英語）は必須。AI 生成時は自動で埋まる。
            </div>
            {[...(node.sources ?? []), undefined].map((source, index) => (
              <fieldset
                key={source ? source.url : "new-source-slot"}
                style={{
                  border: "1px solid var(--hairline)",
                  borderRadius: "8px",
                  padding: "8px",
                  margin: "0 0 8px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <input
                  className="input"
                  name={`source${index}Outlet`}
                  placeholder="媒体名（例: Reuters / 日経）"
                  defaultValue={source?.outlet ?? ""}
                />
                <input
                  className="input"
                  id={index === 0 ? "source0Url" : undefined}
                  name={`source${index}Url`}
                  placeholder="https://… 記事の URL"
                  defaultValue={source?.url ?? ""}
                />
                <input
                  className="input"
                  name={`source${index}Title`}
                  placeholder="記事見出し"
                  defaultValue={source?.title ?? ""}
                />
                <input
                  className="input"
                  name={`source${index}NoteJa`}
                  placeholder="要点（日本語）"
                  defaultValue={source?.note.ja ?? ""}
                />
                <input
                  className="input"
                  name={`source${index}NoteEn`}
                  placeholder="Note in English"
                  defaultValue={source?.note.en ?? ""}
                />
              </fieldset>
            ))}
          </div>

          <button className="btn btn--primary" type="submit">
            ノードを保存
          </button>
        </form>

        <hr className="hr" />

        <div className="field">
          <label htmlFor="toNodeId">エッジ — このノードから出る線</label>
          {outgoing.length === 0 ? (
            <div className="hint">まだエッジがありません。</div>
          ) : (
            outgoing.map((edge) => (
              <div className="edgeitem" key={edge.id}>
                {nodeTitle.get(edge.toNodeId) ?? edge.toNodeId}
                <span className="w">w {edge.weight.toFixed(2)}</span>
                <form method="post" action={`${basePath}/edges/${edge.id}/delete`}>
                  <input type="hidden" name="fromNodeId" value={node.id} />
                  <button className="btn btn--sm btn--danger" type="submit">
                    外す
                  </button>
                </form>
              </div>
            ))
          )}

          {edgeTargets.length === 0 ? null : (
            <form method="post" action={`${basePath}/edges`} className="frow">
              <input type="hidden" name="id" value={newEdgeId} />
              <input type="hidden" name="fromNodeId" value={node.id} />
              <select className="selectmini" name="toNodeId" id="toNodeId" aria-label="エッジの先">
                {edgeTargets.map((target) => (
                  <option key={target.id} value={target.id}>
                    {t(target.title, "ja")}
                  </option>
                ))}
              </select>
              <input
                className="selectmini"
                type="number"
                name="weight"
                min={0}
                max={1}
                step={0.05}
                defaultValue={0.5}
                aria-label="エッジの重み"
              />
              <button className="btn btn--sm" type="submit">
                エッジを追加
              </button>
            </form>
          )}
          <div className="hint">weight（0–1）が reader 側の枝の太さになる。</div>
        </div>
      </div>

      {isFocal ? null : (
        <div className="insp-b" style={{ borderTop: "1px solid var(--hairline)" }}>
          <form method="post" action={`${basePath}/nodes/${node.id}/delete`}>
            <button className="btn btn--sm btn--danger" type="submit">
              このノードを削除
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
