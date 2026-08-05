/// <reference types="astro/client" />

// Cloudflare の runtime バインディング（wrangler.toml と対応）。
interface Env {
  DB: D1Database;
  // 初期セットアップ時のみの簡易 Basic 認証（"user:pass"）。未設定なら素通し。
  BASIC_AUTH?: string;
  // Cloudflare Web Analytics のサイトトークン。未設定なら計測ビーコンを出さない。
  // HTML に出る公開値なので secret ではなく vars で持たせる。
  CF_BEACON_TOKEN?: string;
}

type Runtime = import("@astrojs/cloudflare").Runtime<Env>;

declare namespace App {
  interface Locals extends Runtime {
    // middleware が解決した表示ロケール（?lang > cookie > Accept-Language > 既定 en）。
    locale: import("@clarisse/i18n").Locale;
  }
}
