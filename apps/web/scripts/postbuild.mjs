// astro build 後に dist/.assetsignore を書き出す。
// Workers Static Assets へアップロードする際、サーバ側バンドル(_worker.js)や
// ルーティング定義(_routes.json)を「公開アセット」として配らないための除外リスト。
import { writeFileSync } from "node:fs";

const OUT = new URL("../dist/.assetsignore", import.meta.url);
writeFileSync(OUT, "_worker.js\n_routes.json\n");
console.log("[postbuild] wrote dist/.assetsignore (_worker.js, _routes.json)");
