# CircaPlate AI

Dubai surplus coordination pilot. The default workspace is a private demonstration
with fictional recipients. It never contacts carriers or sends WhatsApp messages.
A configured Azure OpenAI service can process intake, advice and partner
messages in either mode. Use fictional inputs for demonstrations.

## Play the rescue game

Open [the five-stage AI food rescue](https://ca-circaplate-web.wonderfulbush-b74cbed4.uaenorth.azurecontainerapps.io/play).
The game starts in **Step by step**. Use **Next message** twice, then
**Check safety**. After approving the rice, use **Next message** twice and
**View challenge**. Select **Autoplay** for automatic handoffs. **Pause** holds
the current message. Use **Next message** to advance once or **Resume** to
continue automatically. Both modes wait for human decisions.

Watch sample recognition and chef verification, then approve the 38 kg rice.
Type a fictional English or Arabic reply such as “We can take only 7 kg”.
Set a budget of AED 30 with the driver cancelled, then change it to AED 40.
Inspect the decisions before approving simulated delivery and confirming the last receipt.

Seven roles explain the workflow. The server runs a local text classifier and the
capacity planner on fictional inputs. The game never sends partner messages,
accesses the operational ledger or calls metered AI, speech or map providers.
The [38-view replay](https://ca-circaplate-web.wonderfulbush-b74cbed4.uaenorth.azurecontainerapps.io/play?mode=guided)
keeps all 73 scripted choices, including English and Arabic charity reply examples.
Run `python infra/agent_test.py` and `python infra/game_test.py` against a production
build at localhost port 3000, or set `BROWSER_TEST_URL` to its origin. Set
`GAME_EVIDENCE_DIR` to save the desktop and mobile captures.

## Rescue workflow

[Hybrid LangGraph orchestration](docs/architecture.md) coordinates safety checks,
supervisor review, recipient responses, reallocation and handoffs. Open **Agent
activity** on a rescue to see decisions, node timings and available AI estimates.
The existing ledger stores checkpoints. No additional database service is needed.

## Try it

1. Select **Try a sample**. Submit the 38 kg rice and 4 kg dairy lots.
2. Choose release for the rice and exclude the incomplete dairy lot. Enter a
   supervisor reference. A real release requires independent review of the site's
   records. The application cannot certify food eligibility.
3. Report **No space** on the first offer. Check the outstanding quantity and
   retained commitments. Adjust the budget or add a recipient and replan.
4. Accept a weight, record a carrier confirmation, confirm pickup, then receipt.
   Reconcile discrepancies before downloading a report. Only receipts count.
5. Document any remaining weight after the last active route is complete. On
   Reports, compare the receipt with the breakdown of unconfirmed weight.
   Historical notes without a reason code stay unclassified.
6. For a correction, enter a supervisor note and choose Request correction.
   Review the note as the chef, edit or remove the affected lot, then select
   Review changes to check the revised offer before resubmitting.

## Run and test

Python 3.12 and Node 22. For a local installation run one terminal in apps/api
with a virtual environment, `pip install .` and `uvicorn app.main:app`.
In apps/web run `npm ci && npm run dev`. Open http://localhost:3000.
For an isolated CI runner, `bash infra/verify.sh` installs test dependencies and
browser libraries, runs unit tests, builds Next.js, then tests desktop and mobile.
The browser suites create isolated demo records. To run them against a deployment,
set BROWSER_TEST_URL to its web origin and run both infra/browser_test.py and
infra/correction_test.py using Playwright Python with Chromium. Optionally set
BROWSER_EVIDENCE_DIR to an existing folder for screenshots and receipts. Setting
TEST_AI_ADVISOR=1 calls the configured AI service with the sample lot data.
Backend only: from apps/api run `python -m unittest discover -s tests -v`.

## Azure Maps

Set `AZURE_MAPS_KEY` on the API only. With PostgreSQL, the API reserves each
outbound request in `maps_usage` before sending it. Daily UTC ceilings across
all workspaces and replicas are 1,500 road tiles, 35 attribution lookups and
20 single driving routes. Failed attempts count too. Missing configuration,
SQLite, database failures and exhausted budgets cause the map to use
[OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) instead.
The public fallback is for light interactive use only.

Driving estimates are off by default. Before setting `AZURE_MAPS_ROUTING=enabled`,
check Azure Monitor Usage by API name for other consumers and confirm headroom
against [Azure Maps pricing](https://azure.microsoft.com/en-us/pricing/details/azure-maps/).
Estimates are requested from Recipients and do not change dispatch decisions.
The limits cover this API only. Keep separate deployments and other clients
from spending the same allowance. Preserve the counters across restores.

## Deployment and migration

From a clean checkout in Azure Cloud Shell or a signed-in Azure CLI with
Container Apps and ACR build rights, select the intended subscription and run
`bash infra/release.sh`. The script uses the existing rg-circaplate-prod,
discovers the registry, builds both images by commit, updates existing apps
without replacing their settings and checks API version, commit and PostgreSQL
connectivity. Settings shows the web and API commit tags. Local untagged builds
display "local". Allow a maintenance window
for the API and web cutover. Retain previous revisions for rollback.

Version 2 replaces the prior simulation API and uses a separate operations_v2
ledger. Historical tables and archived blobs are untouched. Legacy URLs, QR
tokens, certificates and directly connected v1 webhook clients require migration.
Do not switch live partner traffic until the partner gateway, keys, recipient
directory, bookings and handoff devices are verified. See docs/architecture.md.
