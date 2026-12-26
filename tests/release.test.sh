#!/usr/bin/env bash
set -euo pipefail

script="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/.github/scripts/prepare-release.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

init_repo() {
  local repo="$1"
  mkdir -p "$repo"
  git -C "$repo" init -q -b main
  git -C "$repo" config user.name Test
  git -C "$repo" config user.email test@example.invalid
  mkdir -p "$repo/_posts" "$repo/assets/images/posts"
  echo old > "$repo/index.html"
  echo article > "$repo/_posts/old.md"
  echo cover > "$repo/assets/images/posts/old.png"
  git -C "$repo" add .
  git -C "$repo" commit -qm base
  git -C "$repo" branch develop
}

repo="$work/normal"
init_repo "$repo"
(
  cd "$repo"
  git switch -q develop
  git rm -q _posts/old.md assets/images/posts/old.png
  echo new > index.html
  mkdir -p _posts assets/images/posts
  echo draft > _posts/draft.md
  echo draft > assets/images/posts/draft.png
  git add .
  git commit -qm design
  git switch -q main
  echo edited > _posts/old.md
  echo published > _posts/new.md
  echo updated > assets/images/posts/old.png
  echo cover > assets/images/posts/new.png
  git add .
  git commit -qm decap
  before="$(git rev-parse HEAD)"
  bash "$script" v3.5.0 develop
  git diff --exit-code "$before" HEAD -- _posts assets/images/posts
  test "$(cat index.html)" = new
  test "$(git rev-parse 'v3.5.0^{commit}')" = "$(git rev-parse HEAD)"
  test "$(git rev-parse HEAD^1)" = "$before"
  test "$(git rev-parse HEAD^2)" = "$(git rev-parse develop)"
  test ! -f _posts/draft.md
  test ! -f assets/images/posts/draft.png
  after="$(git rev-parse HEAD)"
  if bash "$script" v3.5.0 develop; then exit 1; fi
  if bash "$script" v3.5.1 develop; then exit 1; fi
  if bash "$script" 'bad version' develop; then exit 1; fi
  test "$(git rev-parse HEAD)" = "$after"
  test -z "$(git status --porcelain)"
)
echo "Release, CMS conflicts/additions, duplicate tag, no-op and bad version: OK"

repo="$work/conflict"
init_repo "$repo"
(
  cd "$repo"
  git switch -q develop
  echo develop > index.html
  git commit -qam design
  git switch -q main
  echo main > index.html
  git commit -qam hotfix
  before="$(git rev-parse HEAD)"
  if bash "$script" v3.5.0 develop; then exit 1; fi
  test "$(git rev-parse HEAD)" = "$before"
  test -z "$(git status --porcelain)"
  ! git show-ref --verify --quiet refs/tags/v3.5.0
)
echo "Unrelated conflicts stop release without tag or commit: OK"

repo="$work/fast-forward"
init_repo "$repo"
(
  cd "$repo"
  git switch -q develop
  echo new > index.html
  git commit -qam design
  git switch -q main
  before="$(git rev-parse HEAD)"
  bash "$script" v3.5.0 develop
  test "$(git rev-parse HEAD^1)" = "$before"
  test "$(git rev-parse HEAD^2)" = "$(git rev-parse develop)"
)
echo "Fast-forward case still creates release commit: OK"

repo="$work/concurrent"
remote="$work/remote.git"
init_repo "$repo"
git init -q --bare -b main "$remote"
(
  cd "$repo"
  git remote add origin "$remote"
  git push -q origin main develop
  git switch -q develop
  echo next > index.html
  git commit -qam design
  git push -q origin develop
  git switch -q main
  # A release is prepared, then Decap publishes before it can push.
  bash "$script" v3.5.0 develop
  git clone -q "$remote" "$work/concurrent-decap"
  git -C "$work/concurrent-decap" config user.name Decap
  git -C "$work/concurrent-decap" config user.email decap@example.invalid
  echo newer > "$work/concurrent-decap/_posts/old.md"
  git -C "$work/concurrent-decap" commit -qam decap
  git -C "$work/concurrent-decap" push -q origin main
  if git push --atomic origin HEAD:refs/heads/main refs/tags/v3.5.0:refs/tags/v3.5.0; then exit 1; fi
  ! git --git-dir="$remote" show-ref --verify --quiet refs/tags/v3.5.0
  test "$(git --git-dir="$remote" show main:_posts/old.md)" = newer
)
echo "Atomic push preserves a concurrent Decap edit and creates no orphan tag: OK"
