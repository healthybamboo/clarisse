---
applyTo: "**"
description: "Clarisse architecture & DDD layering — dependency rule, pure domain, package boundaries"
---

## Clarisse architecture rules

プロジェクト背景は [architecture context](../context/architecture.context.md)。AI が記事を量産し
スキーマが増えても保守できる構成を保つこと。

### Golden rules（非交渉）
1. **依存は内向き**: `interface → application → infrastructure ⇢ domain`。domain は何にも依存しない。
2. **domain は純粋**: `@clarisse/domain` は DB ドライバ・wrangler・`node:child_process`・`node:fs`・
   HTTP フレームワークを import しない。I/O が要るならそれは domain ではない。
3. **手書き SQL 文字列は禁止**: スキーマは migration、読み書きは型付きクエリ（Drizzle）。
4. **公開シンボルは TSDoc とテストを持つ**（[typescript](./typescript.instructions.md) / [testing](./testing.instructions.md)）。
5. **strict TypeScript・`any` 禁止**。

### モノレポ境界
- `apps/*` = デプロイ可能サービス、`packages/*` = 共有ライブラリ、`infra/*` = IaC。
- パッケージの公開面は `src/index.ts`（barrel）のみ。内部モジュールを境界越しに import しない。
- パッケージ名は `@clarisse/*`、アプリは `clarisse-web` / `clarisse-admin`。
- **ドメインでない汎用プリミティブは domain に入れず別パッケージに切る**。例: `@clarisse/i18n`
  （`I18nText`・`Locale`・`t`/`packI18n`/`parseI18n` = 「国ごとの表示解決」。domain ではなく
  domain が乗る土台）。依存の向きは `domain → i18n`（i18n は純粋・無 I/O なので purity を壊さない）。
  i18n シンボルは `@clarisse/i18n` から import する（domain 経由で再 export しない）。

### 用語
- 二層データフローは **`admin(編集元: MariaDB) → publish → D1(配信) → reader`**。
  MariaDB 側を指すのに **「source-of-truth」/「SSoT」という語は使わない**。**「編集元」**と呼ぶ
  （D1 は「再生成可能な配信キャッシュ」）。スキーマを 1 度だけ定義する意味の SoT も「唯一の定義」と書く。

### DDD レイヤ（`apps/admin` と将来のサービス）
- `domain/`（or `@clarisse/domain` を re-export）／`application/`（`usecases/<集合>/` にユースケース）／
  `infrastructure/`（契約を実装するアダプタ: mariadb, d1）／`interface/`（Hono ルート＋ビュー、薄く）／
  `di/`（composition root: tokens + container）。
- **ユースケースの命名 = `<動詞><対象>`（アクション on 対象）**。動詞は明確なアクションにする
  （Create/Update/Delete/Publish、読み取りは Get/Fetch など）。`List`＝一覧の名詞的表現は避け `Get` を使う
  （例: `GetIssues` / `CreateIssue` / `PublishIssues`）。ファイル名は lowerCamel（`getIssues.ts`）。
- **ユースケースは `application/usecases/<集合>/` に置く**（`application` 直下に散らさない＝ユースケースを明示）。
- **契約の置き場所は契約の“層”で決める**（`ports/` のような専用ディレクトリは作らない）:
  - **リポジトリ/パブリッシャのポートは domain に置かない**。編集元(MariaDB) の Repository は
    admin でしか使わない（reader は D1 を `@clarisse/db` 経由で読む）＝共有 domain の概念ではない。
    **消費側 admin の application 層**にポートを定義し、infrastructure が実装する（依存性逆転）。
    admin-local な単一消費者なので **1 つの `<集約>Repository`**（findAll/findById/save/delete）に
    まとめる（**Find/Mutate 分割は、ポートを共有し read-only の消費者がいる場合のみ**＝ISP。
    [domain-modeling](./domain-modeling.instructions.md)）。publish は書き込み専用の `IssuePublisher`
    として別ポートに。domain には集約の**モデル**のみ置く。
  - **infra 固有の運用契約（例 `HealthProbe`）はその実装アダプタと同居**させる
    （`infrastructure/mariadb/healthProbe.ts` に I/F＋impl）。ドメインには上げない。
  - infrastructure が実装し、ユースケースはコンストラクタ注入で受け取る（内部で `new XxxRepo()` しない）。
- **composition root** = `di/` のみが具体アダプタを配線する（`main.ts` は `buildContainer()` を呼ぶだけ）。
- interface 層は薄く: ハンドラは入力を parse → ユースケース1つ呼ぶ → 出力を描画。SQL・業務ルールを書かない。

### 実際のディレクトリ構成（この形に合わせる）
**ドメインは全て `@clarisse/domain` に集約**（admin に `domain/` を持たせない。AuthoredIssue・slug・検証も package）。
**VO/エンティティは `kernel` の `ValueObject`/`Entity` を継承したクラスで実装する**（プレーン
`interface` で形だけ定義しない。列挙は明示値 `enum`、値検証エラーは `InvalidValueError` を継承。
`isValid()` は再帰、豊かな不変条件の集約は `validate()` を併設）。詳細は
[domain-modeling](./domain-modeling.instructions.md)。
**`@clarisse/domain` は対象（ドメインオブジェクト）ごとに `src/<対象>/` を切り、その中に `models/`
を置いて適度な単位で分割する**（1 ファイルに複数エンティティを詰めた junk-drawer を作らない）。
各 dir と `models/` にサブバレル `index.ts` を持たせ、ルート `src/index.ts` が re-export（公開面は 1 つ）。
dir 名は lowerCamelCase（`causalMap/`）。特定ドメインに属さない汎用部は独立 dir に切る:
```
packages/domain/src/
  kernel/       DomainObject / ValueObject / Entity（継承 I/F ＋基底クラス）
  errors/       値検証エラーを集約: InvalidValueError(基底) + Invalid<VO>Error 群
  valueObject/  汎用 VO（特定ドメインに属さない）: slug.ts（Slug。エラーは errors/）
  mapping/      Mapper / DualMapper I/F（汎用マッピング契約）
  region/       models/{region, regionCode}
  category/     models/category
  outlet/       models/{outlet, mediaType}
  issue/        models/{issue, causalMap, causalNode, causalEdge, confidence, weight, …}（モデルのみ）
  opinionMap/   models/{opinionMap, opinionAxis, stance, positionValue, stanceBucket}
  article/      models/{article, clarisseStanceSummary}
  index.ts      各サブバレルを re-export（consumer は `@clarisse/domain` からのみ import）
```
リポジトリ/パブリッシャのポートは domain に置かない（admin-only。上記「契約の置き場所」参照）。
新しい対象は同じ形（`<対象>/models/…`）で追加する。1 エンティティ = 原則 1 ファイル。
モデル間の参照は ID（文字列）で持ち、dir 間の型依存を作らない。i18n はドメインでないので
domain 外の `@clarisse/i18n`。
admin（`apps/admin/src/`）:
```
application/usecases/<集合>/  ユースケースのみ（例: usecases/issue/{getIssues,createIssue,
                          publishIssues}）。use case は1ファイル1つ
application/ports/        リポジトリ/パブリッシャのポート I/F（例 find<集約>Repository・
                          mutate<集約>Repository・issuePublisher）。読み書き分離(ISP)。domain には置かない
infrastructure/config/    types.ts（型）と loadConfig.ts（zod で値ロード）を分離
infrastructure/mariadb/   schema(Drizzle)・db(接続+migrate)・issueRepository(ポート実装)・healthProbe(I/F+impl)・各 Mapper
infrastructure/d1/        issuePublisher（@clarisse/db/node へ委譲）・各 Mapper
di/                       tokens.ts（TOKENS レジストリに全集約）・container.ts（buildContainer 配線）
interface/http/           server・routes/{issues,health}・views・schemas・mappers（薄い配信層）
main.ts                   composition root エントリ（buildContainer→migrate→createServer→起動）
```
- **DI トークンは 1 つのレジストリ `TOKENS`**（`di/tokens.ts`）に全集約。個別 `const` を並べない。
- **config は「型（types.ts）」と「値のロード（loadConfig.ts）」を別ファイル**にする。リポジトリ等のロジック
  ファイルに型定義を書かない（型はスキーマ or 型ファイルへ）。
web/reader（`apps/web/src/`）は将来のスケール単位を先に切る:
```
layouts/         BaseLayout.astro（HTML shell + テーマ）
components/       汎用 UI（例: StatusBadge）
features/         フィーチャ単位（issues / causal-map / opinion-map …）に UI を閉じる
lib/             データアクセス集約（@clarisse/db 経由。ページから D1 を直接触らない）
pages/           ルート（薄く: lib で取得 → features/components で描画）
```

### 新エンティティの手順
1. `@clarisse/domain` の**対象別サブディレクトリ** `<対象>/models/` に VO/エンティティ（クラス）と
   不変条件（1 エンティティ 1 ファイル、[domain-modeling](./domain-modeling.instructions.md)）、
   各階層のサブバレル `index.ts`（＋テスト・TSDoc）。値検証エラーは `errors/` へ、汎用 VO は `valueObject/` へ。
   **リポジトリ/パブリッシャのポートは domain に置かない**（手順 4 で消費側 app に定義）。
2. `@clarisse/db` に Drizzle スキーマ → `db:generate` で migration → 適用。
3. `@clarisse/db` にマッパ `rowToX`/`xToInsert`（＋往復テスト）。
4. 消費側 app の application 層に**ポート I/F**（`find`/`mutate` 分離 ＋ publisher）と use case を定義し、
   infrastructure に実装アダプタを置く（＋fake でのテスト）。
5. composition root でアダプタを配線し、interface（ルート／reader クエリ）を追加。
