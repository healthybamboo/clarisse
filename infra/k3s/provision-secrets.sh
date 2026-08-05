#!/usr/bin/env bash
# CI から呼ぶ: k3s 上に namespace と secret（mariadb-secret / ghcr-pull）を冪等 upsert する。
# 値は GitHub の secret（env で注入）から来る。人手の kubectl create は不要。
#   使い方: provision-secrets.sh <namespace>
#   要 env: MARIADB_ROOT_PASSWORD, MARIADB_PASSWORD, GHCR_PULL_PAT, GHCR_USER
#   任意 env: MARIADB_USER(=clarisse), MARIADB_DATABASE(=clarisse_admin),
#             CLARISSE_SECRET_KEY / CLARISSE_SCHEDULE_TOKEN
#             （どちらも未指定なら初回に自動生成し、以降は既存値を維持する）
#   任意 env（D1 publish。4 つ揃ったときだけ admin-publish-secret を作る＝remote publish 有効）:
#     CLARISSE_PUBLISH_ENV(production|staging), CLOUDFLARE_ACCOUNT_ID,
#     CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID
#   任意 env（画像入稿。5 つ揃ったときだけ admin-r2-secret を作る＝R2 入稿有効）:
#     R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_BASE_URL
#   任意 env（管理画面の Basic 認証の上書き。指定したときだけ admin-basic-auth-secret を作る）:
#     ADMIN_BASIC_AUTH（"user:pass"）。未指定なら admin は README 記載の既定値で認証する。
#   任意 env（ランキングの計測。指定したときだけ admin-analytics-secret を作る）:
#     CF_WEB_ANALYTICS_SITE_TAG
set -euo pipefail

NS="${1:?usage: provision-secrets.sh <namespace>}"

# k3s ノードには単体 kubectl が無いことがあるため k3s 同梱の kubectl にフォールバック。
if command -v kubectl >/dev/null 2>&1; then
  K=(kubectl)
else
  K=(k3s kubectl)
fi

# 必須シークレットの空チェック（空だと壊れた secret を作って pull/認証が失敗するため即落とす）。
: "${GHCR_PULL_PAT:?GHCR_PULL_PAT is not set (register it as a GitHub secret)}"
: "${GHCR_USER:?GHCR_USER is not set}"
: "${MARIADB_ROOT_PASSWORD:?MARIADB_ROOT_PASSWORD is not set}"
: "${MARIADB_PASSWORD:?MARIADB_PASSWORD is not set}"

MARIADB_USER="${MARIADB_USER:-clarisse}"
MARIADB_DATABASE="${MARIADB_DATABASE:-clarisse_admin}"

# namespace（overlay でも作るが、secret を先に置くため冪等に用意する）。
"${K[@]}" create namespace "$NS" --dry-run=client -o yaml | "${K[@]}" apply -f -

# MariaDB 認証（mariadb と admin が envFrom で参照）。
"${K[@]}" -n "$NS" create secret generic mariadb-secret \
  --from-literal=MARIADB_ROOT_PASSWORD="$MARIADB_ROOT_PASSWORD" \
  --from-literal=MARIADB_DATABASE="$MARIADB_DATABASE" \
  --from-literal=MARIADB_USER="$MARIADB_USER" \
  --from-literal=MARIADB_PASSWORD="$MARIADB_PASSWORD" \
  --dry-run=client -o yaml | "${K[@]}" apply -f -

# admin の機密値マスタ鍵（AI の API キーを封緘する）。**既存があれば絶対に上書きしない**
# （鍵が変わると DB に入っている暗号文を開けなくなるため）。初回だけ生成して固定する。
EXISTING_SECRET_KEY="$("${K[@]}" -n "$NS" get secret admin-secret -o jsonpath='{.data.CLARISSE_SECRET_KEY}' 2>/dev/null || true)"
if [ -n "$EXISTING_SECRET_KEY" ]; then
  SECRET_KEY="$(printf %s "$EXISTING_SECRET_KEY" | base64 -d)"
else
  SECRET_KEY="${CLARISSE_SECRET_KEY:-$(openssl rand -base64 32)}"
fi
"${K[@]}" -n "$NS" create secret generic admin-secret \
  --from-literal=CLARISSE_SECRET_KEY="$SECRET_KEY" \
  --dry-run=client -o yaml | "${K[@]}" apply -f -

# 画像入稿（admin → R2）。5 つ揃ったときだけ作る（admin の config は all-or-none）。欠ければ作らず、
# 入稿は無効（画面に「未設定」と出る）。optional な envFrom で受けるので未作成でも admin は起動する。
if [ -n "${R2_ACCOUNT_ID:-}" ] && [ -n "${R2_BUCKET:-}" ] && [ -n "${R2_ACCESS_KEY_ID:-}" ] &&
  [ -n "${R2_SECRET_ACCESS_KEY:-}" ] && [ -n "${R2_PUBLIC_BASE_URL:-}" ]; then
  "${K[@]}" -n "$NS" create secret generic admin-r2-secret \
    --from-literal=R2_ACCOUNT_ID="$R2_ACCOUNT_ID" \
    --from-literal=R2_BUCKET="$R2_BUCKET" \
    --from-literal=R2_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" \
    --from-literal=R2_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" \
    --from-literal=R2_PUBLIC_BASE_URL="$R2_PUBLIC_BASE_URL" \
    --dry-run=client -o yaml | "${K[@]}" apply -f -
fi

# 管理画面の Basic 認証の上書き。指定されたときだけ作る（未指定なら admin 既定値のまま）。
# **既定に戻したいときは secret を手で消す**（ここで空を書くと "認証なし" の意味になってしまう）。
if [ -n "${ADMIN_BASIC_AUTH:-}" ]; then
  "${K[@]}" -n "$NS" create secret generic admin-basic-auth-secret \
    --from-literal=BASIC_AUTH="$ADMIN_BASIC_AUTH" \
    --dry-run=client -o yaml | "${K[@]}" apply -f -
fi

# ランキングを実閲覧数で作るための計測サイト識別子。アカウント ID と API トークンは
# admin-publish-secret と共有するので、ここで足すのはサイトタグだけ。
if [ -n "${CF_WEB_ANALYTICS_SITE_TAG:-}" ]; then
  "${K[@]}" -n "$NS" create secret generic admin-analytics-secret \
    --from-literal=CF_WEB_ANALYTICS_SITE_TAG="$CF_WEB_ANALYTICS_SITE_TAG" \
    --dry-run=client -o yaml | "${K[@]}" apply -f -
fi

# 自動生成スケジュールの tick 認証（admin ⇔ schedule-ticker CronJob の共有シークレット）。
# admin-secret と同じく**既存があれば絶対に上書きしない**。理由は鍵の互換ではなく「両者が同じ値を
# 持ち続ける必要がある」ため: CronJob は tick のたびに新しい Pod で secret を読み直すが、admin は
# Pod 起動時の env で固定される。毎回作り直すと、admin が再起動しないデプロイ（イメージタグ据え置きの
# set image は no-op）で両者の値がズレ、tick が 401 で弾かれ続ける。
# この値は namespace 内の照合にしか使わず人も外部も知る必要がないので、GitHub secret にはせず
# **初回に自動生成**する（env で渡せば初回だけそれを使う）。
EXISTING_SCHEDULE_TOKEN="$("${K[@]}" -n "$NS" get secret admin-schedule-secret -o jsonpath='{.data.CLARISSE_SCHEDULE_TOKEN}' 2>/dev/null || true)"
if [ -n "$EXISTING_SCHEDULE_TOKEN" ]; then
  SCHEDULE_TOKEN="$(printf %s "$EXISTING_SCHEDULE_TOKEN" | base64 -d)"
else
  SCHEDULE_TOKEN="${CLARISSE_SCHEDULE_TOKEN:-$(openssl rand -hex 32)}"
fi
"${K[@]}" -n "$NS" create secret generic admin-schedule-secret \
  --from-literal=CLARISSE_SCHEDULE_TOKEN="$SCHEDULE_TOKEN" \
  --dry-run=client -o yaml | "${K[@]}" apply -f -

# GHCR pull（private イメージ用）。docker-username は owner、password は read:packages の PAT。
"${K[@]}" -n "$NS" create secret docker-registry ghcr-pull \
  --docker-server=ghcr.io \
  --docker-username="$GHCR_USER" \
  --docker-password="$GHCR_PULL_PAT" \
  --dry-run=client -o yaml | "${K[@]}" apply -f -

# D1 publish 認証（admin → D1 REST API）。4 つ揃ったときだけ作る（admin の config は all-or-none で、
# 半端だと起動時に落ちるため）。1 つでも欠ければ作らず、admin は local publish のフォールバックになる。
if [ -n "${CLARISSE_PUBLISH_ENV:-}" ] && [ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ] &&
  [ -n "${CLOUDFLARE_API_TOKEN:-}" ] && [ -n "${CLOUDFLARE_D1_DATABASE_ID:-}" ]; then
  "${K[@]}" -n "$NS" create secret generic admin-publish-secret \
    --from-literal=CLARISSE_PUBLISH_ENV="$CLARISSE_PUBLISH_ENV" \
    --from-literal=CLOUDFLARE_ACCOUNT_ID="$CLOUDFLARE_ACCOUNT_ID" \
    --from-literal=CLOUDFLARE_API_TOKEN="$CLOUDFLARE_API_TOKEN" \
    --from-literal=CLOUDFLARE_D1_DATABASE_ID="$CLOUDFLARE_D1_DATABASE_ID" \
    --dry-run=client -o yaml | "${K[@]}" apply -f -
  echo "provisioned secrets in namespace '$NS' (mariadb-secret, admin-secret, admin-schedule-secret, admin-publish-secret, ghcr-pull)"
else
  echo "provisioned secrets in namespace '$NS' (mariadb-secret, admin-secret, admin-schedule-secret, ghcr-pull); D1 publish creds not set → local publish"
fi
