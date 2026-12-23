# CircaPlate AI — End-to-End Application & Azure Hosting Architecture

> [!IMPORTANT]
> **Design Goal:** Deliver 100% of the capabilities promised in the *Create AI Agents Championship* submission (Multilingual Voice/Photo Intake, Neuro-Symbolic HACCP Gate, 3-Tier Zero-Landfill Routing, 3-Second Self-Healing Recovery, Live Telemetry Bar, and Signed Scope 3 ESG PDF Certificates) using a **lean, low-maintenance Azure stack** that stays warm 24/7 through **29 January 2027** for **~\$35–\$42/month** (under 30% of your \$150/month Visual Studio Enterprise credit).

---

## 1. High-Level Azure Cloud & Application Topology

To avoid microservice sprawl while staying 100% faithful to your Tab 6 architecture, the entire platform runs inside **one Azure Resource Group (`rg-circaplate-prod`)** using **one PostgreSQL server** (handling relational data + `PostGIS` geospatial queries + `pgvector` RAG) and **one Azure Container Apps environment**.

```mermaid
flowchart TB
    subgraph Clients["Users & Jury Evaluators"]
        Kitchen["Kitchen Staff / Jury Demo UI (Next.js Mobile & Desktop)"]
        WhatsAppIn["Kitchen & Shelter WhatsApp (Photo, 5s Voice Note, Text, 'FULL' Reply)"]
        Supervisor["Human Supervisor (HITL Borderline Approval)"]
        QRScanner["Mobile QR Handoff / 1-Click Demo Verifier"]
    end

    subgraph AzureRG["Azure Resource Group: rg-circaplate-prod (UAE North)"]
        subgraph ACA["Azure Container Apps Environment (min-replicas = 1, Zero Cold Start)"]
            Web["ca-circaplate-web: Next.js 15 + TypeScript + Live SSE Telemetry Bar"]
            API["ca-circaplate-api: Python FastAPI + LangGraph Multi-Agent Engine"]
            Redis["ca-circaplate-redis: Internal Redis 7 (Atomic Fridge Locks & Pub/Sub)"]
        end

        PG[("Azure PostgreSQL Flexible Server (B1ms): Relational + PostGIS + pgvector")]
        Blob[("Azure Blob Storage: EXIF-Stripped Photos, Voice Notes & ESG PDFs")]
        ACR["Azure Container Registry (Cloud Builds via az acr build)"]
        AppInsights["Azure Application Insights (Uptime & OpenTelemetry Traces)"]
    end

    subgraph AzureAI["Azure OpenAI Service (Sweden Central / East US 2)"]
        GPT4o["gpt-4o & gpt-4o-mini (Vision Triage + Structured JSON Allocation)"]
        Whisper["whisper / gpt-4o-audio (50+ Language Voice Transcription)"]
        Embed["text-embedding-3-small (HACCP & Regulatory RAG Embeddings)"]
    end

    subgraph External["External APIs & Built-in Live Demo Twin"]
        WhatsApp["Twilio / Meta WhatsApp API (Bi-Directional Webhook + Live In-App Twin)"]
        Courier["Cold-Chain Courier Adapter (Dubai Route Engine + Chaos Simulator)"]
    end

    Kitchen -->|"HTTPS + SSE Live Stream"| Web
    WhatsAppIn <-->|"Inbound Photo/Voice & Outbound Alerts/QR"| WhatsApp
    WhatsApp -->|"POST /api/webhooks/whatsapp/inbound"| API
    Supervisor -->|"1-Tap Override"| Web
    QRScanner -->|"Dual-QR Token"| Web
    Web -->|"Internal REST + SSE"| API
    API <-->|"Atomic Capacity Locks"| Redis
    API <-->|"SQL + PostGIS + pgvector"| PG
    API <-->|"Upload / Signed URLs"| Blob
    API <-->|"Vision Photo Analysis + Structured JSON"| GPT4o
    API <-->|"Audio -> English/JSON"| Whisper
    API <-->|"Vector Lookup"| Embed
    API -->|"Localized Alerts & Pickup QR (AR/HI/UR/EN)"| WhatsApp
    API <-->|"Dispatch & Webhook Events"| Courier
    ACR -.->|"Deploys Images"| ACA
    API -.->|"Latency & Cost Traces"| AppInsights
```

### Why This Stack Fits Your Setup Perfectly
1. **No Local Docker Required to Deploy:** Your Mac currently has `node`, `python3`, and `uv` installed without Docker Desktop. With **Azure Container Registry Cloud Build (`az acr build`)**, Azure builds your Linux containers directly in the cloud from your local folder or GitHub push. Locally, you run Next.js and FastAPI natively at full speed.
2. **One Database Instead of Three:** **Azure Database for PostgreSQL Flexible Server (`Standard_B1ms`)** natively supports both `postgis` (cold-chain radius routing) and `vector` (`pgvector` municipal HACCP RAG). This saves \$75+/month compared to running separate Azure AI Search and Cosmos DB instances.
3. **Zero Cold Starts for Judges:** Setting `min-replicas: 1` on `ca-circaplate-web` and `ca-circaplate-api` ensures that when Championship judges open your prototype link anytime before **29 January 2027**, the app responds instantaneously and completes rescues well inside your `<35s` SLA.
4. **Region Split for Speed + Model Quota:** Hosting compute and PostgreSQL in **`uaenorth` (Dubai)** delivers sub-20ms UI latency in the UAE, while placing the **Azure OpenAI** resource in **`swedencentral`** (or **`eastus2`**) gives immediate access to `gpt-4o`, `gpt-4o-mini`, `whisper`, and `text-embedding-3-small` in a single endpoint with generous Visual Studio Enterprise quota.

---

## 2. End-to-End Multi-Agent Workflow (`LangGraph` + Neuro-Symbolic Gate)

The backend runs a stateful **LangGraph** workflow inside FastAPI. Every node emits real-time **Server-Sent Events (SSE)** (`step_started`, `step_completed`, `latency_ms`, `cost_usd`, `whatsapp_dispatched`, `reroute_triggered`) directly to the pinned **Live Telemetry Bar** in Next.js.

```mermaid
flowchart LR
    Input["1. Multi-Channel Intake: WhatsApp (Photo/Voice/Text) + Web App + POS JSON"] --> Agent1["Agent 1: Perception & Intake (GPT-4o Vision + Whisper)"]
    Agent1 -->|"Pydantic Manifest (Items, kg, Labels, Temp, Allergens)"| Agent2["Agent 2: Neuro-Symbolic HACCP Gate (pgvector RAG + Deterministic Python)"]

    Agent2 -->|"UNSAFE Tray (e.g. >5C Dairy / >4h)"| Tier3["Tier 3: Certified Compost / Bio-Energy (0% Landfill)"]
    Agent2 -->|"BORDERLINE (<95% conf or >100kg)"| HITL["Human-in-the-Loop Supervisor Approval"]
    HITL -->|"Approved"| Agent3
    HITL -->|"Rejected"| Tier3
    Agent2 -->|"SAFE Meals"| Agent3["Agent 3: 3-Tier Allocation (PostGIS Radius + Redis Fridge Locks)"]

    Agent3 -->|"Priority 1 ($0 Free)"| Tier1["Tier 1: Vetted Charities (Split Across Shelters A & B)"]
    Agent3 -->|"Overflow Short-Expiry"| Tier2["Tier 2: Discounted B2B Canteens (8-12% Fee)"]

    Tier1 & Tier2 & Tier3 --> Agent4["Agent 4: Self-Healing Dispatch (Courier API + Dual QR + Localized WhatsApp)"]
    Agent4 -->|"Exception Webhook: Shelter Full / Driver Cancel"| Heal["Autonomous Self-Healing (~3s Release Lock + Reassign + Update Courier)"]
    Heal --> Agent4

    Agent4 -->|"Dual-QR Handoff Verified"| Agent5["Agent 5: ESG & Impact Ledger (WRAP CO2e Math + Signed Scope 3 PDF)"]
```

### Key Architectural Safeguards (Matching Your Submission Claims)
* **Multimodal Vision Photo Reading (`gpt-4o` Vision):** Every uploaded kitchen photo (from Web App or WhatsApp) is stripped of EXIF metadata and passed directly to Azure OpenAI **`gpt-4o` Vision** with strict Pydantic structured outputs. The vision model identifies individual food trays/categories, estimates portion weight (kg), checks packaging integrity (sealed vs. open buffet tray), reads printed prep/expiry labels or thermometer displays (OCR), and flags likely top-14 allergens—combining visual evidence with any accompanying 5-second voice note (`whisper`).
* **Bi-Directional WhatsApp Intake & Self-Healing (`POST /api/webhooks/whatsapp/inbound`):**
  * **Zero-App Kitchen Intake:** Kitchen staff can simply send a photo, a 5-second voice note (`.ogg`/`.mp3` in Arabic, Hindi, Urdu, Tagalog, English, or Spanish), or a text message directly to the CircaPlate WhatsApp number. FastAPI downloads the media, uploads it to Azure Blob Storage, runs the full LangGraph pipeline, streams live progress to the Command Center UI, and replies on WhatsApp in the worker's language with the Pickup QR code and courier ETA.
  * **Inbound Shelter Replies:** Charities can reply `"FULL"` (or tap a quick-reply button) directly in WhatsApp to trigger the 3-second autonomous self-healing reroute.
  * **Judge-Proof In-App Twin:** The Next.js UI includes an interactive **WhatsApp Simulator** where judges can test both *sending* a kitchen photo/voice note via WhatsApp and *receiving* localized charity/driver alerts on screen without registering their personal phone.
* **Deterministic HACCP Code Gate (Never Pure LLM):** Agent 1 (LLM) extracts structured facts (`food_type`, `temp_celsius`, `hours_since_prep`, `allergens`, `confidence`), and Agent 2 fetches relevant Dubai Municipality Food Code clauses via `pgvector` for citation—but a **pure deterministic Python rule engine** makes the non-negotiable pass/block decision:
  * Chilled high-risk items (dairy, meat, seafood, cooked rice) held in the `5°C–60°C` danger zone beyond threshold or expired $\rightarrow$ **hard-blocked to Tier 3 Compost** (even if the LLM suggests otherwise).
  * Confidence `< 0.95` or batch weight `> 100 kg` $\rightarrow$ pauses graph state at `AWAITING_HITL`.
* **Per-Tray Batch Splitting:** A single 42 kg buffet upload containing multiple items is evaluated *per tray*—so 38 kg of safe hot/packaged trays proceed to Tier 1 shelters (split e.g. 22 kg Shelter A + 16 kg Shelter B by live halal/fridge capacity) while a 4 kg warm dairy tray is isolated and routed to Tier 3 Compost in the exact same run.
* **Self-Healing Chaos Trigger:** Exposes both real REST/WhatsApp webhook endpoints (`POST /api/webhooks/whatsapp/inbound`, `POST /api/webhooks/recipient-status`, `POST /api/webhooks/courier-status`) and 1-click Jury Demo triggers (**"Simulate Shelter A Fridge Full"** / **"Simulate Driver Cancel"**) that fire the real webhook against the running LangGraph state, completing autonomous reallocation in **2.5–4 seconds**.

---

## 3. Lean Data Model (Single PostgreSQL Server)

All persistent data lives in **one Azure PostgreSQL Flexible Server** with `CREATE EXTENSION postgis;` and `CREATE EXTENSION vector;`:

| Table | Purpose | Key Columns & Extensions |
| :--- | :--- | :--- |
| `donor_sites` | Commercial kitchens (hotels, supermarkets, caterers) | `id`, `name`, `city`, `location GEOGRAPHY(Point, 4326)`, `pos_webhook_secret` |
| `recipient_partners` | Tier 1 Charities, Tier 2 B2B Canteens, Tier 3 Composters | `id`, `tier (1\|2\|3)`, `name`, `preferred_lang`, `whatsapp_phone`, `dietary_tags[]`, `max_fridge_kg`, `available_fridge_kg`, `reliability_score`, `location GEOGRAPHY(Point, 4326)` |
| `rescue_batches` | Master state & live telemetry for each rescue run | `id`, `donor_site_id`, `source_channel (web\|whatsapp\|pos)`, `sender_whatsapp_phone`, `status`, `raw_transcript`, `detected_lang`, `photo_blob_url`, `total_kg`, `total_latency_ms`, `ai_cost_usd`, `langgraph_checkpoint JSONB` |
| `batch_items` | Individual food trays extracted per rescue | `id`, `batch_id`, `name`, `category`, `weight_kg`, `temp_c`, `hours_held`, `allergens[]`, `haccp_status (SAFE\|UNSAFE\|BORDERLINE)`, `haccp_rule_cited`, `assigned_tier` |
| `allocations_dispatches` | Split routes, courier bookings & Dual-QR tokens | `id`, `batch_id`, `recipient_id`, `allocated_kg`, `courier_provider`, `courier_status`, `pickup_qr_token`, `dropoff_qr_token`, `pickup_verified_at`, `dropoff_verified_at`, `superseded_by_id` (tracks self-healing history) |
| `esg_certificates` | Immutable Scope 3 audit records & PDF links | `id`, `batch_id`, `meals_saved`, `co2e_avoided_kg`, `value_recovered_usd`, `landfill_diverted_pct`, `sha256_signature`, `pdf_blob_url` |
| `haccp_rag_chunks` | Regulatory codes & WRAP emission factors | `id`, `jurisdiction` (`Dubai_Municipality`, `FDA`, `WRAP`), `rule_code`, `content`, `embedding VECTOR(1536)` |
| `agent_telemetry_events` | Atomic step logs powering the Telemetry Bar | `id`, `batch_id`, `agent_name`, `action`, `duration_ms`, `tokens_used`, `cost_usd`, `created_at` |

*Note on Redis + Postgres Consistency:* When Agent 3 reserves 22 kg at Shelter A, it acquires an atomic Redis lock (`SET lock:recipient:{id} NX EX 30` + cached capacity decrement) and commits the allocation in PostgreSQL. If Shelter A triggers "Fridge Full", Agent 4 marks Shelter A's capacity as `0` in Redis & Postgres, marks the old dispatch `SUPERSEDED`, locks Shelter C + Tier 2 Canteen, and issues new QR tokens idempotently.

---

## 4. Application Structure (Clean Monorepo)

Keeping everything in one repository under `/Users/meet/Documents/circaPlate` makes local development, shared schemas, and Azure deployment effortless:

```text
circaPlate/
├── apps/
│   ├── web/                      # Next.js 15 (App Router, TypeScript, Tailwind CSS)
│   │   ├── src/app/
│   │   │   ├── page.tsx          # Unified Jury Command Center & Live Demo Workspace
│   │   │   ├── intake/           # Mobile-friendly Kitchen Camera + 5s Voice Recorder
│   │   │   ├── handoff/[token]/  # Mobile Dual-QR Pickup/Dropoff Verification Screen
│   │   │   └── esg/[certId]/     # Public Audit Verification Page for Signed Scope 3 PDF
│   │   └── src/components/
│   │       ├── TelemetryBar.tsx  # Pinned Live Time | AI Cost ($0.08) | Meals | CO2e | Zero-Landfill
│   │       ├── AgentPipeline.tsx # Real-time visual state machine + HITL approval card
│   │       ├── DubaiLiveMap.tsx  # Interactive Cold-Chain Split Routing & Self-Healing Map
│   │       └── WhatsAppTwin.tsx  # Live Multilingual WhatsApp Alert Stream (AR/HI/UR/EN)
│   │
│   └── api/                      # Python 3.12+ FastAPI + LangGraph Backend
│       ├── app/
│       │   ├── main.py           # FastAPI routes + SSE streaming endpoint
│       │   ├── agents/           # LangGraph workflow: intake -> haccp -> allocate -> dispatch -> esg
│       │   ├── rules/            # Deterministic Python HACCP engine & WRAP CO2e calculator
│       │   ├── adapters/         # Azure OpenAI, Twilio WhatsApp, Courier Simulator, Blob Storage
│       │   ├── pdf/              # Audit-ready Scope 3 ESG PDF generator (ReportLab/WeasyPrint + QR)
│       │   └── seed/             # Dubai hotels, Emirates Food Bank / shelters, canteens, DM Food Code RAG
│       └── Dockerfile
├── infra/
│   ├── deploy-azure.sh           # Idempotent Azure CLI provisioning & cloud-build deployment script
│   └── main.bicep                # Optional declarative Bicep template for rg-circaplate-prod
└── .env.example
```

---

## 5. Azure Resource Bill of Materials & Monthly Cost (VS Enterprise)

Your **Visual Studio Enterprise** subscription includes **\$150/month** in Azure credits. Here is the exact monthly footprint with `min-replicas=1` (always warm through **29 January 2027**):

| Azure Resource | SKU / Tier | Region | Purpose | Est. Monthly Cost |
| :--- | :--- | :--- | :--- | :--- |
| **Resource Group** (`rg-circaplate-prod`) | N/A | `uaenorth` | Logical container for easy management & cleanup | **\$0.00** |
| **Azure Container Apps** (`web`, `api`, `redis`) | Consumption (`0.25–0.5 vCPU`, `min-replicas=1`) | `uaenorth` | Hosts Next.js, FastAPI/LangGraph, and internal Redis (includes 180k vCPU-s free grant) | **~\$10 – \$14** |
| **Azure Container Registry** | Basic | `uaenorth` | Remote container builds (`az acr build`) & image hosting | **~\$5.00** |
| **Azure Database for PostgreSQL** | Flexible Server Burstable `Standard_B1ms` (32 GB) | `uaenorth` | Operational DB + `PostGIS` spatial index + `pgvector` RAG | **~\$13 – \$16** |
| **Azure OpenAI Service** | Standard S0 (Pay-per-token: `gpt-4o`, `gpt-4o-mini`, `whisper`, `text-embedding-3-small`) | `swedencentral` | Multimodal vision, 50+ lang voice, structured agent calls (~\$0.06–\$0.08/rescue) | **~\$5 – \$8** |
| **Azure Blob Storage** | Standard LRS (Hot) | `uaenorth` | EXIF-stripped kitchen photos, voice clips, Scope 3 ESG PDFs | **< \$1.00** |
| **Application Insights + Log Analytics** | Pay-as-you-go (First 5 GB/mo free) | `uaenorth` | Live health checks, crash alerts & OpenTelemetry traces | **\$0.00** |
| **Total Estimated Burn** | | | **Leaves >\$105/mo buffer in VS Enterprise credit** | **~\$34 – \$44 / mo** |

---

## 6. Proposed Implementation & Deployment Phases

1. **Phase 1 — Azure CLI Setup & Cloud Provisioning (~15 mins):** Install `azure-cli` via Homebrew (`brew install azure-cli`), sign into your VS Enterprise subscription (`az login`), and run our automated script to provision `rg-circaplate-prod`, PostgreSQL (`postgis` + `vector`), Blob Storage, Azure OpenAI deployments, and Container Apps.
2. **Phase 2 — Backend Core & Neuro-Symbolic Multi-Agent Graph:** Build the FastAPI + LangGraph pipeline, deterministic HACCP Python engine, `pgvector` Dubai Municipality Food Code seed data, `PostGIS` Dubai shelter/canteen/compost dataset, self-healing webhook state machine, and signed Scope 3 ESG PDF generator.
3. **Phase 3 — Next.js Frontend & Jury Demo Command Center:** Build the mobile/desktop Kitchen Voice+Photo Intake, pinned real-time Speed/Cost/Impact Telemetry Bar, interactive Dubai routing map, live localized WhatsApp feed, 1-click *"Simulate Shelter A Full"* self-healing button, HITL supervisor approval modal, and QR handoff verifier.
4. **Phase 4 — Cloud Build, HTTPS Deployment & End-to-End Verification:** Build and deploy to Azure Container Apps via `az acr build` + `az containerapp update`, verify `<35s` full rescue and `~3s` self-healing recovery on the live `https://...azurecontainerapps.io` prototype URL.
