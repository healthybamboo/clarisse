import { type CausalNode, type Issue, NodePosition } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import {
  EPISTEMIC_LABEL_OPTIONS,
  epistemicTagClass,
  NODE_POSITION_LABELS,
} from "../domainLabels.ts";

/**
 * ノードインスペクタに渡す表示情報。
 * @property issue - 編集中の {@link Issue}（親候補・エッジ先の選択肢に使う）。
 * @property node - 選択中の {@link CausalNode}。
 * @property newEdgeId - 「エッジを追加」で採番するエッジ ID（UUID 文字列）。
 */
export interface NodeInspectorProps {
  issue: Issue;
  node: CausalNode;
  newEdgeId: string;
}

/**
 * 選択中の因果ノードを編集する右ペイン（インスペクタ）。
 *
 * 位置づけ（原因/注目/未来）は所属リストで決まるので変更させない。認識ラベル・見出し・説明・
 * 確からしさ・親ノード・エッジをここで編集する。
 * @param props - 表示情報（{@link NodeInspectorProps}）。
 * @returns インスペクタの React 要素。
 */
export function NodeInspector({ issue, node, newEdgeId }: NodeInspectorProps) {
  const isFocal = node.position === NodePosition.Focal;
  // reader は焦点ノードの子から原因/未来ツリーを組み立てるので、最上位のノードは焦点にぶら下げる。
  // 同じ位置づけの他ノードを親にすると入れ子（子ノード）になる。
  const parentCandidates = issue.causalMap.nodes.filter(
    (n) =>
      n.id !== node.id &&
      n.parentId !== node.id &&
      (n.position === NodePosition.Focal || n.position === node.position),
  );
  const outgoing = issue.causalMap.edges.filter((edge) => edge.fromNodeId === node.id);
  const edgeTargets = issue.causalMap.nodes.filter(
    (n) => n.id !== node.id && !outgoing.some((edge) => edge.toNodeId === n.id),
  );
  const nodeTitle = new Map(issue.causalMap.nodes.map((n) => [n.id, t(n.title, "ja")]));

  return (
    <div className="inspector">
      <div className="insp-h">
        <span className={`tag ${epistemicTagClass(node.label, node.position)}`}>
          {NODE_POSITION_LABELS[node.position]}ノード
        </span>
        <h3>ノード詳細</h3>
      </div>

      <div className="insp-b">
        <form method="post" action={`/issues/${issue.id}/nodes/${node.id}`}>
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

          <div className="field">
            <label htmlFor="titleEn">タイトル (i18n)</label>
            <div className="i18n">
              <div className="lc">
                <input className="input" id="titleEn" name="titleEn" defaultValue={node.title.en} />
                <span className="lg">EN</span>
              </div>
              <div className="lc">
                <input className="input" id="titleJa" name="titleJa" defaultValue={node.title.ja} />
                <span className="lg">JA</span>
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="descriptionEn">説明 (i18n)</label>
            <div className="i18n">
              <div className="lc">
                <textarea
                  className="textarea"
                  id="descriptionEn"
                  name="descriptionEn"
                  defaultValue={node.description.en}
                />
                <span className="lg">EN</span>
              </div>
              <div className="lc">
                <textarea
                  className="textarea"
                  id="descriptionJa"
                  name="descriptionJa"
                  defaultValue={node.description.ja}
                />
                <span className="lg">JA</span>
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
                defaultValue={node.confidence.value}
              />
              <span className="val">{node.confidence.value}</span>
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
                <span className="w">w {edge.weight.value.toFixed(2)}</span>
                <form method="post" action={`/issues/${issue.id}/edges/${edge.id}/delete`}>
                  <button className="btn btn--sm btn--danger" type="submit">
                    外す
                  </button>
                </form>
              </div>
            ))
          )}

          {edgeTargets.length === 0 ? null : (
            <form method="post" action={`/issues/${issue.id}/edges`} className="frow">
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
          <form method="post" action={`/issues/${issue.id}/nodes/${node.id}/delete`}>
            <button className="btn btn--sm btn--danger" type="submit">
              このノードを削除
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
