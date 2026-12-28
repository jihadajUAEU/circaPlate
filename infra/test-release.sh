#!/usr/bin/env bash
cd "$(dirname "$0")/.."
set -eu
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
export TEST_TAG=$(git rev-parse --short=12 HEAD)
export PATH="$dir:$PATH" LOG="$dir/az-log"
cat >"$dir/az" <<'AZ'
#!/bin/bash
echo "$@" >>"$LOG"
case "$*" in
  "account show"*) echo "mock";;
  "containerapp revision show"*ca-circaplate-api*) printf 'mock.azurecr.io/circaplate-api:%s\nHealthy\n100\n' "$TEST_TAG";;
  "containerapp revision show"*ca-circaplate-web*) printf 'mock.azurecr.io/circaplate-web:%s\nHealthy\n100\n' "$TEST_TAG";;
  "containerapp show"*image*) echo "mock.azurecr.io/old:tag";;
  "containerapp show"*) echo 'example.invalid';;
  "acr build"*) test -f "${!#}/Dockerfile" || exit 1;;
  "containerapp update"*) if [[ "$*" == *circaplate-web:* && "$FAIL" == yes ]];then exit 1;fi;;
  *) exit 2;;
esac
AZ
cat >"$dir/curl" <<'CURL'
#!/bin/bash
case "$*" in
  *api/health*) printf '{"version":2,"database":"PostgreSQL","release":"%s"}' "$TEST_TAG";;
  *) echo 'SaveEveryBite · Food Rescue Operations';;
esac
CURL
chmod +x "$dir"/{curl,az}
FAIL=no bash infra/release.sh
if FAIL=yes bash infra/release.sh;then exit 1;fi
test "$(grep -c 'update.*old:tag' "$LOG")" = 2
echo "Rollback verified"
