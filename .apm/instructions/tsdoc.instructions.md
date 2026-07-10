---
applyTo: "**/*.{ts,tsx,mts,astro}"
description: "TSDoc standard — always multi-line block form, required @param/@returns, standardized content"
---

## TSDoc 標準

すべての**公開シンボル**（関数・メソッド・クラス・インタフェース・型エイリアス・公開 const）に
TSDoc を付ける。何を書くかを標準化しているので、実装時はこの節に従う。

### 形式（必須）
- **必ず複数行ブロック**。`/**` と `*/` はそれぞれ独立した行に置く。**1 行形式 `/** … */` は禁止**。
- 本文の各行は ` * ` 始まり。日本語で書く。
```ts
/**
 * 概要を 1 文で述べる。
 * @param source - 変換元。
 * @returns 変換後の値。
 */
```

### 構成（この順序で書く）
1. **概要**（1 文・「〜する」）。実装ではなく**意図・契約**を述べる。
2. 必要なら空行＋**詳細**（不変条件・単位・副作用・アルゴリズムの要点）。
3. `@param <name> - <説明>`（**引数ごとに 1 つ、宣言順**）。
4. `@returns <説明>`（**戻り値があるなら必須**。`void`/`Promise<void>` は省略し、効果は概要に書く）。
5. `@throws {<ErrorType>} <条件>`（送出しうる場合）。
6. `@example`（非自明な場合）。
7. 型に触れる箇所は **`{@link Type}`** で相互参照する。

### 何を書くか（内容の標準）
- **概要**: 「何をするか」を 1 文。呼び出し側が知るべき契約を書く（内部実装は書かない）。
- **@param**: 各引数の意味・制約・**単位**（例: 「ISO 8601 UTC」「0–100」）、`null`/任意の意味。
- **@returns**: 返す値の意味。**空配列 / `null` を返す条件**も明記する。
- **@throws**: どの例外型を、どの条件で投げるか。
- **不変条件・単位を明記**: コードからは読み取れない前提（時刻は ISO 8601 UTC、ID は UUID、bool は 0|1 等）。
- **型/インタフェースのフィールドは、親ブロックに `@property <name> - <説明>` でまとめる**
  （各フィールドにインラインの一行 doc を付けない）。値オブジェクト/エンティティは「何を表すか」＋各 `@property`。

### 例
```ts
/**
 * i18n 値を 1 ロケールの文字列へ解決する。
 *
 * JSON 文字列（D1 の行）でも {@link I18nText} でも受け取れる。
 * @param value - {@link I18nText} または `{"en":…,"ja":…}` JSON 文字列。
 * @param locale - 目的ロケール。`en` → 先頭の順にフォールバックする。
 * @returns 解決した文字列。解決できなければ空文字。
 */
export function t(value: unknown, locale: Locale = "en"): string { /* … */ }

/**
 * 記事カテゴリ。
 * @property id 一意な ID。
 * @property slug URL 用の一意な slug。
 * @property name 表示名（{@link I18nText}）。
 */
export interface Category { /* … */ }
```
