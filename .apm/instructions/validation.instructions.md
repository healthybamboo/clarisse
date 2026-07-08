---
applyTo: "**/*.{ts,tsx,astro}"
description: "Runtime validation with zod at boundaries; trust TypeScript types inside"
---

## 実行時検証（zod）

**コードで保証しきれない値は zod スキーマで検証**し、そこから先は TypeScript の型を信頼する。
手書きの `typeof` / 手動ナローイングを散らさない。

### 境界で検証する（それ以外はしない）
zod を通すのは「外から来て型が保証できない」場所だけ:
- HTTP のフォーム/クエリ/JSON（admin のルート入力）
- 環境変数（各 `config/env`）
- 外部 API / ファイル等の取り込み

内部（ドメイン↔永続化のマッパー、レイヤ間の受け渡し）は**型を信頼**し、再検証しない。

### 型はスキーマから導出する
`z.infer<typeof Schema>` で型を作り、型とスキーマの二重管理を避ける。
```ts
export const NewIssueInput = z.object({
  slug: z.string(),
  category: z.string().default("news"),
  titleEn: z.string().min(1),
  titleJa: z.string().min(1),
  summaryEn: z.string().nullable(),
  summaryJa: z.string().nullable(),
});
export type NewIssueInput = z.infer<typeof NewIssueInput>;

// 境界: parse に失敗したら 400 / フラッシュで返す。成功後は型を信頼して map する。
const input = NewIssueInput.parse(rawBody);
```

### ドメイン不変条件との住み分け
- 形・必須・型は zod（境界）。
- ドメイン固有の不変条件（例: slug の許可形、業務ルール）はドメインの値オブジェクト/検証関数で
  表現し、ユースケースが呼ぶ。zod の `refine` にドメインルールを埋め込みすぎない。
