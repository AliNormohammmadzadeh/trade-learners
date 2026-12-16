#!/usr/bin/env bash
# Commit the paper account onto the bot-state branch.
# The scheduled workflow is not triggered by pushes, and this branch is not the site branch,
# so a state update does not rebuild the static site or start another bot run.
set -euo pipefail

cd "$(dirname "$0")/../.."

STATE=bot/state/portfolio.json
if [[ ! -f "$STATE" ]]; then
  echo "No $STATE to publish."
  exit 0
fi

cp "$STATE" /tmp/paper-portfolio.json
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

git checkout -- "$STATE"
git fetch origin bot-state || true
if git rev-parse --verify --quiet origin/bot-state >/dev/null; then
  git checkout -B bot-state origin/bot-state
else
  git checkout -B bot-state
fi

mkdir -p bot/state
cp /tmp/paper-portfolio.json "$STATE"
git add -- "$STATE"
if git diff --cached --quiet; then
  echo "Paper account unchanged."
  exit 0
fi

git commit -m "chore: update paper portfolio state [skip ci]"
git push origin bot-state
echo "Published the paper account to bot-state."
