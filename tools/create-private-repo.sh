#!/bin/bash
# Explicitly invoked on the owner's computer only. Never run by the simulation.
set -eu
cd "$(dirname "$0")/.."
account=abhi1228-DAM
repository="$account/tesseract-nexus"
command -v gh >/dev/null || { echo 'Install GitHub CLI from https://cli.github.com/ first.' >&2; exit 1; }
export GH_HOST=github.com
[ "$(git rev-parse --show-toplevel)" = "$(pwd -P)" ] || { echo 'Open the extracted repository first.' >&2; exit 1; }
[ "$(git branch --show-current)" = main ] || { echo 'Expected the main branch.' >&2; exit 1; }
[ -z "$(git remote)" ] || { echo 'Remote already configured. No changes made.' >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo 'Review the working tree before publishing.' >&2; exit 1; }
owner=$(gh api user --jq .login)
[ "$owner" = "$account" ] || { echo "Sign in as $account first." >&2; exit 1; }
gh repo create "$repository" --private --source=. --remote=origin --push \
  --description "Programmable robotic surface with a one-cell ESP32 bench and offline simulator"
gh repo view "$repository" --json url,visibility
