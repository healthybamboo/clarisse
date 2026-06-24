// specs/ の JSX モックを GitHub Pages 用の静的サイトにビルドする。
// ローカルに node 環境を用意したくないので、GitHub Actions 上でのみ実行する想定。
// （react / react-dom / esbuild は Actions 側で都度 npm install する）
import { build } from "esbuild";
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from "node:fs";

const OUT = "dist";
const BRAND = {
  bg: "#EAEDE5", panel: "#FFFFFF", line: "#CFD6C9",
  ink: "#293330", muted: "#697670", ember: "#C8431F", accent: "#5C8C4E",
};

// ビルド対象。sp = スマホ向け UI モック / pc = PC 向け UI モック。
const targets = [
  {
    name: "sp",
    file: "specs/clarisse-mobile-full.jsx",
    title: "Clarisse — スマホ版 UI モック",
    // スマホ実機相当の幅に収めて中央に置く
    bodyStyle: "display:flex;justify-content:center;background:#1c211f;",
    rootStyle: "width:100%;max-width:430px;min-height:100vh;background:" + BRAND.bg + ";box-shadow:0 0 60px rgba(0,0,0,.35);",
  },
  {
    name: "pc",
    file: "specs/clarisse-desktop.jsx",
    title: "Clarisse — PC 版 UI モック",
    bodyStyle: "background:" + BRAND.bg + ";",
    rootStyle: "min-height:100vh;",
  },
];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

function pageHtml({ title, name, bodyStyle, rootStyle }) {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:${BRAND.bg};font-family:-apple-system,BlinkMacSystemFont,"Hiragino Sans","Noto Sans JP",sans-serif;}
  body{${bodyStyle}}
  #root{${rootStyle}}
</style>
</head>
<body>
  <div id="root"></div>
  <script src="./${name}.js"></script>
</body>
</html>
`;
}

for (const t of targets) {
  // App をマウントするだけのエントリを生成（JSX は使わず createElement で起動）
  const entry = `entry-${t.name}.jsx`;
  writeFileSync(
    entry,
    [
      `import React from "react";`,
      `import { createRoot } from "react-dom/client";`,
      `import App from "./${t.file}";`,
      `createRoot(document.getElementById("root")).render(React.createElement(App));`,
      ``,
    ].join("\n"),
  );

  await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    sourcemap: false,
    outfile: `${OUT}/${t.name}.js`,
    loader: { ".jsx": "jsx" }, // 既定の classic 変換 + 各ファイルの import React で動く
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "info",
  });

  writeFileSync(`${OUT}/${t.name}.html`, pageHtml(t));
  console.log(`built ${t.name}.html`);
}

// ロゴ SVG はそのまま配置
copyFileSync("specs/clarisse-logo.svg", `${OUT}/clarisse-logo.svg`);

// ランディング（3 つの成果物への入口）
const index = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Clarisse — モック一覧</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;background:${BRAND.bg};color:${BRAND.ink};
       font-family:-apple-system,BlinkMacSystemFont,"Hiragino Sans","Noto Sans JP",sans-serif;
       display:flex;flex-direction:column;align-items:center;padding:48px 20px;}
  header{display:flex;flex-direction:column;align-items:center;gap:14px;margin-bottom:40px;text-align:center;}
  header img{width:120px;height:auto;}
  h1{margin:0;font-size:26px;letter-spacing:.04em;}
  p.lead{margin:0;color:${BRAND.muted};font-size:14px;}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px;width:100%;max-width:860px;}
  a.card{display:flex;flex-direction:column;gap:8px;text-decoration:none;color:inherit;
         background:${BRAND.panel};border:1px solid ${BRAND.line};border-radius:16px;padding:24px;
         transition:transform .12s ease, box-shadow .12s ease;}
  a.card:hover{transform:translateY(-3px);box-shadow:0 10px 30px rgba(41,51,48,.12);}
  .emoji{font-size:34px;}
  .card h2{margin:0;font-size:17px;}
  .card span{font-size:13px;color:${BRAND.muted};}
  .card .go{margin-top:6px;font-size:12px;color:${BRAND.ember};font-weight:600;}
  footer{margin-top:48px;font-size:11px;color:${BRAND.muted};}
</style>
</head>
<body>
  <header>
    <img src="./clarisse-logo.svg" alt="Clarisse logo">
    <h1>Clarisse モック</h1>
    <p class="lead">specs/ の JSX を GitHub Actions 上でビルドして公開しています</p>
  </header>
  <div class="grid">
    <a class="card" href="./sp.html">
      <div class="emoji">📱</div>
      <h2>スマホ版 UI モック</h2>
      <span>フォーカス移動モデルのモバイル UI</span>
      <span class="go">開く →</span>
    </a>
    <a class="card" href="./pc.html">
      <div class="emoji">🖥️</div>
      <h2>PC 版 UI モック</h2>
      <span>横幅に展開したデスクトップ UI</span>
      <span class="go">開く →</span>
    </a>
    <a class="card" href="./clarisse-logo.svg">
      <div class="emoji">🎨</div>
      <h2>ロゴ</h2>
      <span>Clarisse ロゴ（SVG）</span>
      <span class="go">開く →</span>
    </a>
  </div>
  <footer>built from specs/ · GitHub Pages</footer>
</body>
</html>
`;
writeFileSync(`${OUT}/index.html`, index);
console.log("built index.html");

// Jekyll 処理を無効化（_ 始まりのファイルが無くても無害な保険）
writeFileSync(`${OUT}/.nojekyll`, "");
