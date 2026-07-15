import { defineConfig } from "vitest/config";

// admin のユニットテスト: JSX は React 自動ランタイム、CSS Modules は Vite が解決する。
// tsyringe（@injectable）が使う reflect-metadata を各テスト前に読み込む。
export default defineConfig({
  esbuild: { jsx: "automatic", jsxImportSource: "react" },
  test: { environment: "node", setupFiles: ["reflect-metadata"] },
});
