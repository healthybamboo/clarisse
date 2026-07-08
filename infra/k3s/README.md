# Clarisse admin — 自宅 k3s

reader（clarisse.news）は Cloudflare Workers。**admin（`apps/admin` = Hono on Node + MariaDB）はここ（自宅 k3s）** で運用する。admin は MariaDB を編集元に持ち、`wrangler d1 execute --remote` で本番 D1 に publish する。

```
infra/k3s/
  namespace.yaml         clarisse namespace
  mariadb.yaml           MariaDB StatefulSet + Service + init ConfigMap
  admin.yaml             admin Deployment + Service + Ingress(admin.clarisse.local)
  secrets.example.yaml   → コピーして secrets.yaml を作る（gitignore 済み）
  kustomization.yaml     namespace/mariadb/admin をまとめて apply
  Dockerfile.admin       apps/admin を焼くイメージ（build context = リポジトリルート）
```

## 前提
- 事前に `apps/admin/wrangler.toml` の `database_id` を本番 D1 の ID で埋める（`apps/web/wrangler.toml` と同じ値）。これがイメージに焼き込まれる。

## 1) イメージ（GHCR・arm64）
本番は **GHCR** に push（GitHub Actions `deploy-admin.yml`、`linux/arm64` を含む multi-arch）→
k3s（ラズパイ=arm64）が pull する。`admin.yaml` の `image: ghcr.io/<owner>/clarisse-admin:latest`
の `<owner>` を置換。GHCR は private なので pull secret を作る:
```bash
kubectl -n clarisse create secret docker-registry ghcr-pull \
  --docker-server=ghcr.io --docker-username=<gh-user> \
  --docker-password=<gh-pat-with-read:packages>
```
後日 k3s に **self-hosted runner**（`[self-hosted, k3s]` ラベル・arm64）を登録すると、タグ push で
`deploy-admin.yml` の deploy ジョブが `kubectl set image` → `rollout` を実行する。

ローカルで焼く場合（開発用）:
```bash
docker build -f infra/k3s/Dockerfile.admin -t clarisse-admin:latest .
docker save clarisse-admin:latest | sudo k3s ctr images import -   # image を clarisse-admin:latest に戻す
```

## 2) Secret を用意
```bash
cp infra/k3s/secrets.example.yaml infra/k3s/secrets.yaml
# 値を編集（MariaDB パスワード / Cloudflare API トークン・アカウントID）
kubectl apply -f infra/k3s/secrets.yaml
```

## 3) デプロイ
```bash
kubectl apply -k infra/k3s
```
- `admin.clarisse.local` を家庭内 DNS / hosts で k3s ノードに向ける。
- 直接確認: `kubectl -n clarisse port-forward svc/clarisse-admin 8080:80` → http://localhost:8080/health

## 更新フロー
`apps/admin` を更新 → イメージ再ビルド＆import → `kubectl -n clarisse rollout restart deploy/clarisse-admin`。
（`infra/ansible` に一連を playbook 化してある。）

## バックアップ
MariaDB は `mariadb` StatefulSet の PVC（`data-mariadb-0`）に永続化。`mariadb-dump` を cron/Job で
定期取得することを推奨（ユーザー方針: バックアップは厚めに）。
