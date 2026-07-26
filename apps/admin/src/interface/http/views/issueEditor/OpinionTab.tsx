import { type Issue, type OpinionMap, PublishStatus } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { StatusPill } from "../components/StatusPill.tsx";

/**
 * Issue エディタの「意見マップ」タブ。
 *
 * 編集中の issue（＝トピック）の焦点事象に紐づく意見マップを一覧し、論点から新規生成する。
 * トピック選択は無い（この issue が対象）。生成は Anthropic のディープリサーチで各媒体の立場を配置し、
 * 下書きとして保存する。行の「配信」で D1 に反映する。
 * @param props.issue - 編集対象の {@link Issue}（生成/配信の宛先 ID に使う）。
 * @param props.opinionMaps - この issue に紐づく意見マップ（配信操作の対象）。
 * @param props.aiEnabled - Anthropic が使え、AI 生成が可能なら `true`。
 * @param props.newOpinionId - 生成で採番する意見マップ ID（UUID 文字列）。
 * @returns 意見マップタブの React 要素。
 */
export function OpinionTab({
  issue,
  opinionMaps,
  aiEnabled,
  newOpinionId,
}: {
  issue: Issue;
  opinionMaps: readonly OpinionMap[];
  aiEnabled: boolean;
  newOpinionId: string;
}) {
  if (issue.focalEventId === null) {
    return (
      <div className="panel">
        <div className="panel-b hint">
          まず「因果マップ」タブで焦点事象を作ってください。意見マップは焦点事象に紐づきます。
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      {aiEnabled ? null : (
        <div className="error" role="alert">
          意見マップの AI 生成には Anthropic の API キーが必要です。
          <a href="/settings/ai">AI 設定</a>で登録してください。
        </div>
      )}

      <div className="panel">
        <div className="panel-h">
          <h2>論点から生成</h2>
          <span className="r">各メディアの立場を web リサーチ</span>
        </div>
        <div className="panel-b">
          <form
            method="post"
            action={`/issues/${issue.id}/opinion-maps/generate`}
            className="stack"
          >
            <input type="hidden" name="id" value={newOpinionId} />
            <div className="field">
              <label htmlFor="question">論点（問い）</label>
              <textarea
                className="textarea"
                id="question"
                name="question"
                placeholder="円安をどう評価すべきか？"
                required
              />
              <div className="hint">
                是正すべき ⇔ 容認する
                で割れる問いにする。立場の候補は登録済みの媒体マスタから選ばれる。
              </div>
            </div>
            <div className="field">
              <label htmlFor="context">補足コンテキスト</label>
              <textarea
                className="textarea"
                id="context"
                name="context"
                placeholder="家計負担 vs 輸出採算の対立軸。"
              />
              <div className="hint">
                見てほしい観点があれば書く。空でもよい。生成には十数秒〜1 分ほどかかる。
              </div>
            </div>
            <div>
              <button className="btn btn--primary" type="submit" disabled={!aiEnabled}>
                意見マップを生成する
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="panel">
        <div className="panel-h">
          <h2>この issue の意見マップ</h2>
          <span className="r">{opinionMaps.length} 件</span>
        </div>
        <div className="panel-b">
          {opinionMaps.length === 0 ? (
            <div className="hint">まだありません。上のフォームから生成してください。</div>
          ) : (
            <div className="omlist">
              {opinionMaps.map((map) => (
                <div className="omrow" key={map.id}>
                  <div className="ombody">
                    <strong className="omq">{t(map.question, "ja")}</strong>
                    <div className="ommeta">
                      <StatusPill status={map.status} />
                      <span>立場 {map.stances.length} 件</span>
                    </div>
                  </div>
                  <div className="omactions">
                    <a className="btn btn--sm" href={`/issues/${issue.id}/opinion-maps/${map.id}`}>
                      詳細・編集
                    </a>
                    <form
                      method="post"
                      action={`/issues/${issue.id}/opinion-maps/${map.id}/publish`}
                    >
                      <button className="btn btn--sm btn--primary" type="submit">
                        {map.status === PublishStatus.Published ? "再配信" : "配信"}
                      </button>
                    </form>
                    <form
                      method="post"
                      action={`/issues/${issue.id}/opinion-maps/${map.id}/delete`}
                    >
                      <button className="btn btn--sm btn--danger" type="submit">
                        削除
                      </button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
