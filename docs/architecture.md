# Operations pilot

The Next.js client accesses FastAPI through same-origin /api rewrites.
Azure OpenAI extracts a draft only. Manual and POS intake work without a model.
The review step requires an explicit decision per lot and a supervisor record.
Conservative hold checks are software safeguards. Site-specific safety policy,
temperature history, allergen verification and approval remain operator duties.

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
ACCEPT, DECLINE or FULL followed by the case ID and leg ID. Ambiguous replies
remain in the inbox. No sender is mapped to a latest case by default.

Receipt PDFs report measured outcomes. Meal equivalents use 400 g of confirmed
donations. Impact reporting excludes recalls. No avoided carbon, assurance or
landfill guarantee is inferred. PUBLIC_APP_URL must point to the web host for QR.
