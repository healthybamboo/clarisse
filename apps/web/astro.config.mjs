// @ts-check

import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";

// SSR（output: "server"）で全ページをサーバ描画する。
// → 検索インデックス前提。SPA ではなく、HTML はサーバ側で完成させて返す。
// Cloudflare adapter が Worker を生成し、D1 バインディングは
// Astro.locals.runtime.env.DB から参照できる（platformProxy でローカルも同じ）。
export default defineConfig({
  output: "server",
  site: "https://clarisse.news",
  integrations: [react()],
  adapter: cloudflare({
    platformProxy: { enabled: true },
    imageService: "compile",
  }),
});
