#!/usr/bin/env bash
# Run in an isolated checkout. No cloud keys needed.
set -euo pipefail
cd "$(dirname "$0")/.."
export DATABASE_URL=sqlite:// REDIS_URL='' AZURE_OPENAI_API_KEY='' WHATSAPP_PROVIDER=simulator
export INTERNAL_API_URL=http://127.0.0.1:8000 NEXT_TELEMETRY_DISABLED=1
bash infra/test-release.sh
python -m venv .venv
source .venv/bin/activate
python -m pip install ./apps/api playwright
python -m playwright install --with-deps chromium
(cd apps/api && python -m unittest discover -s tests -v)
(cd apps/web && npm ci && npm run build && node check-live.cjs)
temp=$(mktemp -d)
root=$PWD
cd "$temp"
export DATABASE_URL="${BROWSER_TEST_DB:-sqlite://}"
export SHARED_PROTOTYPE=1 BROWSER_TEST_URL=http://127.0.0.1:3000
RATE_LIMIT_DISABLED=1 python -m uvicorn app.main:app --port 8000 &
api=$!
cd "$root/apps/web"
node node_modules/next/dist/bin/next start --port 3000 &
web=$!
trap 'kill "$web" "$api" 2>/dev/null || true; rm -rf "$temp"' EXIT
curl --retry-connrefused --retry 8 --retry-delay 2 -fsS http://127.0.0.1:3000/api/health
python "$root/infra/photo_intake_test.py"
python "$root/infra/browser_test.py"
python "$root/infra/shared_roles_test.py"
python "$root/infra/correction_test.py"
python "$root/infra/guided_test.py"
python "$root/infra/destinations_test.py"
python "$root/infra/rematch_test.py"
python "$root/infra/demo_test.py"
python "$root/infra/roles_test.py"
python "$root/infra/recipient_test.py"
python "$root/infra/narration_test.py"
python "$root/infra/championship_test.py"
python "$root/infra/game_test.py"
python "$root/infra/agent_test.py"
python "$root/infra/dietary_test.py"
