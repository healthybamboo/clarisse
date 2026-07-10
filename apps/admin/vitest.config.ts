import { defineConfig } from "vitest/config";

// tsyringe のデコレータは reflect-metadata を要求するため、全テストで先に読み込む。
export default defineConfig({
  test: {
    setupFiles: ["reflect-metadata"],
  },
});
