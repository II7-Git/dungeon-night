#!/usr/bin/env bash
# Prints "true" when the changes since commit $1 can affect the game, "false" when only documents, Package/ or the version number changed.
# Anything uncertain counts as true.
set -u
base="${1:-}"
git rev-parse -q --verify "$base^{commit}" > /dev/null 2>&1 || { echo true; exit 0; }
files=$(git -c core.quotepath=off diff --no-renames --name-only "$base" HEAD) || { echo true; exit 0; }
while IFS= read -r f; do
  case "$f" in
    '' | *.md | Package/* | src/HowToPlay.txt) ;;
    package.json | package-lock.json)
      # A dependency change always touches more than its version line
      git diff -U0 "$base" HEAD -- "$f" | grep -E '^[+-]' | grep -vE '^(\+\+\+|---) ' | grep -qvE '^[+-] *"version": "[0-9.]+",?$' && { echo true; exit 0; } ;;
    *) echo true; exit 0 ;;
  esac
done <<< "$files"
echo false
