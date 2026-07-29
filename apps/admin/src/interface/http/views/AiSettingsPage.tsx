import type { AiCredentialSummary } from "../../../application/ports/aiCredentialRepository.ts";
import { supportsEffort } from "../../../application/usecases/aiSettings/aiEffort.ts";
import { AI_MODEL_CATALOG } from "../../../application/usecases/aiSettings/aiModelCatalog.ts";
import { AiProvider } from "../../../application/usecases/aiSettings/aiProvider.ts";
import type { AiSettingsView } from "../../../application/usecases/aiSettings/getAiSettings.ts";
import { toAiSelectionValue } from "../schemas/aiSettingsInput.schema.ts";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { AI_EFFORT_OPTIONS, AI_PROVIDER_ENV_KEYS, AI_PROVIDER_LABELS } from "./domainLabels.ts";
import { formatDateTimeWithZone } from "./formatDateTime.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * モデル選択フォームの id。
 *
 * プロバイダのブロックには「キー登録フォーム」も入るが、form は入れ子にできない。そこで空の
 * `<form>` を 1 つ置き、各ブロックのラジオと保存ボタンは `form` 属性でそれに紐づける
 * （クライアント JS 無しで、キーとモデルを同じブロックに並べるための HTML 標準の手段）。
 */
const MODEL_FORM_ID = "ai-model-form";

/**
 * プロバイダごとの鍵の状態バッジ（登録済み / 開けない / 環境変数 / 未設定）。
 * @param props.credential - DB に登録済みのキーの要約。無ければ `undefined`。
 * @param props.fromEnv - 登録は無いが環境変数で使える状態なら `true`。
 * @returns 状態を表す pill の React 要素。
 */
function ProviderKeyStatus({
  credential,
  fromEnv,
}: {
  credential: AiCredentialSummary | undefined;
  fromEnv: boolean;
}) {
  if (credential?.usable) {
    return (
      <span className="pill pill--published">
        <span className="dot" />
        登録済み ····{credential.hint}（{formatDateTimeWithZone(credential.updatedAt)}）
      </span>
    );
  }
  if (credential) {
    return (
      <span className="pill pill--pending">
        <span className="dot" />
        マスタ鍵が合わず開けません（登録し直してください）
      </span>
    );
  }
  if (fromEnv) {
    return (
      <span className="pill pill--soft">
        <span className="dot" />
        環境変数から
      </span>
    );
  }
  return (
    <span className="pill pill--draft">
      <span className="dot" />
      未設定
    </span>
  );
}

/**
 * 1 プロバイダぶんのブロック（キーの登録状態・登録フォーム・そのキーで選べるモデル）。
 *
 * 「このキー ＝ このモデル選択肢」の対応が一目で分かるよう、キーとモデルを同じパネルに並べる。
 * キーが無いプロバイダのモデルは選べない（`disabled`）が、何を設定すれば使えるかは見せる。
 * @param props.provider - 対象のプロバイダ。
 * @param props.view - 使えるプロバイダ・登録済みキー・現在の設定（{@link AiSettingsView}）。
 * @returns プロバイダ 1 件ぶんのパネルの React 要素。
 */
function ProviderPanel({ provider, view }: { provider: AiProvider; view: AiSettingsView }) {
  const credential = view.credentials.find((c) => c.provider === provider);
  const usable = view.available.includes(provider);
  const selected = view.effective ? toAiSelectionValue(view.effective) : null;

  return (
    <section className="panel">
      <div className="panel-h">
        <h2>{AI_PROVIDER_LABELS[provider]}</h2>
        <span className="r">
          <ProviderKeyStatus credential={credential} fromEnv={usable && !credential?.usable} />
        </span>
      </div>
      <div className="panel-b">
        <div className="field">
          <label htmlFor={`apiKey-${provider}`}>API キー</label>
          <div className={styles.keyRow}>
            <form method="post" action="/settings/ai/credentials" className={styles.keyForm}>
              <input type="hidden" name="provider" value={provider} />
              <input
                className="input"
                id={`apiKey-${provider}`}
                name="apiKey"
                type="password"
                autoComplete="off"
                placeholder={credential ? "新しいキーで置き換える" : "キーを貼り付ける"}
                disabled={!view.canStoreKeys}
              />
              <button className="btn btn--sm" type="submit" disabled={!view.canStoreKeys}>
                登録
              </button>
            </form>
            {credential ? (
              <form method="post" action="/settings/ai/credentials/delete">
                <input type="hidden" name="provider" value={provider} />
                <button className="btn btn--sm btn--danger" type="submit">
                  削除
                </button>
              </form>
            ) : null}
          </div>
          <div className="hint">
            環境変数 <code className="mono">{AI_PROVIDER_ENV_KEYS[provider]}</code> でも渡せる（DB
            の登録が優先）。
          </div>
          {provider === AiProvider.Anthropic ? (
            <div className="hint">
              サブスク（Pro/Max）で使うなら <code className="mono">claude setup-token</code> の
              OAuth トークン（<code className="mono">sk-ant-oat…</code>）も貼れる。
              ※対話/個人利用向けのため、プロダクト用途は従量課金 API を推奨。
            </div>
          ) : null}
        </div>

        <div className="field">
          <span className={styles.fieldLabel}>
            {usable
              ? "このキーで使えるモデル"
              : `このキーで使えるモデル（${AI_PROVIDER_ENV_KEYS[provider]} 未設定のため選べません）`}
          </span>
          <div className={styles.modelChoices}>
            {AI_MODEL_CATALOG[provider].map((model) => {
              const value = toAiSelectionValue({ provider, model: model.id });
              return (
                <label className={styles.modelChoice} key={model.id}>
                  <input
                    type="radio"
                    form={MODEL_FORM_ID}
                    name="selection"
                    value={value}
                    defaultChecked={selected === value}
                    disabled={!usable}
                  />
                  <span className={styles.modelBody}>
                    <span className={styles.modelName}>
                      {model.label} <code className="mono">{model.id}</code>
                    </span>
                    <span className={styles.modelNote}>{model.note}</span>
                    {model.supportsEffort ? null : (
                      <span className={styles.modelNote}>
                        ※このモデルは思考の深さ（effort）に非対応です。
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * AI 設定ページ。生成に使うプロバイダ・モデル・思考の深さの選択と、API キーの登録をまとめて扱う。
 *
 * 管理画面は PC 前提なので**縦積み**にして、入力欄が横幅を使えるようにする。プロバイダごとに
 * 「キー ＋ そのキーで選べるモデル」を 1 パネルにまとめ、どのキーがどのモデルに対応するかを一目で
 * 分かるようにしている。キーは暗号化して DB に入る（平文は表示も返送もしない）。環境変数でも渡せるが、
 * DB の登録が優先される。
 *
 * 思考の深さ（effort）は**選択中のモデルが対応しているときだけ**出す（非対応モデルに渡すと API が
 * エラーを返すため）。非対応モデルを選んでいる間も設定値は hidden で保持し、対応モデルへ戻したときに
 * 選び直さなくてよいようにする。
 * @param props.view - 使えるプロバイダ・登録済みキー・現在の設定（{@link AiSettingsView}）。
 * @param props.flash - 直前の操作結果メッセージ。
 * @param props.error - 直前の失敗理由。
 * @returns 設定ページの React 要素。
 */
export function AiSettingsPage({
  view,
  flash,
  error,
}: {
  view: AiSettingsView;
  flash?: string;
  error?: string;
}) {
  const providers = Object.values(AiProvider);
  const noneAvailable = view.available.length === 0;
  const effortAvailable =
    view.effective !== null && supportsEffort(view.effective.provider, view.effective.model);

  return (
    <>
      <PageHead
        title="AI 設定"
        description="「AI で作る」で下書きを生成するときに使うプロバイダ・モデル・思考の深さ。API キーはこの画面から登録でき、暗号化して編集元（MariaDB）に保存する。"
      />

      <FlashMessage flash={flash} error={error} />

      {noneAvailable ? (
        <div className="error" role="alert">
          使える AI プロバイダがありません。いずれかのプロバイダで API キーを登録してください。
        </div>
      ) : null}

      {view.canStoreKeys ? null : (
        <div className="error" role="alert">
          <code className="mono">CLARISSE_SECRET_KEY</code>{" "}
          が未設定のため、ここからキーを登録できません（平文では保存しません）。
          <code className="mono">openssl rand -base64 32</code> で作った値を admin
          の環境変数に入れて再起動してください。
        </div>
      )}

      {/* モデル選択・思考の深さ・保存ボタンの入れ物。中身は form 属性で紐づける（入れ子 form を作らない）。 */}
      <form id={MODEL_FORM_ID} method="post" action="/settings/ai" />

      <div className={styles.settingsStack}>
        {providers.map((provider) => (
          <ProviderPanel key={provider} provider={provider} view={view} />
        ))}

        <section className="panel">
          <div className="panel-h">
            <h2>生成の設定</h2>
            <span className="r">保存すると以降の生成に使われる</span>
          </div>
          <div className="panel-b">
            {effortAvailable && view.effective ? (
              <div className="field">
                <label htmlFor="effort">思考の深さ（effort）</label>
                <select
                  className="select"
                  id="effort"
                  name="effort"
                  form={MODEL_FORM_ID}
                  defaultValue={view.effective.effort}
                >
                  {AI_EFFORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label} — {option.hint}
                    </option>
                  ))}
                </select>
                <div className="hint">
                  深いほど推論に時間とトークンを使う。因果マップやディープリサーチのように手数の要る生成は
                  <code className="mono">xhigh</code>、通常は <code className="mono">high</code>
                  、コスト重視なら <code className="mono">medium</code> /{" "}
                  <code className="mono">low</code> が目安。
                </div>
              </div>
            ) : (
              <div className="hint">
                {view.effective
                  ? `選択中のモデル（${view.effective.model}）は思考の深さ（effort）に非対応です。対応モデルを選ぶとここで設定できます。`
                  : "使えるプロバイダが無いため、思考の深さは設定できません。"}
                {view.effective ? (
                  <input
                    type="hidden"
                    form={MODEL_FORM_ID}
                    name="effort"
                    value={view.effective.effort}
                  />
                ) : null}
              </div>
            )}

            <div className={styles.formActions}>
              <button
                className="btn btn--primary"
                type="submit"
                form={MODEL_FORM_ID}
                disabled={noneAvailable}
              >
                保存
              </button>
              <a className="btn btn--ghost" href="/issues/generate">
                AI で作る →
              </a>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
