import type { Issue, OpinionMap } from "@clarisse/domain";
import {
  DeliveryState,
  type DeliveryStatus,
} from "../../../../application/delivery/deliveryStatus.ts";
import { DeliveryPill } from "../components/DeliveryPill.tsx";
import { StatusPill } from "../components/StatusPill.tsx";

/**
 * Issue エディタの「意見マップ」タブ。
 *
 * 論点は issue そのものなので、この issue に対する各メディアの意見を 1 つの意見マップにまとめる
 *（1 issue = 1 マップ）。個別の問いは入力しない。生成は Anthropic のディープリサーチで各媒体の立場を
 * 配置し、下書きとして保存する。既にあれば「再生成」で置き換える。「配信」で D1 に反映する。
 * @param props.issue - 編集対象の {@link Issue}（生成/配信の宛先 ID に使う）。
 * @param props.opinionMap - この issue の意見マップ。まだ無ければ `null`。
 * @param props.delivery - 意見マップの配信状態（{@link DeliveryStatus}）。未取得なら `null` でバッジを出さない。
 * @param props.aiEnabled - Anthropic が使え、AI 生成が可能なら `true`。
 * @param props.newOpinionId - 生成で採番する意見マップ ID（UUID 文字列）。
 * @returns 意見マップタブの React 要素。
 */
export function OpinionTab({
  issue,
  opinionMap,
  delivery = null,
  aiEnabled,
  newOpinionId,
}: {
  issue: Issue;
  opinionMap: OpinionMap | null;
  delivery?: DeliveryStatus | null;
  aiEnabled: boolean;
  newOpinionId: string;
}) {
  // 未適用（生成/編集したまま配信していない）なら配信ボタンを目立たせる。
  const needsPublish = delivery === null || delivery.state !== DeliveryState.UpToDate;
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
          <h2>この issue から生成</h2>
          <span className="r">各メディアの立場を web リサーチ</span>
        </div>
        <div className="panel-b">
          <form
            method="post"
            action={`/issues/${issue.id}/opinion-maps/generate`}
            className="stack"
          >
            <input type="hidden" name="id" value={newOpinionId} />
            <div className="hint">
              この issue に対する各メディアの意見を 1 つにまとめます（論点は issue
              そのもの。軸は意見の 割れ方に合わせて AI
              が決めます）。立場の候補は登録済みの媒体マスタから選ばれます。
              {opinionMap ? " すでにある意見マップは置き換わります。" : ""}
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
            {/* 送信ボタンを横に 2 つ並べない（主操作を独立させ、副操作は説明付きで下に置く）。 */}
            <div className="genactions">
              <button className="btn btn--primary" type="submit" disabled={!aiEnabled}>
                {opinionMap ? "意見マップを再生成する" : "意見マップを生成する"}
              </button>
              <div className="genactions-alt">
                <button
                  className="btn btn--ghost btn--sm"
                  type="submit"
                  name="mode"
                  value="background"
                  disabled={!aiEnabled}
                >
                  バックグラウンドで生成
                </button>
                <p className="hint">
                  待てないときはこちら。サーバ側で処理を続けるのでこのタブを閉じてよい （進行状況は
                  <a href="/jobs">生成ジョブ</a>、終了時は通知が飛ぶ）。
                </p>
              </div>
            </div>
          </form>
        </div>
      </div>

      <div className="panel">
        <div className="panel-h">
          <h2>この issue の意見マップ</h2>
        </div>
        <div className="panel-b">
          {opinionMap === null ? (
            <div className="hint">まだありません。上のフォームから生成してください。</div>
          ) : (
            <div className="omrow">
              <div className="ombody">
                <div className="ommeta">
                  <StatusPill status={opinionMap.status} />
                  {delivery ? <DeliveryPill delivery={delivery} /> : null}
                  <span>立場 {opinionMap.stances.length} 件</span>
                </div>
              </div>
              <div className="omactions">
                <a
                  className="btn btn--sm"
                  href={`/issues/${issue.id}/opinion-maps/${opinionMap.id}`}
                >
                  詳細・編集
                </a>
                <form
                  method="post"
                  action={`/issues/${issue.id}/opinion-maps/${opinionMap.id}/publish`}
                >
                  <button
                    className={needsPublish ? "btn btn--sm btn--primary" : "btn btn--sm"}
                    type="submit"
                    title={
                      needsPublish
                        ? "編集内容がまだ配信されていません。配信すると reader へ反映されます。"
                        : "すでに最新の内容が配信済みです。押すと同じ内容で上書き配信します。"
                    }
                  >
                    {needsPublish ? "配信" : "再配信"}
                  </button>
                </form>
                <form
                  method="post"
                  action={`/issues/${issue.id}/opinion-maps/${opinionMap.id}/delete`}
                >
                  <button className="btn btn--sm btn--danger" type="submit">
                    削除
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
