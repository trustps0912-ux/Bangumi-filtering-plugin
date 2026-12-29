#!/usr/bin/env bash
set -Eeuo pipefail

# One-command publisher for the Bangumi Filtering Plugin.
# Uses the user's existing Git credential helper or an authenticated GitHub CLI.
# It never force-pushes, rewrites remote history, or overwrites an existing tag.

REPOSITORY="trustps0912-ux/Bangumi-filtering-plugin"
REMOTE_URL="${BANGUMI_GIT_REMOTE:-https://github.com/${REPOSITORY}.git}"
SOURCE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
WORK_DIR=""

log() {
  printf '\n[%s] %s\n' "$1" "$2"
}

fail() {
  printf '\n[ERROR] %s\n' "$1" >&2
  exit 1
}

cleanup() {
  if [[ -n "$WORK_DIR" && -d "$WORK_DIR" ]]; then
    rm -rf -- "$WORK_DIR"
  fi
}
trap cleanup EXIT

log INFO "Checking required tools..."
for tool in git node npm rsync zip unzip; do
  command -v "$tool" >/dev/null 2>&1 || fail "'$tool' was not found. Install it before uploading."
done

NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
[[ "$NODE_MAJOR" =~ ^[0-9]+$ ]] || fail "Could not determine the installed Node.js version."
(( NODE_MAJOR >= 20 )) || fail "Node.js 20 or later is required; found $(node --version)."

# If GitHub CLI is installed and already authenticated, let it configure Git.
# Otherwise Git will use the macOS Keychain / configured credential helper / SSH agent.
if command -v gh >/dev/null 2>&1 && gh auth status --hostname github.com >/dev/null 2>&1; then
  gh auth setup-git >/dev/null 2>&1 || fail "GitHub CLI is logged in, but 'gh auth setup-git' failed."
fi

cd "$SOURCE_DIR"
VERSION="$(node --input-type=module -e 'import fs from "node:fs"; console.log(JSON.parse(fs.readFileSync("package.json", "utf8")).version)')"
MANIFEST_VERSION="$(node --input-type=module -e 'import fs from "node:fs"; console.log(JSON.parse(fs.readFileSync("manifest.json", "utf8")).version)')"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Invalid package.json semantic version: $VERSION"
[[ "$VERSION" == "$MANIFEST_VERSION" ]] || fail "Version mismatch: package.json=$VERSION, manifest.json=$MANIFEST_VERSION"
TAG="v${VERSION}"

log INFO "Checking access to ${REPOSITORY} and checking that ${TAG} does not already exist..."
if ! git ls-remote --heads "$REMOTE_URL" main >/dev/null 2>&1; then
  fail "Cannot read the repository's main branch. Check your GitHub login and repository access. You can also set BANGUMI_GIT_REMOTE to an SSH URL."
fi
if git ls-remote --exit-code --tags "$REMOTE_URL" "refs/tags/${TAG}" >/dev/null 2>&1; then
  fail "Remote tag ${TAG} already exists. Existing releases are never overwritten."
fi

WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/bangumi-filtering-plugin-${VERSION}.XXXXXX")"
log INFO "Cloning the remote main branch into a temporary directory..."
git clone --branch main --single-branch "$REMOTE_URL" "$WORK_DIR" || fail "Could not clone ${REPOSITORY}."

log INFO "Removing only the obsolete, damaged bootstrap snapshot from the temporary clone..."
# The repository previously stored truncated Base64 source snapshots and a
# one-time extractor workflow. The verified source now comes from this v0.2.5
# project folder. Remove these exact legacy paths from the temporary clone;
# never delete anything from SOURCE_DIR and never use rsync --delete.
rm -rf -- "$WORK_DIR/bootstrap"
rm -f -- "$WORK_DIR/.github/workflows/bootstrap-source.yml"

log INFO "Syncing the source folder into the clone (without delete-sync)..."
rsync -a \
  --exclude='.git/' \
  --exclude='node_modules/' \
  --exclude='dist/' \
  --exclude='.DS_Store' \
  "$SOURCE_DIR/" "$WORK_DIR/"
cd "$WORK_DIR"

# A clean Mac may not have a global Git author configured. Set identity only
# inside this temporary clone, leaving the user's global Git configuration
# untouched. Prefer their configured identity; otherwise reuse the author
# identity already present in the repository's latest commit.
AUTHOR_NAME="${GIT_AUTHOR_NAME:-$(git config --global --get user.name 2>/dev/null || git log -1 --format='%an')}"
AUTHOR_EMAIL="${GIT_AUTHOR_EMAIL:-$(git config --global --get user.email 2>/dev/null || git log -1 --format='%ae')}"
[[ -n "$AUTHOR_NAME" ]] || AUTHOR_NAME="Bangumi Clean Maintainer"
[[ -n "$AUTHOR_EMAIL" ]] || AUTHOR_EMAIL="41898282+github-actions[bot]@users.noreply.github.com"
git config user.name "$AUTHOR_NAME"
git config user.email "$AUTHOR_EMAIL"

log TEST "Running automated tests..."
npm test || fail "Automated tests failed. Nothing has been pushed."

log BUILD "Building the Chrome extension package..."
npm run build || fail "Build failed. Nothing has been pushed."
BUILD_ZIP="dist/bangumi-clean-${VERSION}.zip"
[[ -s "$BUILD_ZIP" ]] || fail "Build output is missing: ${BUILD_ZIP}"
unzip -t "$BUILD_ZIP" >/dev/null || fail "The generated Chrome ZIP failed its integrity check."

log INFO "Preparing a normal commit (no force push)..."
git add -A
if ! git diff --cached --quiet; then
  git commit -m "release: ${TAG}" || fail "Git commit failed. Nothing has been pushed."
else
  printf 'No source changes to commit; the existing main commit will be tagged.\n'
fi

log PUSH "Pushing main using fast-forward rules..."
git push origin main || fail "Push to main failed. No force push was attempted; check whether remote main changed."

log TAG "Creating and pushing the annotated version tag ${TAG}..."
git tag -a "$TAG" -m "Bangumi Clean ${TAG}" || fail "Could not create local tag ${TAG}."
git push origin "$TAG" || fail "Tag push failed. Check GitHub before retrying; tags are never overwritten."

printf '\n[SUCCESS] Source pushed to %s on main; tag %s was pushed.\n' "$REPOSITORY" "$TAG"
printf 'GitHub Actions should now run CI and create the GitHub Release.\n'
printf 'Actions: https://github.com/%s/actions\n' "$REPOSITORY"
printf 'Release: https://github.com/%s/releases/tag/%s\n' "$REPOSITORY" "$TAG"
