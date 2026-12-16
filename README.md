# Clarisse

> Knowing the "behind" matters more than the news itself.

ニュースを「何が起きたか」だけでなく、**なぜ起きたか・この先どうなりうるか・各メディアがどう見ているか**
まで一枚の地図で辿れるニュースリーダー。

![記事ページ。左に因果マップ、右に各メディアの立ち位置を示す意見マップが並ぶ](docs/screenshots/overview.webp)

## 特徴的な UI

### 因果マップ — 原因は上、未来は下
中心の事象から、上へ辿ると原因（橙）、下へ辿ると今後の見通し（青緑）。

- **線の太さが確信度**。数値は出さず、つながりの強さを見た目で伝える。諸説ある事象は破線の枠になる。
- 各ノードに `FACT` / `BACKGROUND` / `PREDICTION` / `DISPUTED` の区別と出典が付く。
- さらに奥の原因・未来は畳んであり、読みたい枝だけ開ける（`Trace 1 earlier cause`）。

| ライト | ダーク |
|---|---|
| ![因果マップ（ライト）。原因の枝を 1 段開いた状態](docs/screenshots/causal-map.webp) | ![因果マップ（ダーク）](docs/screenshots/causal-map-dark.webp) |

### 意見マップ — 各メディアの立ち位置を一本の軸に
論点ごとに両極を立て、各媒体の報じ方を軸の上に置く。どこが割れていて、どの媒体がどちら寄りかが一目で分かる
（位置は自動推定の目安）。

<img src="docs/screenshots/outlet-spectrum.webp" width="420" alt="意見マップ。5 媒体が「仕様と科学を重視」と「驚きと物語を重視」の間に並ぶ">

### Center on this — どの事象も地図の中心になる
ノードの `Center on this →` を押すと、その事象を中心に地図を組み直す。元の記事は「未来」側のノードに回り、
記事をまたいで因果を辿り続けられる。

![原因ノードを中心に据え直した因果マップ。元の記事は未来側に現れる](docs/screenshots/recenter.webp)

### モバイル — 意見マップは下から開くシート
狭い画面では地図を主役にし、意見マップはボトムシートに収める。開閉にクライアント JS は使わない。

<p>
  <img src="docs/screenshots/mobile-map.webp" width="280" alt="モバイルの因果マップ">
  <img src="docs/screenshots/mobile-sheet.webp" width="280" alt="モバイルの意見マップ（ボトムシート）">
</p>

### 一覧 — 画像が無くても見分けがつくカード
画像の無い記事には、slug とカテゴリ色から生成したグラデーションを敷く（同じ記事なら常に同じ図柄）。
AI 生成画像には `AI-generated image` と明示する。表示は英語 / 日本語を切り替えられる。

![Science カテゴリの一覧。生成グラデーションのカードと、AI 生成の明示が付いた画像カードが並ぶ](docs/screenshots/list.webp)

> スクリーンショットは 2026-12-16 時点の clarisse.news。引用元メディアの写真は権利の都合で非表示にして撮影した。

## 構成

pnpm モノレポ。データの流れは **admin(編集元) → D1(配信) → reader** の二層。

```
apps/            デプロイ可能なサービス
  web/           reader — Astro SSR on Cloudflare Workers（D1 を読む）
  admin/         admin  — Hono on Node + MariaDB（編集して D1 へ publish）
packages/
  domain/        @clarisse/domain — 純粋なドメイン層（型 / VO / 集約契約、I/O なし）
  i18n/          @clarisse/i18n   — 国ごとの表示解決（I18nText / Locale / t）。domain が乗る土台
  db/            @clarisse/db     — 永続化層（Drizzle スキーマ / migration / マッパ / reader read / publish 組立）
  ui/            @clarisse/ui     — web/admin 共通の表示部品（React・CSS。バンドラ非依存）
infra/           インフラ as code
  k3s/           admin を自宅 k3s に載せる manifests（base + overlays）+ Dockerfile
  cloudflare/    D1 を REST API で初期化する冪等スクリプト（pnpm cf:init）
docker-compose.yml  ローカル開発用 MariaDB（開発オーケストレーション）
design/          デザインモック（デプロイ対象外・参照用）

db:  D1 の DDL は packages/db（Drizzle スキーマ＋migration が唯一の定義） / MariaDB init は apps/admin/db
```

コード規約は `.claude/skills/clarisse-engineering`（DDD・純粋 domain・migration＋型付き SQL・TSDoc・Vitest）。

## 運用状況
**2026-12-16 に公開を停止した。** 下の「環境と URL」にある production / staging は、reader・admin とも現在は動いていない。

ドメイン `clarisse.news`（お名前.com）は**自動更新を OFF** にしてある。

- 有効期限は **2027-07-07**。更新しなければ失効し、以後は第三者が取得できる。
- 残す場合は、期限の 15 日前（2027-06-22 頃）より前に自動更新を ON に戻す（それ以降は設定を変えられない）:
  <https://navi.onamae.com/domain/setting/autorenew>

## 環境と URL

| 環境 | reader（web） | admin |
|---|---|---|
| **production** | <https://clarisse.news>（<https://www.clarisse.news>） | <https://admin.clarisse.local> |
| **staging** | <https://stg.clarisse.news> | <https://admin-stg.clarisse.local> |
| **local** | <http://localhost:4321> | <http://localhost:8787> |

- **reader** は Cloudflare Workers（公開）。**admin は自宅 k3s（LAN 内のみ）** で、外部公開しない。
- admin の `.local` は k3s ノードを指す hosts 設定が必要（HTTPS / Traefik TLS。http は https へリダイレクト）:
  ```
  192.168.0.99  admin.clarisse.local
  192.168.0.99  admin-stg.clarisse.local
  ```
  証明書は既定で Traefik の自己署名（ブラウザ警告あり）。警告を消すには mkcert で TLS secret を作る
  （`infra/k3s/README.md`）。
- **admin の Basic 認証**（下記）で保護。reader は公開（staging のみ Basic 認証を掛けられる）。
- 各環境のヘルスチェック: reader `/api/health`、admin `/health`。
- デザインモック（参照用・GitHub Pages）: <https://healthybamboo.github.io/clarisse/>

### デプロイ契機（web と admin で対称）

| 契機 | reader（Cloudflare） | admin（自宅 k3s） |
|---|---|---|
| `main` にマージ | staging（`stg.clarisse.news`） | staging（namespace `clarisse-stg`） |
| タグ `vX.Y.Z` を push | production（`clarisse.news`） | production（namespace `clarisse`） |

いずれも GitHub Actions が実行する（admin は `[self-hosted, k3s]` の runner）。変更パスで絞るため、
関係しないアプリは再デプロイされない。

## リリース（本番へ出す）

タグは手で打たない。**Actions → Release → Run workflow** で採番からタグ push までを自動化する
（`.github/workflows/release.yml`）。

1. `release_type`（`major` / `minor` / `patch`、既定 `patch`）を選ぶ。直近の `vX.Y.Z` タグから
   カウントアップする。任意で `release_version`（例 `0.2.0`）を直接指定してもよい。
2. ルート `package.json` の `version` を更新して `chore(release): vX.Y.Z` を main にコミット。
3. **タグ `vX.Y.Z` を push** し、GitHub Release（notes 自動生成）を作成。
4. タグを契機に **本番デプロイが走る**（reader → `clarisse.news` / admin → k3s `clarisse`）。

バージョンの唯一の定義は**ルート `package.json` の `version`**（ワークスペース各パッケージは
private で publish しないため、版数はルートだけで管理する）。

> **なぜ GitHub App トークンなのか**: `GITHUB_TOKEN` で push したイベントは他ワークフローを
> 起動しない（再帰防止の仕様）。それだとタグを打っても本番デプロイが発火しないため、Release は
> **GitHub App トークン**でタグを push する。必要な設定は repo var `APP_ID` と secret
> `APP_PRIVATE_KEY`、および App をこのリポジトリにインストールして `contents: write` を与えること。

## 共有パッケージ（`@clarisse/domain` / `@clarisse/db`）
admin と web の接点は「D1 のスキーマ＝DBモデル」。HTTP 契約(OpenAPI)ではなく **DB 経由の依存**なので、
モデルとスキーマを共有パッケージに集約してドリフトを防ぐ。依存規則により役割を分離:
- **`@clarisse/domain`（純粋）**: ドメイン型（camelCase / i18n=`I18nText`）と i18n ヘルパのみ。DB/wrangler/fs を import しない。
- **`@clarisse/db`（永続化）**: Drizzle スキーマ（`src/schema/d1.ts` が D1 DDL の唯一の定義）→ `drizzle-kit generate` で migration。
  `row↔domain` マッパ、reader の型付き read（`createReaderDb`）、admin の publish 組立（Drizzle→`{sql,params}`）。手書き SQL は無し。

- **reader（apps/web）**: Astro `output: "server"` の SSR。全ページをサーバ描画するので検索インデックス可（SPA ではない）。`Astro.locals.runtime.env.DB` で D1 を読む。→ `clarisse.news`
- **admin（apps/admin）**: Hono on Node。MariaDB（編集元）で編集し、「publish」で D1 へ upsert。publish はローカルも本番も `wrangler d1 execute` に統一（local=`--local` / prod=`--remote`）。→ 自宅 k3s

## 必要なもの
- Node 22 / pnpm 9（`corepack` または `npm i -g pnpm`）
- Docker（ローカルの MariaDB 用）

## ローカル開発（まとめて起動）
```bash
pnpm install
pnpm dev
```
`pnpm dev` は 1) MariaDB を docker で起動・待機 → 2) ローカル D1 に migration 適用 → 3) reader(:4321) と admin(:8787) を並列起動する。

体験フロー:
1. admin <http://localhost:8787> でフォームから issue を保存（→ MariaDB）
2. 「D1 へ publish →」を押す（→ ローカル D1 に upsert）
3. reader <http://localhost:4321> を再読み込み → D1 の内容が SSR で出る

個別のコマンド:
```bash
pnpm db:up        # MariaDB のみ起動（--wait）
pnpm db:init      # ローカル D1 に migration 適用
pnpm db:reset     # MariaDB をボリュームごと作り直し
pnpm test         # 全パッケージの Vitest
pnpm typecheck    # 全パッケージの型チェック
pnpm --filter @clarisse/db db:generate   # スキーマ変更→ migration 生成
pnpm --filter clarisse-web dev      # reader だけ
pnpm --filter clarisse-admin dev    # admin だけ
```

## デプロイ（reader → Cloudflare）
GitHub Actions が `wrangler deploy` する。ドメインは **Custom Domain**（wrangler が DNS と証明書を自動作成）。

- **D1 の `database_id` はリポジトリに固定しない**。`wrangler.toml` はプレースホルダを持ち、CI が
  GitHub Environment(staging/production) スコープの `vars.CLOUDFLARE_D1_DATABASE_ID` を注入する。
- デプロイ前に **D1 の migration を remote 適用**してから `wrangler deploy` する。
- D1 の作成は API で完結: `CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… pnpm cf:init`
  （`infra/cloudflare/init.mjs`。冪等。作成した `database_id` を GitHub vars に入れるコマンドも出力する）。

必要な GitHub の設定（environment ごと）: `vars.CLOUDFLARE_ACCOUNT_ID` / `vars.CLOUDFLARE_D1_DATABASE_ID` /
`secrets.CLOUDFLARE_API_TOKEN`（Workers Scripts:Edit / Workers Routes:Edit / D1:Edit）。

## admin の AI オーサリング支援
admin の「コンテンツ → ✨ AI で作る」は、主題からイシューの下書き（因果マップ込み）を生成する。
**Anthropic Claude / OpenAI / Google Gemini** に対応し、どれを使うかは admin の「設定 → AI 設定」
（`/settings/ai`）で選ぶ。

### API キー
**キーは AI 設定画面から登録する**（環境変数での受け渡しも残してある）。画面から入れたキーは
アプリ側で **AES-256-GCM で暗号化**してから編集元（MariaDB の `ai_credentials`）へ書く。**平文は DB に
入らず、画面にも返さない**（表示は末尾 4 文字のマスクだけ）。

- 暗号化に使うマスタ鍵は環境変数 **`CLARISSE_SECRET_KEY`**（base64 の 32 バイト）1 つだけ:
  `openssl rand -base64 32` で作る。**未設定なら画面からの登録を拒否する**（平文では保存しない）。
- 鍵を入れ替えると既存の行は開けなくなる。設定画面に「マスタ鍵が合わず開けません」と出るので登録し直す。
- 環境変数で直接渡すこともできる（`ANTHROPIC_API_KEY` / `OPENAI_API_KEY` / `GEMINI_API_KEY`）。
  **同じプロバイダに両方あれば DB の登録が優先**。CI やローカルの使い捨て確認向け。

### 動き方
- **鍵が入っているプロバイダだけが選べる。** 1 つも無ければ AI の導線ごと出ない（起動には影響しない）。
- 選んだプロバイダ／モデルは MariaDB（`ai_settings`）に 1 行だけ保存する。
- 使えるモデルはリポジトリ内のカタログ（`aiModelCatalog.ts`）で持つ。新モデルが出たら 1 行足す。
- ローカルで試すとき:
  `CLARISSE_SECRET_KEY=$(openssl rand -base64 32) pnpm --filter clarisse-admin dev`
  → `/settings/ai` でキーを登録してモデルを選ぶ。
- 生成物は必ず**下書き**として保存され、そのまま因果マップタブで確認・修正する（人を通さず公開しない）。
- 同じ主題を別プロバイダで生成し直せば、因果の組み方の違いを見比べられる。

> 現状 admin にログインは無い（k3s の内側で運用）。**認証が入るまでは、admin に到達できる人は
> 誰でもキーを登録・削除できる**。暗号化が守るのは「DB のダンプやバックアップに平文が残らないこと」。

## 画像（ヒーロー画像）と Cloudflare R2
イシューには**ヒーロー画像を 1 枚**持たせられる。admin の「メタ」タブから入稿し、reader のトップ
（ヒーロー/カード）に出る。

- **保管先は Cloudflare R2**（オブジェクトストレージ）。admin は Node なので Worker バインディングでは
  なく **S3 互換 API（SigV4）** で直接 PUT する（`aws4fetch`）。保存後は公開バケット/カスタムドメインの
  **公開 URL を編集元(MariaDB) に持たせ**、publish で D1（`p_topic`/`v_topic_card`）へ写す。reader はその
  URL を `<img src>` で読むだけ（R2 バインディング不要）。
- 受け付けは **JPEG / PNG / WebP / AVIF / GIF・5 MiB まで**。
- 必要な env（5 つ揃ったときだけ入稿有効。欠ければ画面に「未設定」と出る）:

| env | 種別 | 用途 |
|---|---|---|
| `R2_ACCOUNT_ID` | Variables | Cloudflare アカウント ID（R2 の S3 エンドポイント） |
| `R2_BUCKET` | Variables | バケット名 |
| `R2_ACCESS_KEY_ID` | Secrets | R2 アクセスキー ID |
| `R2_SECRET_ACCESS_KEY` | Secrets | R2 シークレットアクセスキー |
| `R2_PUBLIC_BASE_URL` | Variables | 公開配信の基底 URL（公開バケット/カスタムドメイン） |

- **staging / production は別バケット**に分ける（D1 と同じ考え方）。既定は
  `clarisse-images`（prod）/ `clarisse-images-stg`（staging）。
- **バケット作成＋公開 URL は自動化**:
  `CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… pnpm cf:r2-init`
  （`infra/cloudflare/r2-init.mjs`。冪等。両環境のバケットを作り Public Development URL を有効化して、
  各環境の `R2_PUBLIC_BASE_URL` と GitHub Environment へ流し込む `gh` コマンドを出す）。トークンは
  **Workers R2 Storage:Edit** 権限が要る。
- **S3 アクセスキー（`R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY`）だけは手動発行**する
  （R2 → Manage R2 API Tokens → Create・Object Read & Write。作成時に 1 度だけ表示される機密。
  prod と staging で分けたいならトークンを 2 つ作る）。
- k3s では `admin-r2-secret` として provision する（`infra/k3s/README.md`）。ローカルで試すなら 5 つを
  env で渡して admin を起動する（未設定なら入稿ボタンは出ず、既存画像の表示だけ動く）。

## 公開ページへのプレビュー導線（admin → reader）
admin のイシュー一覧・エディタから、**配信済み**イシューの実際の公開ページ（reader の
`/issues/<slug>`）を別タブで開ける。

| env | 種別 | 用途 |
|---|---|---|
| `READER_BASE_URL` | Variables | reader の基底 URL。staging = `https://stg.clarisse.news` / production = `https://clarisse.news` |

- **admin の環境ごとに対応する reader を指す**（ステージング admin → ステージング reader）。k3s では
  機密でないので kustomize overlay（`infra/k3s/overlays/{staging,production}/kustomization.yaml`）が
  Deployment の env に足す。ローカルは `READER_BASE_URL=http://localhost:4321` などを渡す。
- **未設定でも admin は起動できる**。その場合はプレビュー導線を出さない。
- **配信前（下書き・取り下げ済み）はリンクを出さない**（リンク切れを見せない）。

## admin のデプロイ（自宅 k3s）
admin は Cloudflare には載せず、自宅 k3s で運用（MariaDB も同じ namespace）。詳細は `infra/k3s/README.md`。

- マニフェストは **kustomize overlay** で環境を分離（`infra/k3s/overlays/{production,staging}`）。
- CI（self-hosted runner）が **secret も自動作成**する（`provision-secrets.sh` が GitHub secret から
  `mariadb-secret` / `ghcr-pull` を冪等 upsert）。手で `kubectl create secret` する必要はない。
- 人が登録するのは **`GHCR_PULL_PAT`（repo secret・`read:packages`）だけ**。MariaDB のパスワードは
  environment secret として登録済み。
- イメージは GHCR（`ghcr.io/healthybamboo/clarisse-admin`、arm64 を含む multi-arch）。

### admin の Basic 認証
admin は全画面に Basic 認証が掛かる。**既定の資格情報はここに書いてある共有の合言葉**:

| ユーザー名 | パスワード |
|---|---|
| `montag` | `burning-bright-451` |

名前は『華氏 451 度』から（Montag は本を焼く消防士、`burning bright` は第 3 部の題。Clarisse 自身も
同じ作品の登場人物）。

**これは秘密ではない。** admin は LAN 内（`admin.clarisse.local`）にしか出しておらず、この認証は
「ネットワークに入られたときに素通しさせない」ための一枚であって、強度を当てにする場所ではない。
リポジトリが private かつ admin が LAN 内、という前提でこの運用にしている。
**どちらかが変わったら（公開リポジトリにする / admin を外部公開する）必ず変えること。**

環境ごとに変えたいときは `provision-secrets.sh` に `ADMIN_BASIC_AUTH="user:pass"` を渡す
（`admin-basic-auth-secret` が作られて既定値を上書きする）。ローカルで邪魔なときは
`BASIC_AUTH=""` を明示すると認証を外せる。

**認証を免除しているパス**（機械が叩くので人間向けの認証で塞がない）:
- `/health` … k8s の readiness probe。ここを 401 にすると Pod が Ready にならず**デプロイが失敗する**。
- `/internal/*` … CronJob（定期生成・ランキング更新）。共有シークレット `CLARISSE_SCHEDULE_TOKEN` で
  別に守っており、そちらは**未設定なら誰も通さない**（fail closed）。

### reader（staging）の Basic 認証
stg も同じ資格情報（`montag` / `burning-bright-451`）で守る。仕組みは既にあるので、
Cloudflare 側に secret を入れるだけ（コード変更は不要）:
```
npx wrangler secret put BASIC_AUTH --env staging   # montag:burning-bright-451
```
**本番には入れない**（読者が読めなくなる）。設定済みかは `npx wrangler secret list --env staging` で分かる。

admin との違いは、**stg は外部から到達できる**こと（`stg.clarisse.news`）。admin は LAN 内なので
そもそも叩けないが、stg は誰でも認証画面まで来られる。中身は公開予定の記事なので実害は小さいが、
機密を置く用途に使い始めたらここは別の値にする。

### 計測とランキング（admin → Cloudflare）
「いま読まれている」の順位は Cloudflare Web Analytics の実閲覧数から作る。有効にするには
**GitHub Environment（production / staging）の Variables** に次を登録する:

| 種別 | 名前 | 値 |
|---|---|---|
| Variables | `CF_WEB_ANALYTICS_SITE_TAG` | ダッシュボードで発行されるサイトタグ |
| Secrets | `ADMIN_BASIC_AUTH`（任意） | `"user:pass"`。未設定なら README 記載の既定値 |

アカウント ID と API トークンは publish 用（`CLOUDFLARE_ACCOUNT_ID` / `CLOUDFLARE_API_TOKEN`）を
共用する。**トークンには `Account Analytics:Read` を足しておくこと**——publish 用の `D1:Edit` だけ
だと、ランキング更新と広告の実績表示だけが 403 で落ちる。

サイトタグは API でも引ける（`site_token` が reader の `CF_BEACON_TOKEN` と一致する行の `site_tag`）:
```
curl -s "https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/rum/site_info/list" -H "Authorization: Bearer <API_TOKEN>"
```

未設定の間は admin の「アナリティクス」が未設定案内を出し、順位は編集ピック＋新着のままになる。

### D1 への publish（admin → D1）
admin の「配信キャッシュへ publish」は編集元(MariaDB) の Issue を D1 に反映する。実行手段は環境で分かれる:
- **ローカル / e2e**: wrangler の `--local` で web の `.wrangler/state`（miniflare の SQLite）へ書く。
- **staging / production**: wrangler を使わず **Cloudflare D1 の REST API**（`/query`）を直接叩く
  （Pod に wrangler バイナリが無くても届く）。`CLARISSE_PUBLISH_ENV` / `CLOUDFLARE_ACCOUNT_ID` /
  `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_D1_DATABASE_ID` の 4 つが揃うと remote publish が有効になる
  （k3s では `admin-publish-secret` として provision。`infra/k3s/README.md` 参照）。1 つでも欠ければ
  local publish にフォールバックする。

## ライセンス
[MIT License](LICENSE)。ただし `design/assets/` の写真は第三者のフリー素材で、MIT の対象に含まない。
