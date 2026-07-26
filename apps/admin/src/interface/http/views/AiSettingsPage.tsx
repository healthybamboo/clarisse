import type { AiCredentialSummary } from "../../../application/ports/aiCredentialRepository.ts";
import { AI_MODEL_CATALOG } from "../../../application/usecases/aiSettings/aiModelCatalog.ts";
import { AiProvider } from "../../../application/usecases/aiSettings/aiProvider.ts";
import type { AiSettingsView } from "../../../application/usecases/aiSettings/getAiSettings.ts";
import { toAiSelectionValue } from "../schemas/aiSettingsInput.schema.ts";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { AI_PROVIDER_ENV_KEYS, AI_PROVIDER_LABELS } from "./domainLabels.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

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
        登録済み ····{credential.hint}（{credential.updatedAt.slice(0, 16)} UTC）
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
 * AI 設定ページ。生成に使うプロバイダ・モデルの選択と、API キーの登録をまとめて扱う。
 *
 * 選べるのは鍵が入っているプロバイダだけ（他は `disabled` の optgroup として残し、「何を設定すれば
 * 使えるようになるか」を見せる）。キーは**この画面から登録**でき、暗号化して DB に入る（平文は
 * 表示も返送もしない）。環境変数でも渡せるが、DB の登録が優先される。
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

  return (
    <>
      <PageHead
        title="AI 設定"
        description="「AI で作る」で下書きを生成するときに使うプロバイダとモデル。API キーはこの画面から登録でき、暗号化して編集元（MariaDB）に保存する。"
      />

      <FlashMessage flash={flash} error={error} />

      {noneAvailable ? (
        <div className="error" role="alert">
          使える AI プロバイダがありません。右の「API キー」からいずれかのキーを登録してください。
        </div>
      ) : null}

      <div className="grid-2-1">
        <form method="post" action="/settings/ai" className="panel">
          <div className="panel-h">
            <h2>生成に使うモデル</h2>
            <span className="r">保存すると以降の生成に使われる</span>
          </div>
          <div className="panel-b">
            <div className="field">
              <label htmlFor="selection">プロバイダ / モデル</label>
              <select
                className="select"
                id="selection"
                name="selection"
                defaultValue={view.effective ? toAiSelectionValue(view.effective) : undefined}
                disabled={noneAvailable}
              >
                {providers.map((provider) => {
                  const usable = view.available.includes(provider);
                  return (
                    <optgroup
                      key={provider}
                      label={
                        usable
                          ? AI_PROVIDER_LABELS[provider]
                          : `${AI_PROVIDER_LABELS[provider]}（${AI_PROVIDER_ENV_KEYS[provider]} 未設定）`
                      }
                      disabled={!usable}
                    >
                      {AI_MODEL_CATALOG[provider].map((model) => (
                        <option
                          key={model.id}
                          value={toAiSelectionValue({ provider, model: model.id })}
                        >
                          {model.label} — {model.id}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              <div className="hint">
                同じ主題を別のモデルで生成し直せば、因果の組み方の違いを見比べられる。
              </div>
            </div>

            <div className={styles.formActions}>
              <button className="btn btn--primary" type="submit" disabled={noneAvailable}>
                保存
              </button>
              <a className="btn btn--ghost" href="/issues/generate">
                AI で作る →
              </a>
            </div>
          </div>
        </form>

        <div className="panel">
          <div className="panel-h">
            <h2>API キー</h2>
            <span className="r">暗号化して DB に保存する</span>
          </div>
          <div className="panel-b">
            {view.canStoreKeys ? null : (
              <div className="error" role="alert">
                <code className="mono">CLARISSE_SECRET_KEY</code>{" "}
                が未設定のため、ここからキーを登録できません（平文では保存しません）。
                <code className="mono">openssl rand -base64 32</code> で作った値を admin
                の環境変数に入れて再起動してください。
              </div>
            )}
            {providers.map((provider) => {
              const credential = view.credentials.find((c) => c.provider === provider);
              return (
                <div className="field" key={provider}>
                  <label htmlFor={`apiKey-${provider}`}>
                    {AI_PROVIDER_LABELS[provider]}
                    <ProviderKeyStatus
                      credential={credential}
                      fromEnv={view.available.includes(provider) && !credential?.usable}
                    />
                  </label>
                  <div className="frow">
                    <form method="post" action="/settings/ai/credentials" className="frow">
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
                    環境変数 <code className="mono">{AI_PROVIDER_ENV_KEYS[provider]}</code>{" "}
                    でも渡せる（DB の登録が優先）。
                  </div>
                  {provider === AiProvider.Anthropic ? (
                    <div className="hint">
                      サブスク（Pro/Max）で使うなら <code className="mono">claude setup-token</code>{" "}
                      の OAuth トークン（<code className="mono">sk-ant-oat…</code>）も貼れる。
                      ※対話/個人利用向けのため、プロダクト用途は従量課金 API を推奨。
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
