---
applyTo: "**/*.{ts,tsx,mts,astro}"
description: "TypeScript conventions — strict, named exports, TSDoc, cohesive modules"
---

## TypeScript 規約

### 型安全
- `strict` 前提。`any` 禁止（動的値は `unknown` + 絞り込み）。
- 公開 API は戻り値型を明示。オブジェクト形状は `interface`（DTO・設定・外部境界の形状）。
  ただし **`@clarisse/domain` の VO/エンティティはクラス**で実装する（[domain-modeling](./domain-modeling.instructions.md)
  が優先）。列挙は **明示値の `enum`** を使う（`const`-object union は使わない）。

### 命名（ファイル / ディレクトリ）
- **ファイル名は lowerCamelCase**（`createIssue.ts` / `issueRepository.ts` / `mariaDbIssueRepository.ts`）。
  kebab-case は使わない。複合サフィックスは維持（`createIssue.schema.ts` / `newAuthoredIssue.mapper.ts` /
  `foo.test.ts`）。
- **ディレクトリも lowerCamelCase**（`valueObject/` `issues/`）。
- 例外: **Astro コンポーネントは PascalCase**（`BaseLayout.astro` `IssueCard.astro`、フレームワーク慣習）。
- 型/クラス/インタフェースの識別子は従来どおり PascalCase（ファイル名だけが lowerCamel）。

### パッケージング
- **原則 1 ファイル 1 クラス**（physalia 同様）。クラスは自分の名前のファイルに 1 つだけ置く。
  密接に紐づく型/定数は同居可だが、2 つ目のクラスは別ファイルへ。純粋関数群は責務名のモジュールに集約
  （`i18n.ts`。`utils.ts`/`helpers.ts` の雑多置き場は作らない）。
- **named export のみ**（default export 禁止）。1 関数 1 責務、可能な限り純粋。
- 公開面は `index.ts`（barrel）から re-export。補助はモジュール内に留める。

### TSDoc
すべての公開シンボルに TSDoc を付ける。**形式・構成・内容の標準は [tsdoc](./tsdoc.instructions.md) に従う**
（複数行ブロック必須、`@param`/`@returns` 必須、型フィールドは `@property`、`{@link}` 相互参照）。
