import { defineConfig } from "vitest/config";

// .tsx を React の automatic runtime で変換する（コンポーネントの server render テスト用）。
export default defineConfig({
  esbuild: { jsx: "automatic", jsxImportSource: "react" },
});
