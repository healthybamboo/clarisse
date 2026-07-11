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

## 1) イメージ（GHCR・arm64）
**GHCR** に push（GitHub Actions `deploy-admin.yml`、`linux/arm64` を含む multi-arch）→
k3s（ラズパイ=arm64）が pull する。self-hosted runner（`[self-hosted, k3s]`・arm64）が
overlay を apply → `rollout` する。

ローカルで焼く場合（開発用）:
```bash
docker build -f infra/k3s/Dockerfile.admin -t clarisse-admin:latest .
docker save clarisse-admin:latest | sudo k3s ctr images import -
```

## 2) Secret を用意（初回のみ・手動・namespace ごと）
CI（`kubectl apply -k`）は secret を含めないので、**両 namespace に**事前に作る:
```bash
cp infra/k3s/secrets.example.yaml infra/k3s/secrets.yaml   # MariaDB パスワード等を編集
for ns in clarisse clarisse-stg; do
  kubectl create namespace "$ns" --dry-run=client -o yaml | kubectl apply -f -
  kubectl -n "$ns" apply -f infra/k3s/secrets.yaml
  kubectl -n "$ns" create secret docker-registry ghcr-pull \
    --docker-server=ghcr.io --docker-username=<gh-user> \
    --docker-password=<gh-pat-with-read:packages>
done
```
> 現状 admin は `/health` のみ（D1 publisher 未実装）。起動に Cloudflare 認証は不要なので
> `admin-secret` / `CLARISSE_PUBLISH_ENV` は注入しない（`base/admin.yaml` のコメント参照）。
> publisher 実装時に admin-secret を作り、overlay で env/envFrom を有効化する（staging は publish 先を staging D1 に）。

## 3) デプロイ
- **CI（推奨）**: `deploy-admin.yml` の deploy ジョブ（runner `[self-hosted, k3s]`）が overlay を
  `kubectl apply -k` → `rollout` する。
  - **staging**: `main` push で `overlays/staging` を apply → `rollout restart`（:main を再 pull）。
  - **production**: tag `vX.Y.Z` push（または workflow_dispatch）で `overlays/production` を apply →
    `set image :<tag>` → `rollout`。
- **手動**: `kubectl apply -k infra/k3s/overlays/{staging,production}`（初回に namespace/Deployment を作成）。
- 確認: `admin.clarisse.local` / `admin-stg.clarisse.local` を家庭内 DNS / hosts で k3s ノードへ。または
  `kubectl -n clarisse-stg port-forward svc/clarisse-admin 8080:80` → http://localhost:8080/health

## 更新フロー
`apps/admin` を更新 → main push で staging に自動反映、tag で production に反映。

## バックアップ
MariaDB は `mariadb` StatefulSet の PVC（`data-mariadb-0`）に永続化。`mariadb-dump` を cron/Job で
定期取得することを推奨（ユーザー方針: バックアップは厚めに）。
