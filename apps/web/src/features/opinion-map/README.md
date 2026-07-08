# feature: opinion-map

意見マップ（node × region ごとの outlet フレーミング／対立軸）の reader 側 UI 単位。

このフォルダに閉じるもの:
- `*.astro` コンポーネント（軸・陣営 camp・フレーミング・ボトムシート等）
- そのフィーチャ専用の表示ロジック

データは `@clarisse/db` の型付き read 経由で取得し、`src/lib/` にアクセス関数を足す。
ドメイン型は `@clarisse/domain`（`OpinionMap` / `OpinionCamp` / `Framing`）。
