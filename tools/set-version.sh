#!/usr/bin/env bash
#
# Gives the current commit a version number and tags it. Run by GitHub after every
# push, see .github/workflows/version.yml.
#
#   - If VERSION contains a number that was not used yet, that number is taken.
#     This is how a bigger step such as 2.1.0 or 3.0.0 is made: write it into VERSION.
#   - Otherwise the last digit is counted up: 2.0.4 becomes 2.0.5.

set -euo pipefail
cd "$(dirname "$0")/.."

version=$(tr -d '[:space:]' < VERSION)
if [[ ! $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "VERSION must contain a number such as 2.1.0, but contains \"$version\"" >&2
  exit 1
fi

if [[ $(git tag --points-at HEAD) =~ v[0-9] ]]; then
  echo "This commit already has a version"
  exit 0
fi

is_used() { git rev-parse --quiet --verify "refs/tags/v$1" > /dev/null; }

if is_used "$version"; then
  while is_used "$version"; do
    version="${version%.*}.$((${version##*.} + 1))"
  done
  echo "$version" > VERSION
  git commit --quiet --message "Version $version" VERSION
fi
git tag "v$version"
echo "Version $version"
