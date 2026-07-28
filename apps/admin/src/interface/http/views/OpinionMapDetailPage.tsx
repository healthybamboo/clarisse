import type { Issue, OpinionMap, Outlet, Stance } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import {
  DeliveryState,
  type DeliveryStatus,
} from "../../../application/delivery/deliveryStatus.ts";
import { DeliveryPill } from "./components/DeliveryPill.tsx";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { StatusPill } from "./components/StatusPill.tsx";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 意見マップ詳細/編集ページ。
 *
 * 論点は issue そのものなので個別の問いは持たない。軸の両極（leftPole/rightPole）と、各媒体の立場
 *（位置・一言・出典 URL）を編集する。立場は行ごとに削除でき、末尾の空行から新規追加できる（登録済み
 * 媒体から選ぶ）。フォームは 1 つで、送信すると立場は「編集後の全件」に差し替わる。admin は静的 SSR。
 * @param props.issue - 親イシュー（戻り先・配信/生成の宛先）。
 * @param props.opinionMap - 編集対象の意見マップ。
 * @param props.outlets - 立場に使える登録済み媒体（Outlet）。
 * @param props.delivery - 配信状態（{@link DeliveryStatus}）。未取得なら `null` でバッジを出さない。
 * @param props.flash - 直前の成功メッセージ（任意）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns 詳細/編集ページの React 要素。
 */
export function OpinionMapDetailPage({
  issue,
  opinionMap,
  outlets,
  delivery = null,
  flash,
  error,
}: {
  issue: Issue;
  opinionMap: OpinionMap;
  outlets: readonly Outlet[];
  delivery?: DeliveryStatus | null;
  flash?: string;
  error?: string;
}) {
  // 既存の立場 ＋ 末尾に 1 つの空行（新規追加スロット）。
  const rows: (Stance | null)[] = [...opinionMap.stances, null];
  // 未適用（保存したまま配信していない）なら配信ボタンを目立たせる。
  const needsPublish = delivery === null || delivery.state !== DeliveryState.UpToDate;

  return (
    <>
      <PageHead
        title={`意見マップ · ${t(issue.title, "ja")}`}
        description={
          <>
            <a href={`/issues/${issue.id}/edit?tab=opinion`}>← イシュー編集へ戻る</a> · 立場{" "}
            {opinionMap.stances.length} 件
          </>
        }
        actions={
          <>
            <StatusPill status={opinionMap.status} />
            {delivery ? <DeliveryPill delivery={delivery} /> : null}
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
            <form method="post" action={`/issues/${issue.id}/opinion-maps/${opinionMap.id}/delete`}>
              <button className="btn btn--sm btn--danger" type="submit">
                削除
              </button>
            </form>
          </>
        }
      />

      <FlashMessage flash={flash} error={error} />

      <form
        method="post"
        action={`/issues/${issue.id}/opinion-maps/${opinionMap.id}`}
        className="stack"
      >
        <input type="hidden" name="id" value={opinionMap.id} />

        <div className="panel">
          <div className="panel-h">
            <h2>軸</h2>
            <span className="r">論点は issue そのもの。軸は意見の割れ方に合わせる</span>
          </div>
          <div className="panel-b stack">
            <div className="frow">
              <div className="field">
                <label htmlFor="leftPoleEn">軸・左極</label>
                <div className="i18n">
                  <div className="lc">
                    <input
                      className="input"
                      id="leftPoleEn"
                      name="leftPoleEn"
                      defaultValue={opinionMap.axis.leftPole.en}
                      placeholder="Correct it"
                      aria-label="左極 English"
                    />
                    <span className="lg">EN</span>
                  </div>
                  <div className="lc">
                    <input
                      className="input"
                      name="leftPoleJa"
                      defaultValue={opinionMap.axis.leftPole.ja}
                      placeholder="是正すべき"
                      aria-label="左極 日本語"
                    />
                    <span className="lg">JA</span>
                  </div>
                </div>
              </div>
              <div className="field">
                <label htmlFor="rightPoleEn">軸・右極</label>
                <div className="i18n">
                  <div className="lc">
                    <input
                      className="input"
                      id="rightPoleEn"
                      name="rightPoleEn"
                      defaultValue={opinionMap.axis.rightPole.en}
                      placeholder="Accept it"
                      aria-label="右極 English"
                    />
                    <span className="lg">EN</span>
                  </div>
                  <div className="lc">
                    <input
                      className="input"
                      name="rightPoleJa"
                      defaultValue={opinionMap.axis.rightPole.ja}
                      placeholder="容認する"
                      aria-label="右極 日本語"
                    />
                    <span className="lg">JA</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-h">
            <h2>各メディアの立場</h2>
            <span className="r">位置 -1.0（是正）〜 +1.0（容認）</span>
          </div>
          <div className="panel-b stack">
            {outlets.length === 0 ? (
              <div className="hint">
                立場を足すには媒体マスタが要ります。<a href="/outlets">媒体</a>を登録してください。
              </div>
            ) : null}
            {rows.map((stance, index) => (
              <StanceRow
                key={stance ? stance.id : "new-stance"}
                index={index}
                stance={stance}
                outlets={outlets}
              />
            ))}
            <div className="hint">
              末尾の空の行で媒体を選ぶと立場を追加できる。行の「削除」で外す。保存すると立場は編集後の全件で置き換わる。
            </div>
          </div>
        </div>

        {/* `.frow` は子を伸ばす（flex:1）ので、ボタンが横幅を等分してしまう。操作列は内容なりの幅で左寄せ。 */}
        <div className={styles.formActions}>
          <button className="btn btn--primary" type="submit">
            意見マップを保存
          </button>
          <a className="btn btn--ghost" href={`/issues/${issue.id}/edit?tab=opinion`}>
            一覧へ戻る
          </a>
        </div>
      </form>
    </>
  );
}

/**
 * 立場 1 行の編集フィールド（媒体・位置・一言・出典・削除）。
 * @param props.index - フォームのフィールド添字。
 * @param props.stance - 既存の立場。新規追加スロットなら `null`。
 * @param props.outlets - 媒体の選択肢。
 * @returns 立場 1 行の React 要素。
 */
function StanceRow({
  index,
  stance,
  outlets,
}: {
  index: number;
  stance: Stance | null;
  outlets: readonly Outlet[];
}) {
  const position = stance ? stance.positionValue.value : 0;
  return (
    <fieldset className="omedit">
      <input type="hidden" name={`stance${index}Id`} value={stance ? stance.id : ""} />
      <div className="omedit-top">
        <select
          className="select"
          name={`stance${index}OutletId`}
          defaultValue={stance ? stance.outletId : ""}
          aria-label="媒体"
        >
          <option value="">（媒体を選択…この行は追加スロット）</option>
          {outlets.map((outlet) => (
            <option key={outlet.id} value={outlet.id}>
              {t(outlet.name, "ja")}
            </option>
          ))}
        </select>
        {stance ? (
          <label className="omedit-del">
            <input type="checkbox" name={`stance${index}Delete`} value="on" />
            削除
          </label>
        ) : null}
      </div>
      <div className="range">
        <input
          type="range"
          name={`stance${index}Position`}
          min={-1}
          max={1}
          step={0.05}
          defaultValue={position}
          aria-label="位置"
        />
        <span className="val">{position.toFixed(2)}</span>
      </div>
      <div className="i18n">
        <div className="lc">
          <input
            className="input"
            name={`stance${index}OneLineEn`}
            defaultValue={stance ? stance.oneLine.en : ""}
            placeholder="One-line stance (English)"
            aria-label="一言 English"
          />
          <span className="lg">EN</span>
        </div>
        <div className="lc">
          <input
            className="input"
            name={`stance${index}OneLineJa`}
            defaultValue={stance ? stance.oneLine.ja : ""}
            placeholder="一言（日本語）"
            aria-label="一言 日本語"
          />
          <span className="lg">JA</span>
        </div>
      </div>
      <input
        className="input"
        name={`stance${index}SourceUrl`}
        defaultValue={stance ? stance.sourceUrl : ""}
        placeholder="https://… 出典記事の URL"
        aria-label="出典 URL"
      />
    </fieldset>
  );
}
