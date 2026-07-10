// design/ を GitHub Pages 用の静的サイト（デザインモック）として公開する。
// 実アプリ（clarisse.news）は Cloudflare。これは design/ の“見た目確認用ミラー”。
// PC 版に加え design/sp/ 配下のスマホ枠付きモバイルモックも同梱。素の HTML/CSS なので
// ビルドは「design/ を dist/ へ複製するだけ」。
import { cpSync, rmSync, writeFileSync } from "node:fs";

const OUT = "dist";

rmSync(OUT, { recursive: true, force: true });

// design/ をまるごと dist/ へ複製。ただし:
//  - .md の内部ドキュメント（REQUIREMENTS / DATA_MODEL）は非公開
//  - pc/admin（管理画面モック）は公開ミラーに載せない（reader のみ公開）
cpSync("design", OUT, {
  recursive: true,
  filter: (src) => {
    const p = src.replace(/\\/g, "/");
    if (p.endsWith(".md")) return false;
    if (p.includes("/pc/admin")) return false;
    return true;
  },
});
console.log("copied design/ -> dist/ (excluded .md, pc/admin)");

// Jekyll 処理を無効化（_ 始まりのファイルが無くても無害な保険）
writeFileSync(`${OUT}/.nojekyll`, "");
console.log("done.");
