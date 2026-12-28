#!/usr/bin/env bash
# Update existing Azure Container Apps. No registry passwords or .env required.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
rg=${RG_NAME:-rg-circaplate-prod}
api=ca-circaplate-api
web=ca-circaplate-web
az account show --query '{subscription:name,id:id}' -o table
git diff --quiet HEAD -- apps || { echo 'Commit application changes first.'; exit 1; }
tag=$(git rev-parse --short=12 HEAD)
get(){ az containerapp show -g "$rg" -n "$1" --query "$2" -o tsv; }
image(){ get "$1" 'properties.template.containers[0].image'; }
fqdn(){ get "$1" 'properties.configuration.ingress.fqdn'; }
old_api=$(image "$api")
old_web=$(image "$web")
server=${old_api%%/*}
acr=${server%%.*}
[[ "$server" == *.azurecr.io && "$old_web" == "$server/"* ]] || exit 1
api_url=https://$(fqdn "$api")
web_url=https://$(fqdn "$web")
# Only build from tracked sources, never local configuration files.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git archive HEAD apps | tar -x -C "$tmp"
az acr build -r "$acr" -t "circaplate-api:$tag" --build-arg RELEASE_SHA="$tag" "$tmp/apps/api"
az acr build -r "$acr" -t "circaplate-web:$tag" --build-arg RELEASE_SHA="$tag" --build-arg INTERNAL_API_URL="$api_url" "$tmp/apps/web"
update(){ az containerapp update -g "$rg" -n "$1" --image "$2" --only-show-errors -o none; }
rollback(){
  trap - ERR
  echo 'Release failed. Restoring prior images.'
  update "$api" "$old_api" || echo "Check API revision"
  update "$web" "$old_web" || echo "Check web revision"
  exit 1
}
# The web proxy can reach a new API while the previous UI is still serving.
# Check the ready revision itself before starting browser verification.
check_revision(){
  local app=$1 expected=$2 rev
  for _ in {1..30}; do
    rev=$(get "$app" 'properties.latestReadyRevisionName') || rev=''
    if [[ -n "$rev" ]] && [[ "$(az containerapp revision show -g "$rg" -n "$app" --revision "$rev" \
        --query '[properties.template.containers[0].image,properties.healthState,properties.trafficWeight]' -o tsv | tr '\n' ' ')" == "$expected Healthy 100 " ]]; then
      echo "Ready: $rev"
      return 0
    fi
    sleep 5
  done
  return 1
}
check_api(){
  for _ in {1..30}; do
    if curl -fsS --max-time 10 "$1/api/health" | python3 -c 'import json,sys; h=json.load(sys.stdin); assert h["version"]==2 and h["release"]==sys.argv[1] and h["database"]=="PostgreSQL"' "$tag"; then return 0; fi
    sleep 5
  done
  return 1
}
check_web(){
  for _ in {1..30}; do
    if curl -fsS --max-time 10 "$web_url/" | grep -F 'SaveEveryBite · Food Rescue Operations' >/dev/null; then return 0; fi
    sleep 5
  done
  return 1
}
trap rollback ERR
update "$api" "$server/circaplate-api:$tag"
check_revision "$api" "$server/circaplate-api:$tag"
check_api "$api_url"
update "$web" "$server/circaplate-web:$tag"
check_revision "$web" "$server/circaplate-web:$tag"
check_api "$web_url"
check_web
trap - ERR
echo "Verified $tag on $web_url"
