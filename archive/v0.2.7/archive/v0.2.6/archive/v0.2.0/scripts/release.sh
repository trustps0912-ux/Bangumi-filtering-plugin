#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

NEW_VERSION="${1:-}"
if [[ ! "$NEW_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Usage: npm run release -- <major.minor.patch>" >&2
  exit 2
fi

CURRENT_VERSION="$(node -p "require('./manifest.json').version")"
if [[ "$NEW_VERSION" == "$CURRENT_VERSION" ]]; then
  echo "New version must differ from current version $CURRENT_VERSION." >&2
  exit 2
fi

node --input-type=module - "$CURRENT_VERSION" "$NEW_VERSION" <<'NODE'
const current = process.argv[2].split('.').map(Number);
const next = process.argv[3].split('.').map(Number);
const greater = next.some((part, i) => part > current[i] && next.slice(0, i).every((v, j) => v === current[j]));
if (!greater) {
  console.error(`Version must increase: ${process.argv[2]} -> ${process.argv[3]}`);
  process.exit(1);
}
NODE

if [[ "$(git branch --show-current)" != "main" ]]; then
  echo "Release must be prepared from the main branch." >&2
  exit 1
fi

if ! git remote get-url origin >/dev/null 2>&1; then
  echo "Git remote 'origin' is not configured." >&2
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Working tree is not clean. Commit or stash unrelated changes before releasing." >&2
  exit 1
fi

if [[ ! -f CURRENT_VERSION_ISSUES.md ]]; then
  echo "CURRENT_VERSION_ISSUES.md is missing; record known issues before release." >&2
  exit 1
fi

# Validate release notes before making any version or archive changes.
if ! grep -Fq "## [$NEW_VERSION]" CHANGELOG.md; then
  echo "CHANGELOG.md must contain a ## [$NEW_VERSION] entry before release." >&2
  exit 1
fi

npm test
node scripts/archive-current-version.mjs
node scripts/set-version.mjs "$NEW_VERSION"
cat > CURRENT_VERSION_ISSUES.md <<ISSUES
# 当前版本问题记录：v${NEW_VERSION}

状态：开发中。

## 已知问题

- 暂无已确认问题。此处必须随着开发与测试持续更新；不能因为模板写着“暂无”就跳过验证。

## 测试与修复记录

- 在开发过程中记录复现步骤、影响范围、处理状态与修复版本。
ISSUES
npm test
npm run build

git add -A
git commit -m "release: v${NEW_VERSION}"
git tag -a "v${NEW_VERSION}" -m "Release v${NEW_VERSION}"
git push origin main --follow-tags

echo "Pushed v${NEW_VERSION}. GitHub Actions will package the extension and create the Release if CI succeeds."
