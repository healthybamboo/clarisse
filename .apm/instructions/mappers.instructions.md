---
applyTo: "**/*.{ts,tsx}"
description: "Mapper<S,T> / DualMapper<S1,S2,T> — the required contract and naming for all data mapping"
---

## データマッピング規約（Mapper）

型 A から型 B への変換は、必ず共通インタフェース `Mapper` / `DualMapper` を実装した
**マッパークラス**で行う。インラインの変換関数や手続き的な写像を各所に散らさない。
インタフェース定義は `@clarisse/domain`（純粋・I/O なし）に置く。

### インタフェース
```ts
/** 単一ソース S を ターゲット T へ写す。 */
export interface Mapper<S, T> {
  map(source: S): T;
}

/** 2 つのソース S1・S2 を 1 つの T へ合成する。 */
export interface DualMapper<S1, S2, T> {
  map(first: S1, second: S2): T;
}
```
- ソースが 1 つなら `Mapper<S, T>`、2 つなら `DualMapper<S1, S2, T>`（複数 → 1 つ）。
- 3 つ以上が必要になったら、入力をまとめる中間型を作って `Mapper<Combined, T>` にする
  （インタフェースを増やさない）。

### 命名
- **マッパー名は T（ターゲット）に対応させる。** T が `User` エンティティなら `UserMapper`、
  T が `Issue` なら `IssueMapper`。ファイル名は `user.mapper.ts`。
- 同じ T へ別ソースから写すマッパーが複数レイヤに存在してよい（パッケージ/層でスコープが分かれる）。
  逆方向（T→S, 例: entity→insert 行）が要るときは、その行型を T と見なした別マッパーにする。

### 実装ルール
- マッパーは**純粋**（副作用なし・決定的）。DB/HTTP を呼ばない。
- **1 ファイル 1 マッパー（クラス）**。ソース/ターゲットの型が複数あるなら別ファイルに分ける。
- **マッパーは専用の `mapper/` ディレクトリに置く**（リポジトリ等の他処理とフラットに並べない）。層ごとに
  `packages/db/src/mapper/`、`infrastructure/<x>/mapper/` のように切る。
- **その Mapper 専用のヘルパ関数は private メソッドにする**（自由関数として外に置かない。汎用なら utils へ）。
  例: 時刻整形 `toIso` は使う Mapper の `private toIso()`。
- **入出力の DTO/型は Mapper ファイルに書かない**。DTO は `domain`（or `dto`）に置き、Mapper はそれを import する
  （例: `PublishPayload` は `@clarisse/domain`）。
- **マッパーはクラスのみを export し、定義側でインスタンス化しない**（`export const xMapper = new XMapper()`
  のような共有シングルトンを作らない）。インスタンスは**消費側の DI コンテナ**が解決し、注入する。
  共有ライブラリ `@clarisse/db`（DI コンテナを持たない・Workers 安全）も同様にクラスのみを export し、
  tsyringe 等の依存は持ち込まない。消費側 app が `container.register(TOKEN, { useClass: XMapper })` で登録する
  （引数なしマッパーは `@injectable` 不要。合成マッパーは他マッパーを `@inject` で受ける）。テストは `new` で生成してよい（[DI](./dependency-injection.instructions.md)）。
- 検証が要る変換は、入口で [zod](./validation.instructions.md) を通して型を確定してから map する
  （map 内で `typeof` 判定を書かない）。
- **各マッパーに往復/写像のユニットテストを必須**（[testing](./testing.instructions.md)）。
  - **マッパーを追加/変更したら、同じ変更（同じ PR）で純粋（DB 不要）ユニットテストを必ず書く。**
    マッパーは純粋関数なので DB は要らない。「Repository の DB 結合テスト経由で検証しているから」で
    マッパー単体テストを省略しない（結合テストは別物）。マッパー実装だけを追加してテストを後回しにしない
    ＝**テストが無いマッパーは未完成**とみなす。
  - カバーする観点: 行→ドメイン単体・ドメイン→行単体・**両方向の往復**・NULL 許容の分岐・i18n の
    pack/parse・enum/VO の境界・投影で落とす列（例: `status`）が挿入行に無いこと。

### 例
```ts
import type { Mapper } from "@clarisse/domain";

/** D1 の行 → ドメイン Issue（T = Issue なので IssueMapper）。 */
export class IssueMapper implements Mapper<IssueRow, Issue> {
  map(row: IssueRow): Issue { /* … */ }
}
```
