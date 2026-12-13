#!/usr/bin/env bash
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export GH_HOST="github.com"
REPO_NAME="${1:-steel-gear-rogue}"
command -v git >/dev/null 2>&1 || { echo 'Error: git not found'; exit 1; }
command -v gh >/dev/null 2>&1 || { echo 'Error: gh not found'; exit 1; }
gh auth status --hostname github.com || { echo 'Run: gh auth login --hostname github.com --git-protocol https --web'; exit 1; }
[ -d .git ] || git init -b main
git add .
git diff --cached --quiet || git commit -m "feat: Steel Gear Rogue v1.4 (stage x difficulty unlock matrix, 20m single-stage run, 2x speed)"
if git remote get-url origin >/dev/null 2>&1; then
  ORIGIN_URL="$(git remote get-url origin)"
  if [[ "$ORIGIN_URL" != *"github.com"* ]]; then
    echo "Error: origin ($ORIGIN_URL) is not github.com. Remove it first: git remote remove origin"
    exit 1
  fi
  git push -u origin main
else
  gh repo create "$REPO_NAME" --public --source=. --remote=origin --push
fi
