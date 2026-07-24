import { type Issue, type OpinionMap, PublishStatus, type Region } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 意見マップ生成フォームのプリフィル値（平坦な文字列。zod スキーマのフィールドと 1:1）。
 * @property id - 採番済みの意見マップ ID（hidden で保持）。
 * @property topicId - 対象トピック（Issue）の ID。
 * @property regionId - 配信地域（Region）の ID。
 * @property question - 論点の問い。
 * @property context - 補足情報。
 */
export interface OpinionMapGenerateFormValues {
  id: string;
  topicId: string;
  regionId: string;
  question: string;
  context: string;
}

/**
 * AI に意見マップ（各媒体の立場）を書かせるページ。
 *
 * トピックと論点を渡すと、登録済み媒体が論点をどう報じているかを AI が web リサーチして立場を配置する。
 * 生成物は下書きとして保存し、下の一覧から「配信」で D1 に反映する（配信後に reader に出る）。
 * @param props.values - フォームの初期値（{@link OpinionMapGenerateFormValues}）。
 * @param props.topics - トピック選択肢（Issue）。
 * @param props.regions - 配信地域の選択肢（Region）。
 * @param props.opinionMaps - 選択中トピックに紐づく意見マップ（配信操作の対象）。
 * @param props.aiEnabled - Anthropic のキーがあり AI 生成が使えるか。
 * @param props.flash - 直前の成功メッセージ（任意）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns 生成ページの React 要素。
 */
export function OpinionMapGeneratePage({
  values,
  topics,
  regions,
  opinionMaps,
  aiEnabled,
  flash,
  error,
}: {
  values: OpinionMapGenerateFormValues;
  topics: readonly Issue[];
  regions: readonly Region[];
  opinionMaps: readonly OpinionMap[];
  aiEnabled: boolean;
  flash?: string;
  error?: string;
}) {
  return (
    <>
      <PageHead
        title="AI で意見マップを作る"
        description="トピックと論点（是正 ⇔ 容認 で割れる問い）を渡すと、登録済み媒体がその論点をどう報じているかを AI が web リサーチして立場を配置する。下書きとして保存され、下の一覧から配信できる。"
        actions={
          <a className="btn btn--ghost" href="/issues">
            ← コンテンツ
          </a>
        }
      />

      <FlashMessage flash={flash} error={error} />

      {aiEnabled ? null : (
        <div className="alert" role="alert">
          意見マップの AI 生成には Anthropic の API キーが必要です。
          <a href="/settings/ai">AI 設定</a>で登録してください。
        </div>
      )}

      <form method="post" action="/opinion-maps/generate">
        <input type="hidden" name="id" value={values.id} />
        <div className="grid2">
          <div className="panel">
            <div className="panel-b">
              <div className="field">
                <label htmlFor="topicId">トピック</label>
                <select
                  className="select"
                  id="topicId"
                  name="topicId"
                  defaultValue={values.topicId}
                >
                  {topics.length === 0 ? <option value="">（トピックが未登録です）</option> : null}
                  {topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {t(topic.title, "ja") || topic.slug.value}
                    </option>
                  ))}
                </select>
                <div className="hint">意見マップはこのトピックに紐づく。</div>
              </div>
              <div className="field">
                <label htmlFor="question">論点（問い）</label>
                <textarea
                  className="textarea"
                  id="question"
                  name="question"
                  defaultValue={values.question}
                  placeholder="円安をどう評価すべきか？"
                  required
                />
                <div className="hint">是正すべき ⇔ 容認する で割れる問いにする。</div>
              </div>
              <div className="field">
                <label htmlFor="context">補足コンテキスト</label>
                <textarea
                  className="textarea"
                  id="context"
                  name="context"
                  defaultValue={values.context}
                  placeholder="家計負担 vs 輸出採算の対立軸。"
                />
                <div className="hint">見てほしい観点があれば書く。空でもよい。</div>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-b">
              <div className="field">
                <label htmlFor="regionId">配信地域</label>
                <select
                  className="select"
                  id="regionId"
                  name="regionId"
                  defaultValue={values.regionId}
                >
                  {regions.length === 0 ? <option value="">（地域が未登録です）</option> : null}
                  {regions.map((region) => (
                    <option key={region.id} value={region.id}>
                      {t(region.name, "ja")}
                    </option>
                  ))}
                </select>
                <div className="hint">立場の候補は登録済みの媒体マスタから選ばれる。</div>
              </div>
              <hr className="hr" />
              <div className="field hint">
                Anthropic のディープリサーチ（web 検索）で各媒体の報じ方を調べる。生成には十数秒〜1
                分ほどかかる。送信後はこのまま待つ。
              </div>
            </div>
          </div>
        </div>

        <div className={styles.formActions}>
          <button className="btn btn--primary" type="submit" disabled={!aiEnabled}>
            意見マップを生成する
          </button>
        </div>
      </form>

      <hr className="hr" />
      <h3>このトピックの意見マップ</h3>
      {opinionMaps.length === 0 ? (
        <p className="hint">まだありません。上のフォームから生成する。</p>
      ) : (
        opinionMaps.map((map) => (
          <div className="card" key={map.id}>
            <div className="card-b">
              <div className="field">
                <strong>{t(map.question, "ja")}</strong>
                <div className="hint">
                  {map.status === PublishStatus.Published ? "公開" : "下書き"} · 立場{" "}
                  {map.stances.length} 件
                </div>
              </div>
              <form method="post" action={`/opinion-maps/${map.id}/publish`}>
                <button className="btn btn--sm" type="submit">
                  配信
                </button>
              </form>
            </div>
          </div>
        ))
      )}
    </>
  );
}
