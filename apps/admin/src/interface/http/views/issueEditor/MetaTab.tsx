import { type Category, ImageProvenance, type Issue, NodePosition } from "@clarisse/domain";
import { type I18nText, t } from "@clarisse/i18n";
import { IMAGE_PROVENANCE_OPTIONS, PUBLISH_STATUS_OPTIONS } from "../domainLabels.ts";
import styles from "../ui.module.css";
import type { EditorGraph } from "./editorGraph.viewModel.ts";

/**
 * 「メタ」タブ。Issue 本体（因果マップ以外）を構造化フォームで編集する。
 *
 * ドメインの {@link Issue} が持つ項目（＋記事の画像）を出す。画像はファイル入稿なので、
 * urlencoded のメタフォームとは別の multipart フォームで扱う（フォームは入れ子にできないため兄弟に置く）。
 *
 * 並びは「本文（タイトル・リード文）」→「分類と公開（slug・カテゴリ・状態・日時・注目ノード）」の
 * 縦積み。長文の本文は横幅いっぱいを 1 パネルで使い、短い項目だけを別パネルの 2 列にまとめる。
 * @param props.issue - 編集対象の {@link Issue}。
 * @param props.categories - カテゴリ選択肢。
 * @param props.canUploadImage - 画像保管（R2）が設定済みで入稿できるなら `true`。
 * @param props.canGenerateImage - AI 画像生成が使えるなら `true`（使えなければ導線を出さない）。
 * @returns メタタブの React 要素。
 */
export function MetaTab({
  issue,
  graph,
  categories,
  canUploadImage,
  canGenerateImage,
}: {
  issue: Issue;
  graph: EditorGraph;
  categories: readonly Category[];
  canUploadImage: boolean;
  canGenerateImage: boolean;
}) {
  return (
    // stack で縦にリズム（gap）を作る。メタフォームと画像セクションが密着しないようにする。
    <div className="stack">
      <form method="post" action={`/issues/${issue.id}/meta`}>
        <input type="hidden" name="id" value={issue.id} />
        {/* 本文（タイトル・リード文）は横幅いっぱいの縦積み。i18n は上が EN・下が JA。 */}
        <div className="stack">
          <div className="panel">
            <div className="panel-h">
              <h2>本文</h2>
              <span className="r">上が English・下が 日本語</span>
            </div>
            <div className="panel-b">
              <div className="field">
                <label htmlFor="titleEn">タイトル (i18n)</label>
                <div className="i18n">
                  <div className="lc">
                    <input
                      className="input"
                      id="titleEn"
                      name="titleEn"
                      defaultValue={issue.title.en}
                      aria-label="タイトル English"
                    />
                    <span className="lg">EN</span>
                  </div>
                  <div className="lc">
                    <input
                      className="input"
                      id="titleJa"
                      name="titleJa"
                      defaultValue={issue.title.ja}
                      aria-label="タイトル 日本語"
                    />
                    <span className="lg">JA</span>
                  </div>
                </div>
              </div>
              <div className="field">
                <label htmlFor="leadEn">リード文 (i18n)</label>
                <div className="i18n">
                  <div className="lc">
                    <textarea
                      className="textarea textarea--tall"
                      id="leadEn"
                      name="leadEn"
                      defaultValue={issue.lead.en}
                      aria-label="リード文 English"
                    />
                    <span className="lg">EN</span>
                  </div>
                  <div className="lc">
                    <textarea
                      className="textarea textarea--tall"
                      id="leadJa"
                      name="leadJa"
                      defaultValue={issue.lead.ja}
                      aria-label="リード文 日本語"
                    />
                    <span className="lg">JA</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 短い項目（slug・分類・日時）は本文と切り離して 2 列にまとめる。 */}
          <div className="panel">
            <div className="panel-h">
              <h2>分類と公開</h2>
              <span className="r">短い項目</span>
            </div>
            <div className="panel-b">
              <div className="grid2">
                <div className="field">
                  <label htmlFor="slug">スラッグ</label>
                  <input
                    className="input"
                    id="slug"
                    name="slug"
                    defaultValue={issue.slug.value}
                    autoComplete="off"
                  />
                  <div className="hint">URL に使う一意な識別子。英小文字・数字・ハイフン。</div>
                </div>
                <div className="field">
                  <label htmlFor="categoryId">カテゴリ</label>
                  <select
                    className="select"
                    id="categoryId"
                    name="categoryId"
                    defaultValue={issue.categoryId}
                  >
                    {categories.length === 0 ? (
                      <option value={issue.categoryId}>（カテゴリ未登録）</option>
                    ) : null}
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {t(category.name, "ja")}
                      </option>
                    ))}
                  </select>
                  <div className="hint">
                    配信するにはカテゴリが公開済みである必要がある（公開の閉包）。
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="status">公開状態</label>
                  <select className="select" id="status" name="status" defaultValue={issue.status}>
                    {PUBLISH_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="publishedAt">公開日時</label>
                  <input
                    className="input"
                    id="publishedAt"
                    name="publishedAt"
                    defaultValue={issue.publishedAt ?? ""}
                    placeholder="2026-07-03T09:12:00Z"
                    autoComplete="off"
                  />
                  <div className="hint">ISO 8601 UTC。空なら未公開として扱う。</div>
                </div>
                <div className="field">
                  <label htmlFor="focalNode">注目ノード</label>
                  <input
                    className="input"
                    id="focalNode"
                    defaultValue={t(focalTitle(graph, issue), "ja")}
                    disabled
                  />
                  <div className="hint">
                    注目ノードはイシューにちょうど 1 つ。「因果マップ」タブで編集する。
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.formActions}>
            <button className="btn btn--primary" type="submit">
              メタを保存
            </button>
            <a className="btn btn--ghost" href="/issues">
              一覧へ戻る
            </a>
          </div>
        </div>
      </form>

      <HeroImageSection
        issue={issue}
        canUploadImage={canUploadImage}
        canGenerateImage={canGenerateImage}
      />
    </div>
  );
}

/**
 * 記事の画像（見出し画像）のセクション（メタフォームの外＝別 form）。
 *
 * 現在の画像のプレビューと、選ぶだけでアップロードされる差し替え、そして削除を出す。R2 未設定なら
 * 入稿を無効化して理由を出す。保存した画像は公開後に読者側の一覧・記事上部に出る。
 *
 * ファイル選択は `data-autosubmit` を付けて「選んだ時点で送信」にする（スクリプトは
 * {@link ConsoleShell} が 1 つだけ持つ）。JS 無効時は `data-autosubmit-fallback` の
 * アップロードボタンがそのまま残るので、従来どおり 2 段階で入稿できる。
 * @param props.issue - 編集対象の {@link Issue}。
 * @param props.canUploadImage - R2 が設定済みなら `true`。
 * @param props.canGenerateImage - AI 画像生成（OpenAI の鍵 ＋ R2）が使えるなら `true`。
 * @returns 記事の画像セクションの React 要素。
 */
function HeroImageSection({
  issue,
  canUploadImage,
  canGenerateImage,
}: {
  issue: Issue;
  canUploadImage: boolean;
  canGenerateImage: boolean;
}) {
  const hasImage = issue.heroImageUrl !== null;
  const isAiGenerated = issue.heroImageProvenance === ImageProvenance.AiGenerated;
  return (
    <div className="panel" id={SECTION_ID}>
      <div className="panel-h">
        <h2>記事の画像</h2>
        <span className="r">公開後に一覧・記事上部の見出し画像として出る</span>
      </div>
      <div className="panel-b">
        <div className={styles.imageRow}>
          {issue.heroImageUrl ? (
            <div className={styles.imagePreview}>
              {/* R2/CDN が referer で弾く配信設定でも読めるよう、reader と同じ扱いにする。 */}
              <img
                className={styles.imageThumb}
                src={issue.heroImageUrl}
                alt="いま設定されている記事の画像"
                referrerPolicy="no-referrer"
              />
              {/* 画像が出ないとき、URL が悪いのか配信が悪いのかを見分けられるよう URL 自体を出す
                  （プレビューだけだと「なぜか出ない」で止まる）。 */}
              <a
                className={styles.imageUrl}
                href={issue.heroImageUrl}
                target="_blank"
                rel="noreferrer"
              >
                {issue.heroImageUrl}
              </a>
            </div>
          ) : (
            <div className={styles.imageEmpty}>画像なし</div>
          )}

          <div className={styles.imageActions}>
            {canUploadImage ? (
              <form
                method="post"
                action={`/issues/${issue.id}/hero`}
                encType="multipart/form-data"
                className={styles.pickerForm}
              >
                {/* label で入力全体を包むので、枠のどこを押してもファイル選択が開く（JS 不要）。 */}
                <label className={styles.picker}>
                  <input
                    className={styles.pickerInput}
                    type="file"
                    name="image"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                    required
                    data-autosubmit=""
                  />
                  <span className={styles.pickerTitle}>
                    {hasImage ? "画像を選んで差し替える" : "画像を選ぶ"}
                  </span>
                  <span className={styles.pickerHint}>選ぶとそのままアップロードされます</span>
                </label>
                <button className="btn btn--sm" type="submit" data-autosubmit-fallback="">
                  アップロード
                </button>
              </form>
            ) : (
              <div className="error" role="alert">
                画像の保管先（R2）が未設定のためアップロードできません。
                <code className="mono">R2_ACCOUNT_ID</code> など 5 つの環境変数を設定してください。
              </div>
            )}

            {canGenerateImage ? (
              // 画像があるときは置き換えになるので確認を挟む。admin はクライアント JS を出さない
              // ので、`:target` で開く CSS だけのポップアップにする（画面遷移させない）。
              // 無いときは失うものが無いので、そのまま生成して保存する。
              hasImage ? (
                <div className={styles.generateRow}>
                  <a className="btn btn--sm" href={`#${CONFIRM_ID}`}>
                    AI で作り直す
                  </a>
                  <span className={styles.pickerHint}>いまの画像は置き換わります</span>
                </div>
              ) : (
                <form
                  className={styles.generateRow}
                  method="post"
                  action={`/issues/${issue.id}/hero/generate`}
                >
                  <button className="btn btn--sm" type="submit">
                    AI で画像を作る
                  </button>
                  <span className={styles.pickerHint}>見出しとリード文から生成します</span>
                </form>
              )
            ) : (
              // 使えないときも導線の場所は残す。丸ごと隠すと「機能が無い」と読めてしまい、
              // 設定すれば使えることに気づけない。
              <div className={styles.pickerHint}>
                AI で画像を作るには OpenAI の API キーと画像の保管先（R2）が要ります（
                <a href="/settings/ai">AI 設定</a>）。
              </div>
            )}

            {hasImage ? (
              <form method="post" action={`/issues/${issue.id}/hero/delete`}>
                <button className="btn btn--sm btn--danger" type="submit">
                  画像を削除
                </button>
              </form>
            ) : null}
          </div>
        </div>
        {/* 補足は本文と同じ大きさで並べると主役（プレビューと操作）が埋もれる。1 行に畳んで小さく置く。 */}
        <p className={styles.imageNote}>
          JPEG / PNG / WebP / AVIF / GIF・5 MiB まで。公開前ならいつでも差し替え・削除できます。
        </p>

        <div className={styles.provenanceBlock}>
          <div className={styles.provenanceLabel}>画像の出所</div>
          {/* 既定の select ではなく選択肢を並べる。3〜4 個しかない排他選択は、開いて選ぶより
              一目で全部見えて 1 クリックで決まる方が速い。選んだ時点で送信する
              （{@link ConsoleShell} の data-autosubmit。JS 無効なら下のボタンが残る）。 */}
          <form method="post" action={`/issues/${issue.id}/hero/provenance`}>
            <div className={styles.provenanceChoices}>
              {IMAGE_PROVENANCE_OPTIONS.map((option) => (
                <label className={styles.provenanceChoice} key={option.value || "none"}>
                  <input
                    type="radio"
                    name="provenance"
                    value={option.value}
                    defaultChecked={(issue.heroImageProvenance ?? "") === option.value}
                    data-autosubmit=""
                  />
                  {option.label}
                </label>
              ))}
            </div>
            <button className="btn btn--sm" type="submit" data-autosubmit-fallback="">
              出所を保存
            </button>
          </form>
          <p className={styles.imageNote}>
            AI で作った画像は自動で「AI生成」になります。別のツールで作った AI
            画像を入稿したときも、 ここで印を付けてください。
            {isAiGenerated ? "いまは読者に「AI生成画像」と表示されます。" : ""}
          </p>
        </div>

        {hasImage ? <GenerateConfirmDialog issue={issue} /> : null}
      </div>
    </div>
  );
}

/** 確認ポップアップの id（`:target` で開くのでリンク先と一致させる）。 */
const CONFIRM_ID = "hero-generate-confirm";
/** 画像セクションの id。閉じる先に使う（`:target` を外すと同時に元の位置へ戻す）。 */
const SECTION_ID = "hero-image";

/**
 * AI 生成の確認ポップアップ（**すでに画像があるときだけ**出す）。
 *
 * 生成は今ある画像を置き換える操作で、置き換えた元の画像は画面からは戻せない——ボタン 1 つで走ると
 * 押し間違いがそのまま作り直しになる。admin はクライアント JS を出さないので、`:target`（URL の
 * ハッシュ）だけで開閉する。JS 無効でも同じように動く。
 * @param props.issue - 対象の {@link Issue}（見出し・リード文が指示文になる）。
 * @returns 確認ポップアップの React 要素。
 */
function GenerateConfirmDialog({ issue }: { issue: Issue }) {
  return (
    <div className={styles.modal} id={CONFIRM_ID} role="dialog" aria-modal="true">
      {/* 枠の外を押したら閉じる（`:target` を外す）。 */}
      <a className={styles.modalDismiss} href={`#${SECTION_ID}`} aria-label="閉じる">
        <span />
      </a>
      <div className={styles.modalCard}>
        <h3 className={styles.modalTitle}>AI で画像を作り直す</h3>
        <p className={styles.modalBody}>
          いまの画像は<b>置き換わります</b>。元の画像はこの画面からは戻せません。
        </p>
        <p className={styles.imageNote}>
          見出し「{t(issue.title, "ja")}」とリード文から生成します。出来上がる絵は毎回変わり、
          出所は「AI生成」として記録されます。
        </p>
        <div className={styles.modalActions}>
          <form method="post" action={`/issues/${issue.id}/hero/generate`}>
            <button className="btn btn--primary btn--sm" type="submit">
              置き換えて生成する
            </button>
          </form>
          <a className="btn btn--ghost btn--sm" href={`#${SECTION_ID}`}>
            やめる
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * 焦点ノードの見出しを取り出す（表示専用）。
 * @param graph - 編集中のグラフ（{@link EditorGraph}）。
 * @param issue - 対象の {@link Issue}（フォールバック用）。
 * @returns 焦点ノードの見出し（{@link I18nText}）。見つからなければ Issue の見出し。
 */
function focalTitle(graph: EditorGraph, issue: Issue): I18nText {
  const focal = graph.nodes.find((node) => node.position === NodePosition.Focal);
  return focal?.title ?? issue.title;
}
