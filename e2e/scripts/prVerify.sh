#!/usr/bin/env bash
# その PR の“使い捨て”e2e (e2e/pr/) を全オプション（video/trace/screenshot）付きで実行し、
# PR 番号でラベルした出力に録画を残す。レビュアーはこの録画/レポートを見るだけで動作確認できる。
#
# 使い方:
#   pnpm e2e:pr          # 現在ブランチの PR 番号を gh で自動解決（無ければ "local"）
#   pnpm e2e:pr 42       # PR 番号を明示（出力を pr-42 でラベル）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

# PR 番号: 引数優先 → gh から現在ブランチの PR → "local"
PR="${1:-}"
if [ -z "$PR" ] && command -v gh >/dev/null 2>&1; then
  PR="$(gh pr view --json number -q .number 2>/dev/null || true)"
fi
PR="${PR:-local}"

# この PR に使い捨て spec が無ければ何もしない（動作確認したい変更ぶんを e2e/pr/ に置く）。
if ! ls e2e/pr/*.spec.ts >/dev/null 2>&1; then
  echo "▲ e2e/pr/ に使い捨て spec がありません。この PR の動作確認 spec を追加してください（e2e/pr/README.md 参照）。"
  exit 0
fi

echo "▶ PR #${PR}: 使い捨て e2e を録画つきで実行します…"
# MariaDB + ローカル D1 を用意（既に起動していれば no-op）
pnpm db:up && pnpm db:init

OUT="test-results/pr-${PR}"
REPORT="playwright-report/pr-${PR}"
# video/trace/screenshot は playwright.config の pr プロジェクトで常時 on。出力を PR 番号でラベル。
PLAYWRIGHT_HTML_REPORT="${REPORT}" \
  pnpm --filter clarisse-e2e exec playwright test \
    --project=pr --output="${OUT}" --reporter=list,html --pass-with-no-tests

echo ""
echo "✓ 完了（PR #${PR}）"
echo "  録画:   e2e/${OUT}/**/video.webm"
echo "  レポート（動画つき）を開く:"
echo "    pnpm --filter clarisse-e2e exec playwright show-report ${REPORT}"
