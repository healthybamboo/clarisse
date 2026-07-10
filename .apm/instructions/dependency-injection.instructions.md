---
applyTo: "apps/admin/**/*.ts"
description: "Dependency injection with tsyringe — depend on interfaces, resolve via container"
---

## 依存性注入（admin）

admin は **tsyringe** で DI する。具象ではなく**インタフェース（ポート）に依存**し、
依存は container が動的に解決する。`new XxxAdapter()` を composition root 以外に書かない。

### 方針
- エントリで一度だけ `import "reflect-metadata";`。
- クラスには `@injectable()`。
- **tsx/esbuild は `emitDecoratorMetadata` を出さない**ので、コンストラクタ引数の型注入は**必ず
  `@inject(TOKEN)` でトークンを明示**する（メタデータ自動解決に依存しない）。
- インタフェース（契約）には対応する **injection token** を定義する（`InjectionToken<T>`）。
  **トークンは 1 つのレジストリオブジェクトに全集約**する（個別 `export const` を並べない）:
  composition root 直下の `src/di/tokens.ts` に置いた `TOKENS` レジストリ 1 つに集約し、
  使う側は `@inject(TOKENS.ISSUE_REPOSITORY)` の形。**キーは大文字定数（SCREAMING_SNAKE_CASE）**
  にする（定数レジストリなので lowerCamel にしない）。`TOKENS` はシンボル（＋型）だけを束ねる
  ので、use case が `di/tokens.ts` を import しても具象 infra には依存しない。
  （`ports/` のような専用ディレクトリは作らない。トークンが束ねる**契約の置き場所は契約の層で
  決める**: 集約契約（Repository/Publisher）は `@clarisse/domain`、infra 固有の運用契約は
  その実装と同居 — 詳細は [architecture](./architecture.instructions.md)。）
- 実装（アダプタ）は `container.register(TOKEN, { useClass: XxxAdapter })`、または値は
  `useValue`／ファクトリは `useFactory` で登録する。登録は composition root
  （`src/di/container.ts` の `buildContainer()`、`main.ts` から呼ぶ）に集約。
- ユースケースやルートは `container.resolve(UseCase)` で取得する。テストでは**子コンテナ**
  （`container.createChildContainer()`）に fake を登録して解決する。

### 形（例）
```ts
// src/di/tokens.ts — 全トークンを 1 レジストリに集約
export const TOKENS = {
  ISSUE_REPOSITORY: Symbol("IssueRepository") as InjectionToken<IssueRepository>,
  ISSUE_PUBLISHER: Symbol("IssuePublisher") as InjectionToken<IssuePublisher>,
} as const;

// application/usecases/issue/publishIssues.ts — 契約は同じ issue/ 配下に同居
@injectable()
export class PublishIssues {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repo: IssueRepository,
    @inject(TOKENS.ISSUE_PUBLISHER) private readonly publisher: IssuePublisher,
  ) {}
}

// src/di/container.ts（composition root）
container.register(TOKENS.ISSUE_REPOSITORY, { useClass: MariaDbIssueRepository });
```

### 依存の向き
DI を使っても [依存規則](./architecture.instructions.md) は不変: 内側（domain/application）は
トークンとインタフェースだけを知り、具象（infrastructure）は container 登録時にのみ現れる。
