// admin サーバを esbuild でバンドルする（React JSX + CSS Modules を成立させるため）。
// @clarisse/*（TS ソース）はバンドルし、第三者（react/hono/drizzle 等）は external として実行時解決する。
// CSS Modules（*.module.css）はスコープ付きで dist/main.css に集約され、サーバが実行時に読んで各ページに inline する。
import { build, context } from "esbuild";

const external = [
  "@hono/node-server",
  "hono",
  "hono/*",
  "react",
  "react-dom",
  "react-dom/*",
  "react/*",
  "reflect-metadata",
  "tsyringe",
  "mysql2",
  "mysql2/*",
  "drizzle-orm",
  "drizzle-orm/*",
  "zod",
  "wrangler",
];

/** @type {import("esbuild").BuildOptions} */
const options = {
  entryPoints: ["src/main.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  outdir: "dist",
  jsx: "automatic",
  jsxImportSource: "react",
  external,
  // tsyringe のパラメータデコレータを有効化（emitDecoratorMetadata は使わず @inject 明示）。
  tsconfigRaw: {
    compilerOptions: { experimentalDecorators: true, useDefineForClassFields: false },
  },
  logLevel: "info",
};

if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("[esbuild] watching…");
} else {
  await build(options);
  console.log("[esbuild] built dist/");
}
