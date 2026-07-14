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
- **プレーン `interface` を使ってよいのは**: kernel 契約（`DomainObject`/`ValueObject`/`Entity`）、
  集約契約ポート（`IssueRepository`/`IssuePublisher`）、違反 DTO（`CausalMapViolation` 等）のみ。
  ドメインの「モノ」（VO/エンティティ）は必ずクラス。

### 列挙（enum）
- **`enum` を明示値で定義する**（`const`-object union は使わない）。値は永続化・配信で使う安定した
  文字列にする。例: `enum PublishStatus { Draft = "DRAFT", Published = "PUBLISHED", Archived = "ARCHIVED" }`。
- 列挙は言語非依存の概念のみ持ち、表示ラベルは i18n 側で解決する。

### エラー（値検証）
- **`Error` を直接継承しない**。`kernel/errors/invalidValueError.ts` の抽象基底
  **`InvalidValueError`（`Error` を 1 枚噛ませる）** を継承する。これで「不正な値」由来の
  エラーを型で束ねて捕捉できる。
- **各エラーは 1 ファイル**に分ける（`invalidSlugError.ts` のように値オブジェクトごと）。
  `value`（受理できなかった入力）を保持する。
- 値オブジェクトは **非投げ構築**（構築は失敗しない＝ `isValid()` で再帰検証するため）＋
  **境界で弾く静的ファクトリ `of()`**（不正なら対応する `Invalid*Error` を送出）を提供する。
  例: `Slug.of(value)` / `Confidence.of(value)`。

### ファイル配置
- 値オブジェクトは対象の `models/` 直下、または**専用エラーを伴う場合はサブディレクトリ**に
  クラス＋エラー＋サブバレルをまとめる（例: `valueObject/slug/{slug.ts, invalidSlugError.ts, index.ts}`、
  `issue/models/confidence/{confidence.ts, invalidConfidenceError.ts, index.ts}`）。
- 列挙・エンティティ・集約は `models/` 直下のフラットなファイル（1 ファイル 1 型）。
- 各階層にサブバレル `index.ts`、ルート `src/index.ts` が公開面を re-export（[architecture](./architecture.instructions.md)）。

> この規約は [typescript](./typescript.instructions.md) の「オブジェクト形状は `interface`」より
> **ドメインモデルについては優先**する（ドメインの VO/エンティティはクラス）。DTO・設定・外部境界の
> 単なる形状は従来どおり `interface` でよい。
