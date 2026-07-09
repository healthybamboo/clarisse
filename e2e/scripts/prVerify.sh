#!/usr/bin/env bash
# その PR の“使い捨て”e2e (e2e/pr/pr-<PR番号>.spec.ts) を全オプション（video/trace/screenshot）
# 付きで実行し、PR 番号でラベルした出力に録画を残す。レビュアーは録画/レポートを見るだけで動作確認できる。
# 使い捨てだが削除は不要——証票としてリポジトリに残してよい（他 PR の spec は対象にしない）。
#
# 使い方:
#   pnpm e2e:pr          # 現在ブランチの PR 番号を gh で自動解決
#   pnpm e2e:pr 42       # PR 番号を明示（e2e/pr/pr-42.spec.ts を実行）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

# PR 番号: 引数優先 → gh から現在ブランチの PR
PR="${1:-}"
if [ -z "$PR" ] && command -v gh >/dev/null 2>&1; then
  PR="$(gh pr view --json number -q .number 2>/dev/null || true)"
fi
if [ -z "$PR" ]; then
  echo "▲ PR 番号を解決できません。引数で渡してください（例: pnpm e2e:pr 42）。"
  exit 0
fi

SPEC="e2e/pr/pr-${PR}.spec.ts"
# この PR に対応する使い捨て spec が無ければ何もしない（前提: PR 番号が発行されて初めて作れる）。
if [ ! -f "$SPEC" ]; then
  echo "▲ ${SPEC} がありません。この PR の動作確認 spec を追加してください（e2e/pr/README.md 参照）。"
  exit 0
fi

echo "▶ PR #${PR}: ${SPEC} を録画つきで実行します…"
# MariaDB + ローカル D1 を用意（既に起動していれば no-op）
pnpm db:up && pnpm db:init

OUT="test-results/pr-${PR}"
REPORT="playwright-report/pr-${PR}"
# video/trace/screenshot は playwright.config の pr プロジェクトで常時 on。この PR の spec だけを回す。
PLAYWRIGHT_HTML_REPORT="${REPORT}" \
  pnpm --filter clarisse-e2e exec playwright test \
    --project=pr "pr-${PR}.spec.ts" --output="${OUT}" --reporter=list,html

echo ""
echo "✓ 完了（PR #${PR}）"
echo "  録画:   e2e/${OUT}/**/video.webm"
echo "  レポート（動画つき）を開く:"
echo "    pnpm --filter clarisse-e2e exec playwright show-report ${REPORT}"
