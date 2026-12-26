#!/usr/bin/env bash
# Prepare one release commit and its tag. Nothing is pushed by this script.
set -euo pipefail

version="${1:?Usage: prepare-release.sh vX.Y.Z <develop-ref>}"
source_ref="${2:?Missing develop ref}"
if [[ ! "$version" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$ ]]; then
  echo "Invalid release version: expected vX.Y.Z" >&2
  exit 1
fi
git check-ref-format "refs/tags/$version"
if git show-ref --verify --quiet "refs/tags/$version"; then
  echo "Release tag already exists: $version" >&2
  exit 1
fi
if [[ "$(git branch --show-current)" != main ]]; then
  echo "Release must be prepared from main" >&2
  exit 1
fi
if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
  echo "Working tree must be clean" >&2
  exit 1
fi

before="$(git rev-parse HEAD)"
source="$(git rev-parse --verify "${source_ref}^{commit}")"
if git merge-base --is-ancestor "$source" "$before"; then
  echo "No unreleased develop commits" >&2
  exit 1
fi

# --no-ff prevents a fast-forward from bypassing --no-commit.
# Resolve CMS-owned paths from the original main snapshot even on merge conflicts.
if ! git merge --no-ff --no-commit "$source"; then
  if ! git rev-parse --verify -q MERGE_HEAD >/dev/null; then
    echo "Merge could not be prepared" >&2
    exit 1
  fi
fi

for path in _posts assets/images/posts; do
  if [[ -n "$(git ls-tree -r --name-only "$before" -- "$path")" || -n "$(git ls-files -- "$path")" ]]; then
    git restore --source="$before" --staged --worktree -- "$path"
  fi
done

# Never auto-resolve non-CMS conflicts or let a release overwrite published content.
if [[ -n "$(git ls-files --unmerged)" ]]; then
  echo "Unresolved conflicts outside CMS content; release stopped" >&2
  git diff --name-only --diff-filter=U >&2
  git merge --abort
  exit 1
fi
if ! git diff --cached --quiet "$before" -- _posts assets/images/posts; then
  echo "CMS content changed unexpectedly; release stopped" >&2
  git merge --abort
  exit 1
fi

# Compare against the original main tree, not the staging area after committing.
if git diff --cached --quiet "$before"; then
  echo "No website changes to release" >&2
  git merge --abort
  exit 1
fi

git diff --cached --stat "$before"
git commit -m "Release $version"
git tag -a "$version" -m "Release $version"
