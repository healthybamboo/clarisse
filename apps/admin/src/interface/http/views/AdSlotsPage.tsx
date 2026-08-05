import { type AdSlot, AdSlotKey, AdSlotMode } from "@clarisse/domain";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/** 枠キーの読者向け説明（どこに出るのか）。 */
const SLOT_LABEL: Readonly<Record<AdSlotKey, string>> = {
  [AdSlotKey.TopBelowStories]: "トップ — 「いま追うべき出来事」の下",
  [AdSlotKey.ArticleBelowMap]: "記事ページ — 因果マップの下",
};

/** モードの選択肢。 */
const MODE_OPTIONS: readonly { value: AdSlotMode; label: string; hint: string }[] = [
  { value: AdSlotMode.AdSense, label: "AdSense", hint: "Google に任せる（既定）" },
  { value: AdSlotMode.Direct, label: "直販", hint: "自分で預かったバナーを出す" },
  { value: AdSlotMode.Off, label: "停止", hint: "この枠には何も出さない" },
];

/**
 * 枠 1 件ぶんの実績。
 * @property clicks 期間内のクリック数。
 * @property views 枠が載っているページの期間内 PV。計測が未設定なら `null`。
 */
export interface AdSlotStats {
  clicks: number;
  views: number | null;
}

/**
 * 広告枠の設定画面。
 *
 * 枠の**位置は固定**（reader の配置と 1 対 1）なので、ここで決めるのは「そこに何を出すか」だけ。
 * 保存すると同時に配信へ反映される（下書き状態を持たない設定なので、保存と公開を分けない）。
 * @param props.slots - 全枠の設定（未保存の枠も既定値で埋まっている）。
 * @param props.stats - 枠キー → 実績。
 * @param props.flash - 直前の操作結果メッセージ（任意）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns 広告枠ページの React 要素。
 */
export function AdSlotsPage({
  slots,
  stats,
  flash,
  error,
}: {
  slots: readonly AdSlot[];
  stats: ReadonlyMap<string, AdSlotStats>;
  flash?: string;
  error?: string;
}) {
  return (
    <>
      <PageHead
        title="広告枠"
        description="どの位置に何を出すかを決めます。保存すると配信にすぐ反映されます。既定は AdSense で、広告主が付いた枠だけ直販バナーに差し替えます。"
      />
      <FlashMessage flash={flash} error={error} />
      <div className="stack">
        {slots.map((slot) => (
          <AdSlotCard key={slot.key} slot={slot} stat={stats.get(slot.key)} />
        ))}
      </div>
    </>
  );
}

/**
 * 枠 1 件ぶんの編集カード。
 * @param props.slot - 枠設定。
 * @param props.stat - 実績（無ければ未計測）。
 * @returns カードの React 要素。
 */
function AdSlotCard({ slot, stat }: { slot: AdSlot; stat?: AdSlotStats }) {
  return (
    <form className="panel" method="post" action={`/settings/ads/${slot.key}`}>
      <div className="panel-h">
        <h2>{SLOT_LABEL[slot.key]}</h2>
        <span className="r">
          <AdSlotPerformance stat={stat} />
        </span>
      </div>
      <div className="panel-b">
        <div className={styles.provenanceBlock}>
          <div className={styles.provenanceLabel}>この枠に出すもの</div>
          <div className={styles.provenanceChoices}>
            {MODE_OPTIONS.map((option) => (
              <label className={styles.provenanceChoice} key={option.value} title={option.hint}>
                <input
                  type="radio"
                  name="mode"
                  value={option.value}
                  defaultChecked={slot.mode === option.value}
                />
                {option.label}
              </label>
            ))}
          </div>
        </div>

        <div className="grid2">
          <div className="field">
            <label htmlFor={`advertiser-${slot.key}`}>広告主名</label>
            <input
              className="input"
              id={`advertiser-${slot.key}`}
              name="advertiser"
              defaultValue={slot.creative?.advertiser ?? ""}
              autoComplete="off"
            />
            <div className="hint">「広告: ◯◯」として読者に出ます。直販なら必須。</div>
          </div>
          <div className="field">
            <label htmlFor={`alt-${slot.key}`}>画像の代替テキスト</label>
            <input
              className="input"
              id={`alt-${slot.key}`}
              name="alt"
              defaultValue={slot.creative?.alt ?? ""}
              autoComplete="off"
            />
            <div className="hint">読み上げと、画像が出ないときに使われます。</div>
          </div>
          <div className="field">
            <label htmlFor={`imageUrl-${slot.key}`}>バナー画像の URL</label>
            <input
              className="input"
              id={`imageUrl-${slot.key}`}
              name="imageUrl"
              defaultValue={slot.creative?.imageUrl ?? ""}
              placeholder="https://…"
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor={`linkUrl-${slot.key}`}>遷移先の URL</label>
            <input
              className="input"
              id={`linkUrl-${slot.key}`}
              name="linkUrl"
              defaultValue={slot.creative?.linkUrl ?? ""}
              placeholder="https://…"
              autoComplete="off"
            />
            <div className="hint">クリックは計測用の中継を通してからここへ送ります。</div>
          </div>
        </div>

        <div className="field">
          <label htmlFor={`note-${slot.key}`}>運用メモ</label>
          <input
            className="input"
            id={`note-${slot.key}`}
            name="note"
            defaultValue={slot.note}
            placeholder="契約期間・担当など（読者には出ません）"
            autoComplete="off"
          />
        </div>

        <div className={styles.formActions}>
          <button className="btn btn--primary" type="submit">
            保存して配信
          </button>
        </div>
      </div>
    </form>
  );
}

/**
 * 枠の実績表示（クリック数と CTR）。
 *
 * **CTR の分母はページの PV** なので、スクロールされず見られていない分も含む。実際の
 * クリック率より低めに出る、という前提で読む数字であることを添える。
 * @param props.stat - 実績。無ければ未計測。
 * @returns 実績表示の React 要素。
 */
function AdSlotPerformance({ stat }: { stat?: AdSlotStats }) {
  if (!stat) return <>計測は未設定</>;
  if (stat.views === null) return <>過去 7 日 {stat.clicks} クリック（PV は未計測）</>;
  const ctr = stat.views > 0 ? ((stat.clicks / stat.views) * 100).toFixed(2) : "0.00";
  return (
    <span title="CTR の分母はページの PV です。枠が画面に入らなかった分も含むので、実際のクリック率より低めに出ます。">
      過去 7 日 {stat.clicks} クリック / {stat.views} PV（CTR {ctr}%）
    </span>
  );
}
