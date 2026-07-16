import devServer from "@hono/vite-dev-server";
import { defineConfig } from "vite";

// admin は Hono の Node SSR サーバ。dev は @hono/vite-dev-server が Vite 上でアプリを走らせ
// （TS/JSX/CSS Modules を変換 ＋ HMR/フルリロード）、prod は `vite build --ssr` で main.ts を
// バンドルして `node dist/main.js` で起動する（serve() は composition 側が持つ）。
export default defineConfig({
  plugins: [
    // dev: 合成モジュール（app.ts が `export default app`）を Vite dev サーバで配信する。
    devServer({ entry: "src/app.ts" }),
  ],
  // dev サーバのポート（prod は main.ts が config(PORT) で listen する）。
  server: { port: 8787 },
  // ワークスペースの @clarisse/* は TS ソースなのでバンドルに取り込む（externalだと Node が .ts を
  // 解決できない）。third-party（react/hono/mysql2/drizzle/tsyringe/wrangler 等）は external のまま。
  ssr: { noExternal: [/^@clarisse\//] },
  build: {
    ssr: "src/main.ts",
    outDir: "dist",
    emptyOutDir: true,
    target: "node22",
    rollupOptions: { output: { entryFileNames: "main.js" } },
  },
});
