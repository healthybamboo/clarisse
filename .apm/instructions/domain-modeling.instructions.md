---
applyTo: "packages/domain/**"
description: "Domain modeling — class-based ValueObject/Entity kernel, recursive isValid, explicit enums, error hierarchy"
---

## ドメインモデリング規約（クラス + kernel）

`@clarisse/domain` の構成要素は **kernel の契約を継承したクラス**で実装する。プレーンな
`interface` でエンティティ/値オブジェクトの「形」だけを定義しない（純粋・無 I/O は維持）。

### kernel（土台）
`packages/domain/src/kernel/` に基底を置き、各対象はこれを継承する。
- **`DomainObject`**（最上位契約）: `isValid(): boolean` を持つ。
- **`ValueObject extends DomainObject`**: `equals(other)` を追加（**ID を持たず値等価**）。基底
  クラス `ValueObjectBase`（`equals` を構造等価で提供）。
- **`Entity extends DomainObject`**: `readonly id` と `equals(other)` を持つ（**ID 同一性**）。基底
  クラス `EntityBase`（`equals` を「同一クラス＋同一 ID」で提供）。
- `ValueObject` と `Entity` は継承 I/F で**型として区別**する。どちらでもない集約内部の構造
  （例: `CausalMap`）は `DomainObject` を直接 implements してよい。

### 実装ルール
- **値オブジェクト・エンティティはクラス**（`ValueObjectBase` / `EntityBase` を継承、または
  `DomainObject` を実装）。コンストラクタは `params` オブジェクトを受け、フィールドは `readonly`。
- **`isValid()` は再帰的**にする。あるクラスの `isValid()` は、保持する子ドメインオブジェクトの
  `isValid()` を呼んで全体の妥当性を返す（例: `Issue.isValid()` → `CausalMap.isValid()` →
  `CausalNode.isValid()` → `Confidence.isValid()`）。
- **豊かな不変条件を持つ集約**（因果マップ・意見マップ等）は、`isValid(): boolean`（kernel 契約）に
  加えて **`validate(): <集約>Violation[]`** を併設し、違反を粒度付き（`{ code, detail }`）で全件返す
  （admin の publish 失敗理由の提示に使う）。`isValid()` は `validate().length === 0` で実装してよい。
  違反コードは文字列ユニオン（`<集約>ViolationCode`）、返す型は `interface <集約>Violation`。
- **プレーン `interface` を使ってよいのは**: kernel 契約（`DomainObject`/`ValueObject`/`Entity`）と
  違反 DTO（`CausalMapViolation` 等）のみ。ドメインの「モノ」（VO/エンティティ）は必ずクラス。

### リポジトリ/パブリッシャ・ポート（domain に置かない）
- 集約のリポジトリ/パブリッシャの**ポートは domain に置かない**。編集元(MariaDB) の Repository は
  **admin でしか使わない**（reader は D1 を `@clarisse/db` 経由で読むため domain の Repository を
  使わない）＝共有 domain に置く概念ではない。ポートは**消費側 admin の application 層**に定義し、
  infrastructure が実装する（依存性逆転）。
- **app-local な単一消費者のリポジトリはポートを分割しない**（1 つの `<集約>Repository` に
  `findAll`/`findById`/`save`/`delete` をまとめる）。今回の `IssueRepository` は admin 専用で、
  唯一の消費者 admin が読み書き両方を使うので分割不要。
- **Find/Mutate 分割（ISP）は、ポートを共有し read-only の消費者がいる場合にのみ検討する**。
  例: 仮にポートを domain に共有し reader が「取得だけ」使うなら、`Find<集約>Repository`（取得）と
  `Mutate<集約>Repository`（更新）に分け、reader は Find だけに依存できる。共有しない admin-local では
  この分割は不要。publish は書き込み専用の `IssuePublisher` として別ポートにする。

### 列挙（enum）
- **`enum` を明示値で定義する**（`const`-object union は使わない）。値は永続化・配信で使う安定した
  文字列にする。例: `enum PublishStatus { Draft = "DRAFT", Published = "PUBLISHED", Archived = "ARCHIVED" }`。
- 列挙は言語非依存の概念のみ持ち、表示ラベルは i18n 側で解決する。

### エラー（値検証）— 共通 `errors/` モジュールに集約
- **`Error` を直接継承しない**。`packages/domain/src/errors/invalidValueError.ts` の抽象基底
  **`InvalidValueError`（`Error` を 1 枚噛ませる）** を継承する。これで「不正な値」由来の
  エラーを型で束ねて捕捉できる。
- **全 `Invalid*Error` を domain の共通 `errors/` モジュールに集約する**（VO の隣に散らさない）。
  各エラーは `errors/` 配下の 1 ファイル（`invalidSlugError.ts` / `invalidConfidenceError.ts` …）で、
  `value`（受理できなかった入力）を保持する。`errors/index.ts` が barrel。
- 値オブジェクトは **非投げ構築**（構築は失敗しない＝ `isValid()` で再帰検証するため）＋
  **境界で弾く静的ファクトリ `of()`**（不正なら `errors/` の対応する `Invalid*Error` を送出）を提供する。
  例: `Slug.of(value)` / `Confidence.of(value)`。VO 側は `../errors` からエラーを import する。

### ファイル配置
- **値オブジェクトは対象の `models/`（汎用は `valueObject/`）直下のフラットなファイル**（1 ファイル 1 型）。
  専用エラーフォルダは作らない（エラーは `errors/` に集約）。例: `valueObject/slug.ts`、
  `issue/models/confidence.ts`。
- 列挙・エンティティ・集約も `models/` 直下のフラットなファイル（1 ファイル 1 型）。
- 値検証エラーは `packages/domain/src/errors/` に集約。kernel は `DomainObject`/`ValueObject`/`Entity`
  のみ（エラーを持たない）。
- 各階層にサブバレル `index.ts`、ルート `src/index.ts` が公開面を re-export（[architecture](./architecture.instructions.md)）。

> この規約は [typescript](./typescript.instructions.md) の「オブジェクト形状は `interface`」より
> **ドメインモデルについては優先**する（ドメインの VO/エンティティはクラス）。DTO・設定・外部境界の
> 単なる形状は従来どおり `interface` でよい。
