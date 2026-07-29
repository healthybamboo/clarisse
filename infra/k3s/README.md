# Clarisse admin — 自宅 k3s

reader（clarisse.news）は Cloudflare Workers。**admin（`apps/admin` = Hono on Node + MariaDB）はここ（自宅 k3s）** で運用する。admin は MariaDB を編集元に持ち、`wrangler d1 execute --remote` で D1 に publish する（publisher は実装予定）。

**2 環境**（web と対称）: production=`clarisse` namespace（tag デプロイ）、staging=`clarisse-stg` namespace（main push デプロイ）。kustomize overlay で分離する。

```
infra/k3s/
  base/                  namespace 非依存の共通マニフェスト
    mariadb.yaml         MariaDB StatefulSet + headless Service
    admin.yaml           admin Deployment + Service + Ingress
    kustomization.yaml   base（mariadb + admin）
  overlays/
    production/          namespace clarisse / image :latest(→CIがtag固定) / admin.clarisse.local
    staging/             namespace clarisse-stg / image :main / admin-stg.clarisse.local
  secrets.example.yaml   → コピーして secrets.yaml を作る（gitignore 済み・namespace ごとに apply）
  Dockerfile.admin       apps/admin を焼くイメージ（build context = リポジトリルート）
```

## 0) self-hosted runner の前提
deploy ジョブは runner（`[self-hosted, k3s]`）上で `kubectl`/`k3s kubectl` を実行する。runner ユーザが
k3s の kubeconfig を読める必要がある（既定の `/etc/rancher/k3s/k3s.yaml` は root:600）。
永続的に読めるようにする（単一ノードの自宅用途なら 644 で可）:
```bash
# /etc/rancher/k3s/config.yaml に追記して k3s を再起動
echo 'write-kubeconfig-mode: "0644"' | sudo tee -a /etc/rancher/k3s/config.yaml
sudo systemctl restart k3s
```
ワークフローは `KUBECONFIG=/etc/rancher/k3s/k3s.yaml` を渡し、`kubectl` が無ければ `k3s kubectl`
（k3s 同梱）にフォールバックするので、単体 kubectl の別途 install は不要。`k3s` が PATH に無い場合のみ
`/usr/local/bin` を runner の PATH に追加する。

## 1) イメージ（GHCR・arm64）
**GHCR** に push（GitHub Actions `deploy-admin.yml`、`linux/arm64` を含む multi-arch）→
k3s（ラズパイ=arm64）が pull する。self-hosted runner（`[self-hosted, k3s]`・arm64）が
overlay を apply → `rollout` する。

ローカルで焼く場合（開発用）:
```bash
docker build -f infra/k3s/Dockerfile.admin -t clarisse-admin:latest .
docker save clarisse-admin:latest | sudo k3s ctr images import -
```

## 2) Secret は CI が自動作成（人手は PAT の登録だけ）
deploy ジョブが apply 前に `infra/k3s/provision-secrets.sh <namespace>` を実行し、
GitHub の secret から **`mariadb-secret` / `admin-secret` / `admin-schedule-secret` / `ghcr-pull` を冪等 upsert** する
（手動 `kubectl create` 不要）。

必要な GitHub secret:
| secret | スコープ | 誰が入れる | 用途 |
|---|---|---|---|
| `GHCR_PULL_PAT` | **repo**（両環境で共用） | **あなた（1回）** | GHCR private イメージの pull（PAT・`read:packages`） |
| `MARIADB_ROOT_PASSWORD` | environment(staging/production) | 自動生成済み | MariaDB root |
| `MARIADB_PASSWORD` | environment(staging/production) | 自動生成済み | MariaDB アプリユーザ |

あなたがやるのは PAT の登録だけ:
```bash
gh secret set GHCR_PULL_PAT --body '<read:packages 権限の PAT>'   # repo スコープ
```
（`MARIADB_USER`=clarisse / `MARIADB_DATABASE`=clarisse_admin は既定値。変えたい場合のみ
`provision-secrets.sh` に env で渡す。GHCR を public 化すれば `GHCR_PULL_PAT` すら不要。）

### `admin-secret`（`CLARISSE_SECRET_KEY`）
admin が AI の API キーを封緘するマスタ鍵。**GitHub secret は不要** — `provision-secrets.sh` が
初回に `openssl rand -base64 32` で生成し、**2 回目以降は既存の値をそのまま維持**する
（鍵が変わると DB の暗号文を開けなくなるため上書きしない）。自分で決めた値を使いたいときだけ
`CLARISSE_SECRET_KEY` を env で渡す。鍵を失うと、admin の設定画面から API キーを登録し直すことになる。

### `admin-schedule-secret`（`CLARISSE_SCHEDULE_TOKEN`）
自動生成スケジュールの tick を認証する共有シークレット。admin と `schedule-ticker` CronJob が
**同じ namespace 内で照合するだけ**で人も外部も値を知る必要がないため、**GitHub secret は不要** —
`provision-secrets.sh` が初回に `openssl rand -hex 32` で生成し、**2 回目以降は既存の値を維持**する。

維持するのは鍵の互換のためではなく、**両者が同じ値を持ち続ける必要がある**ため。CronJob は tick の
たびに新しい Pod で secret を読み直すが、admin は Pod 起動時の env で値が固定される。毎回作り直すと、
admin が再起動しないデプロイ（イメージタグ据え置きの `set image` は no-op）で値がズレ、tick が
拒否され続ける。実行タイミング自体は管理画面（`/settings/schedule`）で変える。

### `admin-publish-secret`（D1 publish：admin → reader の配信キャッシュ）
admin の「配信キャッシュへ publish」は、remote では **Cloudflare D1 の REST API** を直接叩く
（wrangler バイナリに依存しない）。`provision-secrets.sh` は下の 4 つが**揃ったときだけ**
`admin-publish-secret` を作り、admin はそれを `envFrom`（`optional: true`）で受けて remote publish になる。
1 つでも欠ければ secret を作らず、admin は local publish のフォールバックのまま起動する。

| 値 | スコープ | 用途 |
|---|---|---|
| `CLARISSE_PUBLISH_ENV` | deploy ジョブが環境名から自動設定 | production / staging の区別 |
| `vars.CLOUDFLARE_ACCOUNT_ID` | environment | Cloudflare アカウント ID（reader と共用） |
| `vars.CLOUDFLARE_D1_DATABASE_ID` | environment | 配信先 D1 の UUID（reader と共用） |
| `secrets.CLOUDFLARE_API_TOKEN` | environment | D1:Edit 権限の API トークン（reader と共用） |

いずれも reader のデプロイで既に使っている値なので、admin 用に追加登録するものは無い。

### `admin-r2-secret`（画像入稿：admin → R2）
ヒーロー画像を R2 へ入稿するための S3 互換認証。`provision-secrets.sh` は下の 5 つが**揃ったときだけ**
`admin-r2-secret` を作り、admin は `envFrom`（`optional: true`）で受ける。欠ければ入稿は無効
（画面に「未設定」と出るだけで、起動や既存画像の表示には影響しない）。

| 値 | スコープ | 用途 |
|---|---|---|
| `R2_ACCOUNT_ID`（=`vars.CLOUDFLARE_ACCOUNT_ID`） | environment | R2 の S3 エンドポイント |
| `vars.R2_BUCKET` | environment | バケット名 |
| `secrets.R2_ACCESS_KEY_ID` | environment | R2 アクセスキー ID |
| `secrets.R2_SECRET_ACCESS_KEY` | environment | R2 シークレットアクセスキー |
| `vars.R2_PUBLIC_BASE_URL` | environment | 公開配信の基底 URL |

## 3) デプロイ
- **CI（推奨）**: `deploy-admin.yml` の deploy ジョブ（runner `[self-hosted, k3s]`）が overlay を
  `kubectl apply -k` → `rollout` する。
  - **staging**: `main` push で `overlays/staging` を apply → `rollout restart`（:main を再 pull）。
  - **production**: tag `vX.Y.Z` push（または workflow_dispatch）で `overlays/production` を apply →
    `set image :<tag>` → `rollout`。
- **手動**: `kubectl apply -k infra/k3s/overlays/{staging,production}`（初回に namespace/Deployment を作成）。
- 確認: `admin.clarisse.local` / `admin-stg.clarisse.local` を家庭内 DNS / hosts で k3s ノードへ。または
  `kubectl -n clarisse-stg port-forward svc/clarisse-admin 8080:80` → http://localhost:8080/health

## アクセス（hosts + HTTPS）
`.local` の 2 ホストを k3s ノード（例 `192.168.0.99`）に向ける。各 PC の hosts に:
```
192.168.0.99  admin.clarisse.local
192.168.0.99  admin-stg.clarisse.local
```
Ingress は websecure(443) で TLS 提供する（`https://admin.clarisse.local` / `https://admin-stg.clarisse.local`）。

### ローカル証明書（警告を消す）
`.local` は Let's Encrypt を使えないので、**mkcert** でローカル信頼の証明書を作り TLS secret にする。
無ければ Traefik 既定の自己署名で https 提供される（ブラウザ警告あり・動作はする）。
```bash
mkcert -install                                   # ローカル CA を OS/ブラウザに登録（初回のみ）
mkcert admin.clarisse.local                        # → admin.clarisse.local.pem / -key.pem
mkcert admin-stg.clarisse.local
kubectl -n clarisse     create secret tls admin-tls \
  --cert=admin.clarisse.local.pem --key=admin.clarisse.local-key.pem
kubectl -n clarisse-stg create secret tls admin-stg-tls \
  --cert=admin-stg.clarisse.local.pem --key=admin-stg.clarisse.local-key.pem
```

## 更新フロー（web と同じ契機）
- **main マージ** → web staging（Cloudflare）と admin staging（k3s `clarisse-stg`）へ自動デプロイ。
- **tag `vX.Y.Z`** → web production（Cloudflare）と admin production（k3s `clarisse`）へデプロイ。
- どちらも path で絞る（admin は `apps/admin/**` / `packages/**` 等の変更時のみ再デプロイ）。

## バックアップ
MariaDB は `mariadb` StatefulSet の PVC（`data-mariadb-0`）に永続化。`mariadb-dump` を cron/Job で
定期取得することを推奨（ユーザー方針: バックアップは厚めに）。
