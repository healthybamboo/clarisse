/// <reference types="astro/client" />

// Cloudflare の runtime バインディング（wrangler.toml と対応）。
interface Env {
  DB: D1Database;
  // 初期セットアップ時のみの簡易 Basic 認証（"user:pass"）。未設定なら素通し。
  BASIC_AUTH?: string;
  // Cloudflare Web Analytics のサイトトークン。未設定なら計測ビーコンを出さない。
  // HTML に出る公開値なので secret ではなく vars で持たせる。
  CF_BEACON_TOKEN?: string;
  // Google AdSense の発行元 ID（`ca-pub-…`）。未設定なら広告スクリプトも枠も出さない。
  ADSENSE_CLIENT?: string;
  // 広告ユニットの枠 ID。トップ用と記事用で分ける（同じ枠を使い回すと計測が混ざる）。
  // 発行元 ID と両方そろった枠だけが表示される。
  ADSENSE_SLOT_TOP?: string;
  ADSENSE_SLOT_ARTICLE?: string;
  // 広告の表示・クリックを数える Analytics Engine。未バインドなら計測しない（画面は動く）。
  AE?: AnalyticsEngineDataset;
}

type Runtime = import("@astrojs/cloudflare").Runtime<Env>;

declare namespace App {
  interface Locals extends Runtime {
    // middleware が解決した表示ロケール（?lang > cookie > Accept-Language > 既定 en）。
    locale: import("@clarisse/i18n").Locale;
  }
}
