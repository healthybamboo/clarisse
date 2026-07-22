import { AI_MODEL_CATALOG } from "../../../application/usecases/aiSettings/aiModelCatalog.ts";
import { AiProvider } from "../../../application/usecases/aiSettings/aiProvider.ts";
import type { AiSettingsView } from "../../../application/usecases/aiSettings/getAiSettings.ts";
import { toAiSelectionValue } from "../schemas/aiSettingsInput.schema.ts";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { AI_PROVIDER_ENV_KEYS, AI_PROVIDER_LABELS } from "./domainLabels.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * AI 設定ページ。生成に使うプロバイダとモデルを 1 つのセレクトで選ぶ。
 *
 * 選べるのは API キーが入っているプロバイダだけ（他は `disabled` の optgroup として残し、
 * 「何を設定すれば使えるようになるか」を見せる）。鍵の値はここでは扱わない — env/Secrets に置く。
 * @param props.view - 使えるプロバイダと現在の設定（{@link AiSettingsView}）。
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
        description="「AI で作る」で下書きを生成するときに使うプロバイダとモデル。API キーは環境変数（Secrets）で渡し、ここでは選択だけを保存する。"
      />

      <FlashMessage flash={flash} error={error} />

      {noneAvailable ? (
        <div className="error" role="alert">
          使える AI プロバイダがありません。下表の環境変数のいずれかを admin
          に設定して再起動してください。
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
          </div>
          <div className="panel-b flush scroll-x">
            <table className="table">
              <thead>
                <tr>
                  <th>プロバイダ</th>
                  <th>環境変数</th>
                  <th>状態</th>
                </tr>
              </thead>
              <tbody>
                {providers.map((provider) => (
                  <tr key={provider}>
                    <td className="ttl">{AI_PROVIDER_LABELS[provider]}</td>
                    <td className="mono muted">{AI_PROVIDER_ENV_KEYS[provider]}</td>
                    <td>
                      {view.available.includes(provider) ? (
                        <span className="pill pill--published">
                          <span className="dot" />
                          設定済み
                        </span>
                      ) : (
                        <span className="pill pill--draft">
                          <span className="dot" />
                          未設定
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
