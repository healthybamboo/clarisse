import type { NotificationSettingsSummary } from "../../../application/ports/notificationSettingsRepository.ts";
import type { NotificationSettingsView } from "../../../application/usecases/notification/getNotificationSettings.ts";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { NOTIFICATION_EVENT_OPTIONS } from "./domainLabels.ts";
import { formatDateTimeWithZone } from "./formatDateTime.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 宛先の登録状態バッジ（登録済み / 開けない / 未設定）。
 * @param props.settings - 登録済み設定の要約。未登録なら `null`。
 * @returns 状態を表す pill の React 要素。
 */
function WebhookStatus({ settings }: { settings: NotificationSettingsSummary | null }) {
  if (settings?.usable) {
    return (
      <span className="pill pill--published">
        <span className="dot" />
        登録済み ····{settings.hint}（{formatDateTimeWithZone(settings.updatedAt)}）
      </span>
    );
  }
  if (settings) {
    return (
      <span className="pill pill--pending">
        <span className="dot" />
        マスタ鍵が合わず開けません（登録し直してください）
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
 * 通知設定ページ。Google Chat の Webhook 宛先の登録と、通知するイベントの選択をまとめて扱う。
 *
 * 宛先 URL は `?key=…` を含む秘密情報なので、**平文は画面に返さない**（登録済みかどうかと末尾数文字の
 * マスクだけ）。宛先は暗号化して編集元（MariaDB）に保存される。テスト送信は購読設定を見ずに
 * 「宛先が本当に届くか」だけを確かめる。
 * @param props.view - 登録状況と購読設定（{@link NotificationSettingsView}）。
 * @param props.flash - 直前の操作結果メッセージ。
 * @param props.error - 直前の失敗理由。
 * @returns 設定ページの React 要素。
 */
export function NotificationSettingsPage({
  view,
  flash,
  error,
}: {
  view: NotificationSettingsView;
  flash?: string;
  error?: string;
}) {
  const { settings } = view;
  const registered = settings !== null;

  return (
    <>
      <PageHead
        title="通知設定"
        description="運用の節目を Google Chat へ知らせる。Webhook URL はキーを含む秘密情報なので、暗号化して編集元（MariaDB）に保存し、画面には出さない。"
      />

      <FlashMessage flash={flash} error={error} />

      <div className="grid-2-1">
        <form method="post" action="/settings/notifications/events" className="panel">
          <div className="panel-h">
            <h2>通知するイベント</h2>
            <span className="r">選んだイベントだけ飛ぶ</span>
          </div>
          <div className="panel-b">
            {registered ? null : (
              <div className="error" role="alert">
                まず右の「Webhook URL」を登録してください（通知の宛先がありません）。
              </div>
            )}
            <div className={styles.checkList}>
              <label className="tcheck">
                <input
                  type="checkbox"
                  name="enabled"
                  value="on"
                  defaultChecked={settings?.enabled ?? true}
                />
                <span>
                  <b>通知を有効にする</b>
                  <div className="hint">外すと宛先を残したまま通知だけ止められる。</div>
                </span>
              </label>
              {NOTIFICATION_EVENT_OPTIONS.map((option) => (
                <label className="tcheck" key={option.value}>
                  <input
                    type="checkbox"
                    name="events"
                    value={option.value}
                    defaultChecked={settings?.events.includes(option.value) ?? true}
                  />
                  <span>
                    <b>{option.label}</b>
                    <div className="hint">{option.hint}</div>
                  </span>
                </label>
              ))}
            </div>
            <div className={styles.formActions}>
              <button className="btn btn--primary" type="submit" disabled={!registered}>
                保存
              </button>
            </div>
          </div>
        </form>

        <div className="panel">
          <div className="panel-h">
            <h2>Webhook URL</h2>
            <span className="r">暗号化して DB に保存する</span>
          </div>
          <div className="panel-b">
            {view.canStoreKeys ? null : (
              <div className="error" role="alert">
                <code className="mono">CLARISSE_SECRET_KEY</code>{" "}
                が未設定のため、ここから宛先を登録できません（平文では保存しません）。
                <code className="mono">openssl rand -base64 32</code> で作った値を admin
                の環境変数に入れて再起動してください。
              </div>
            )}
            <div className="field">
              <label htmlFor="webhookUrl">
                Google Chat の受信 Webhook
                <WebhookStatus settings={settings} />
              </label>
              <div className="frow">
                <form method="post" action="/settings/notifications/webhook" className="frow">
                  <input
                    className="input"
                    id="webhookUrl"
                    name="webhookUrl"
                    type="password"
                    autoComplete="off"
                    placeholder={registered ? "新しい URL で置き換える" : "URL を貼り付ける"}
                    disabled={!view.canStoreKeys}
                  />
                  <button className="btn btn--sm" type="submit" disabled={!view.canStoreKeys}>
                    登録
                  </button>
                </form>
                {registered ? (
                  <form method="post" action="/settings/notifications/webhook/delete">
                    <button className="btn btn--sm btn--danger" type="submit">
                      削除
                    </button>
                  </form>
                ) : null}
              </div>
              <div className="hint">
                Google Chat のスペース →「アプリと統合」→「Webhook」で作った URL（
                <code className="mono">https://chat.googleapis.com/v1/spaces/…/messages?key=…</code>
                ）をそのまま貼る。URL 自体がキーなので、登録後は表示しない。
              </div>
            </div>
            <form method="post" action="/settings/notifications/test">
              <button className="btn btn--ghost btn--sm" type="submit" disabled={!registered}>
                テスト送信
              </button>
              <div className="hint">
                有効/無効やイベントの選択に関係なく、登録した宛先へ 1 通だけ送って届くか確かめる。
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
