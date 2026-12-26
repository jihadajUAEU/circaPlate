# Operations pilot

The Next.js client accesses FastAPI through same-origin /api rewrites.

## Interactive rescue game

The public website, demo dashboard and first-time app entry lead to `/play`. The main
experience and the `autonomous` alias introduce seven roles in five stages.
The browser presents sample kitchen images, chef verification and the
supervisor decision. Each new rescue starts in Step by step and waits at each
message. Optional Autoplay advances only the identification and matching
messages. Opening a dialog or
hiding the page suspends the timer. Both modes require explicit decisions.

```mermaid
flowchart TD
    Site[Cloudflare website] --> Web[Next.js on Azure Container Apps]
    Web --> Game["/play · five-stage simulation"]
    Game --> Gate[Sample recognition and supervisor review]
    Gate --> Input[Fictional partner reply, budget and driver]
    Input --> API["POST /api/game/plan · isolated LangGraph run"]
    API --> Check[Dairy exclusion and separate recovery checks]
    Check --> NLP[Local bilingual classifier and quantity validation]
    NLP -->|Unclear| Input
    NLP -->|Confirmed quantity| Plan[Capacity planner and transport quotes]
    Plan -->|No feasible quote| Input
    Plan -->|Proposal| Confirm[Player approval and simulated receipts]
    Web --> Replay["Guided replay · 38 views and 73 choices"]
    Legacy[Existing direct links] --> Live["/live · recorded narration"]
    Web --> Ops[Operations workspace]
    Live --> Service[Operations API]
    Ops --> Service
    Service --> Model[Optional Azure inference]
    Service --> Rules[Checks, approvals and allocation]
    Rules --> Ledger[(PostgreSQL receipts)]
    Ledger --> Impact[Impact PDF]
```

The seven roles describe a mix of sample handoffs, human decisions and executed
tools. The photo readings are examples. A small multinomial Naive Bayes model
trained on synthetic English and Arabic replies proposes an intent. Explicit
quantity and ambiguity checks constrain it to this exercise. Use one whole-kg
quantity between 1 and 22 or an unambiguous refusal. This classifier has no
field accuracy claim. The graph shares the operational capacity solver, uses
illustrative transport quotes, and writes no workspace data. The history lists
each attempt, decision, timing and run ID. Game partners, transfers and receipts
are simulated. No Azure inference, map or speech calls are made by the game.

The rice has a pre-existing 8 kg canteen order and 8 kg confirmed at charity C.
Only A’s unaccepted balance is available for matching. For 7 kg at A, B gets
15 kg and C keeps 8 kg. A refusal sends 16 kg to B and another 6 kg to C.
The number of receipts changes with the number of partners. Only the 30 kg
donation contributes to 75 meal equivalents at 400 g per meal.

The optional `guided`, `replay`, `hotel`, `farm` and `ar` modes use browser-only
replays. The standalone `/live` route remains available for existing direct links.
The game has a simulated 45-minute window.

## Safety evidence

The game kitchen record and decision history, rescue detail, queue preview and
guided dashboard request public topic codes and an optional regional scope from
`GET /api/safety/evidence`. No operator text or photo is sent. These panels
show stored English or Arabic summaries. They require no model, database, or
cloud search. The separate, optional operational HACCP advisor uses the same
snapshot to ground its existing Azure model request. It ranks exact issue
matches first, then local TF-IDF cosine similarity. This is sparse retrieval,
not a neural embedding model. The advisor filters returned citation IDs by
jurisdiction and retrieved code. The deterministic gate still takes precedence.

`apps/api/app/knowledge/sources.json` is a versioned reference library. CP
identifiers describe application policies. DM references point into Dubai
Municipality's English Food Code v1. Regional sources are scoped by workspace
city. Unknown cities receive general references only. The Abu Dhabi training
page, food bank announcement and federal definitions provide limited context.
None certifies a hotel procedure, donation, feed use or compost acceptance.
The waste article covers agricultural waste only. A supervisor needs to check
local requirements and site records before operational use.

For updates, check the edition and applicability with the site reviewer, edit
both summaries, update the version and checked date and run
`python apps/api/app/knowledge/build.py` from the repository root.
Run the same command with `--check` to verify reproducibility. Commit both
JSON files with the reviewed changes. The API suite checks the snapshot.
The historical database table is left untouched and is no longer queried.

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
