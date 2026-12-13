#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
[[ $(git branch --show-current) == develop ]] || { printf 'Switch to develop first.\n' >&2; exit 1; }
mkdir -p .cloudflare
stage=$(mktemp -d .cloudflare/preview.XXXXXXXX)
git archive HEAD | tar -x -C "$stage"
(cd "$stage" && node scripts/build.mjs --preview && node scripts/check.mjs)
assets="$stage/dist"
if [[ -n ${GITHUB_OUTPUT:-} ]]; then printf 'stage=%s\n' "$stage" >> "$GITHUB_OUTPUT"; fi
printf '/*\n  X-Robots-Tag: noindex, nofollow\n' > "$assets/_headers"
cf deploy "$assets" --mode preview --dry-run
plan=$(cf workers triggers deploy --prebuilt --mode preview --dry-run 2>&1)
printf '%s\n' "$plan"
[[ $plan == *'crixs-home-preview triggers:'* && $plan == *'preview.crixs.autos (custom domain)'* && $plan != *' crixs.autos (custom domain)'* ]] || exit 1
if [[ ${1:-} == --publish ]]; then
  cf deploy --prebuilt --mode preview
fi
