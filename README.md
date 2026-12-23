# CircaPlate AI

Dubai surplus coordination pilot. The default workspace is a private demonstration
with fictional recipients. It never contacts carriers or sends WhatsApp messages.
A configured Azure OpenAI service can process submitted extraction requests in
either mode. Use fictional inputs for demonstrations.

## Try it

1. Select **Try a sample banquet**. Submit the 38 kg rice and 4 kg dairy lots.
2. Choose release for the rice and exclude the incomplete dairy lot. Enter a
   supervisor reference. A real release requires independent review of the site's
   records. The application cannot certify food eligibility.
3. Report **No space** on the first offer. Check the outstanding quantity and
   retained commitments. Adjust the budget or add a recipient and replan.
4. Accept a weight, record a carrier confirmation, confirm pickup, then receipt.
   Reconcile discrepancies before downloading a report. Only receipts count.

## Run and test

Python 3.12 and Node 22. For a local installation run one terminal in apps/api
with a virtual environment, `pip install .` and `uvicorn app.main:app`.
In apps/web run `npm ci && npm run dev`. Open http://localhost:3000.
For an isolated CI runner, `bash infra/verify.sh` installs test dependencies and
browser libraries, runs unit tests, builds Next.js, then tests desktop and mobile.
Backend only: from apps/api run `python -m unittest discover -s tests -v`.

## Deployment and migration

From a clean checkout in Azure Cloud Shell or a signed-in Azure CLI with
Container Apps and ACR build rights, select the intended subscription and run
`bash infra/release.sh`. The script uses the existing rg-circaplate-prod,
discovers the registry, builds both images by commit, updates existing apps
without replacing their settings and checks health. Allow a maintenance window
for the API and web cutover. Retain previous revisions for rollback.

Version 2 replaces the prior simulation API and uses a separate operations_v2
ledger. Historical tables and archived blobs are untouched. Legacy URLs, QR
tokens, certificates and directly connected v1 webhook clients require migration.
Do not switch live partner traffic until the partner gateway, keys, recipient
directory, bookings and handoff devices are verified. See docs/architecture.md.
