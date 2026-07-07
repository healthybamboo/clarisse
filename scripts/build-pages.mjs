// design/ をそのまま GitHub Pages 用の静的サイトとして公開する。
// PC 版ページに加え、design/sp/ 配下にスマホ枠付きのモバイルモックを同梱している。
// いずれも素の HTML/CSS なので、ビルドは「design/ を dist/ へ複製するだけ」。
import { cpSync, writeFileSync, rmSync } from "node:fs";

const OUT = "dist";

rmSync(OUT, { recursive: true, force: true });

// design/ をまるごと dist/ へ複製（.md の内部ドキュメントは公開対象外）
cpSync("design", OUT, {
  recursive: true,
  filter: (src) => !src.endsWith(".md"),
});
console.log("copied design/ -> dist/");

// Jekyll 処理を無効化（_ 始まりのファイルが無くても無害な保険）
writeFileSync(`${OUT}/.nojekyll`, "");
console.log("done.");
