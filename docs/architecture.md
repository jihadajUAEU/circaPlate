# Operations pilot

The Next.js client accesses FastAPI through same-origin /api rewrites.

## Interactive rescue game

The website, Live Rescue and demo dashboard link to `/play`. The Next.js
page renders the chooser by default. The optional `mode` query can start
the autonomous mission, hotel drill, farm drill or Arabic script preview
(`autonomous`, `hotel`, `farm`, `ar`). The game is a separate client bundle.

```mermaid
flowchart TD
    Site[Cloudflare website] --> Web[Next.js on Azure Container Apps]
    Web --> Game["/play · browser simulation"]
    Game --> Flow["38 views · 73 choices"]
    Flow --> Check["Confirm evidence · keep uncertain items on hold"]
    Check --> Plan["Model shelter replies and review a new route"]
    Plan --> Outcome["Separate farm decision and simulated handoffs"]
    Web --> Live["/live · narrated practice"]
    Web --> Ops[Operations workspace]
    Live --> API[FastAPI and LangGraph]
    Ops --> API
    API --> Model[Optional Azure inference]
    API --> Rules[Checks, approvals and allocation]
    Rules --> Ledger[(PostgreSQL receipts)]
    Ledger --> Impact[Impact PDF]
```

The game uses local artwork, scripted agent handoffs and a per-tab choice
history. `scenes.json` holds control labels, messages and allowed transitions.
`mission.js` preserves accepted capacity, records the recovery choice and
reconciles simulated receipts. No game action contacts an AI model, modifies
a workspace or sends a message. The inspector shows an example trace.
The one-hour narrated tour and the 45-minute game have separate clocks.

The 50 kg game releases only 38 kg of rice for human food. If A accepts
10 kg, C takes 20 kg. If A declines, B takes 16 kg and C takes 14 kg.
The canteen keeps 8 kg in both cases. A declined farm transfer needs a
separate compost review. Only the 30 kg donated counts toward 75 meal
equivalents at 400 g each. The browser suite exercises every edge at
1440 and 390 px, including the hold, fallback and replay paths.

## Hybrid LangGraph workflow

The transient inference graph runs voice transcription before extraction when
audio is supplied. Its other entry points are safety advice, dispatch advice
and partner negotiation. These calls run outside the workspace lock. Intake
produces an editable draft. Manual entry and deterministic planning work
without Azure OpenAI. No model score authorizes release.

The rescue graph runs inside a ledger transaction. It routes the authorized
event to safety, supervision, recipient, dispatch or receipt handling. Existing
Python rules validate the command and request allocation when needed. The
allocation node runs the existing optimizer. Each open rescue pauses with
LangGraph interrupt() for its next external event. The API resumes with
Command(resume=True) only after the existing authentication and event checks.
Review requires a decision for each lot and a supervisor reference. Automatic
release requires the existing workspace setting, an explicit request, a valid
window, no safety issues and at most 100 kg. These software checks cannot
certify food safety. Site records and approval remain operator duties.

The latest interrupted checkpoint and pending interrupt are stored as JSON
under each batch's private _graph field in operations_v2. PostgreSQL or SQLite
commits it alongside the reservations, activity and request result. A new
request restores that checkpoint into a request-local LangGraph saver. The
graph channels carry routing state only. Closed cases drop the checkpoint.
Existing cases without a checkpoint enter on their next action. The graph
uses the pinned LangGraph version. Test restoring saved interrupts before
upgrading it. No separate schema or background worker is required.

A failure before commit rolls back the entire transition. Retry the same
request ID. A failure after commit returns the saved result on replay of an
/api/actions rescue command. Reopening the app reads the saved state. External
notifications remain outside the graph to avoid replaying provider calls.
Reconcile an uncertain delivery with the provider before retrying.

Agent activity shows the 40 latest steps for authorized staff, newest first.
Local timings measure node work, excluding graph and transaction overhead.
The UI updates on actions and regular workspace refreshes. Model cost is an
estimate using returned token usage and pilot rates for recognized deployments.
Intake shows its estimate separately, including voice if used. The production rates include cached tokens and embeddings. Estimates exclude
messaging, infrastructure and delivery fees. Missing usage or unknown
deployment pricing leaves the estimate blank.

## State and ownership

The operations_v2 ledger holds a JSON document per workspace. PostgreSQL locks
the workspace row for each command. Local development uses SQLite transactions.
Commands carry a request ID and version. Reads and writes check expiring offers.
The initial rollout is designed for small pilots with at most ten partners. For
larger deployments, normalize records, add retention, a scheduler, production
identity management and monitoring. There is no automatic import of old demo data.

Demo IDs are browser-local. Live mode requires OPERATIONS_KEYS in the API's
secret configuration. The value is a JSON object mapping distinct random access
keys to profiles. Each profile needs org, name and role. Use administrator-issued
keys only. Never commit these values. Configure the key in Settings on each
device, including devices scanning a receipt. Operator sessions use sessionStorage.

- admin manages the site. chef submits and corrects.
- supervisor approves, excludes, recalls, resolves discrepancies and reviews holds.
- operations maintains partners, records booking references and sends notifications.
- recipient and courier require a partner ID matching their assigned site.
- analyst reads reports. gateway is for authenticated server integrations only.

## Allocation and evidence

Integer grams and fils. Enumerate affordable recipient combinations, apply
per-lot compatibility and capacity via augmenting paths, then rank by charity,
authorized sale and processor weight, price and final arrival. Each recipient
uses an independent quoted trip. Quotes and opening status are operator-entered
for the current collection area and expire in one hour. The map is geographic
context only. Offers expire within ten minutes or earlier if travel requires it.
No provider booking is inferred. Enter a unique external carrier confirmation.
Cancellation after pickup requires review. Escalate incidents and recalls
directly to the partners under the site's incident procedure.

The inbox submits explicit offers through the configured Twilio or Meta adapter.
Submitted means accepted by the provider for processing. Unknown outcomes require
manual reconciliation before any retry. Inbound messages require a trusted
gateway that validates the provider and POSTs JSON to /api/webhooks/whatsapp/inbound
with a gateway bearer key, message_id, phone in E.164 format and body containing
ACCEPT, DECLINE or FULL followed by the case ID and leg ID. When Azure OpenAI is configured,
free text may be interpreted against the latest active offer for that phone.
Use explicit IDs when several offers share a phone. Low-confidence replies
require clarification.

Receipt PDFs report measured outcomes. Meal equivalents use 400 g of confirmed
donations. Impact reporting excludes recalls. No avoided carbon, assurance or
landfill guarantee is inferred. PUBLIC_APP_URL must point to the web host for QR.

## Intake checks and advisor behaviour

For photo-only analysis the weight field stays blank. An optional visual
range requires a single lot, a kitchen note with volume in litres or millilitres,
and plausible positive bounds. Photo-only allergen candidates are shown as
verification reminders, never entered as confirmed ingredients. A
kitchen operator enters the measured mass before submission. Spoken and
typed weights still populate the editable draft. Review unfamiliar ingredient
flags and add relevant allergens manually. Changing allergens resets the
verification checkbox. An empty list never certifies absence of allergens.

The advisor maps missing evidence to a hold for correction. Recorded expiry or
a temperature block takes priority. The existing safety_issues checks and
supervisor workflow remain authoritative. Advice cannot release a lot.

## Web capacity verification

The release script checks that the expected image is healthy and receiving
100% of traffic on each single-revision app. For a bounded check use the
desktop/mobile and correction suites concurrently with separate demo IDs.
Record the UTC start and end and allow for Azure Monitor ingestion. Run
`python3 infra/check_web_capacity.py --start YYYY-MM-DDTHH:MM:SSZ --end YYYY-MM-DDTHH:MM:SSZ`
with the authenticated Azure CLI. Check response classes, per-minute maximum
replicas and average CPU (nanocores) and memory (bytes). Include the idle
period after the cooldown to verify scale-in. Counts include all web traffic
during that period. Reaching the replica limit alone does not demonstrate
saturation. This check does not benchmark maximum sustainable throughput.
