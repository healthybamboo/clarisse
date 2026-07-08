# feature: causal-map

因果マップ（cause → focus → future の重み付き DAG）の reader 側 UI 単位。

このフォルダに閉じるもの:
- `*.astro` コンポーネント（ノード／エッジ／マップ描画）
- そのフィーチャ専用の表示ロジック

データは `@clarisse/db` の型付き read 経由で取得し、`src/lib/` にアクセス関数を足す
（ページからは直接 D1 を触らない）。ドメイン型は `@clarisse/domain`（`CausalNode` / `CausalEdge`）。
