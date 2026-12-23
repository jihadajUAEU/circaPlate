# CircaPlate AI

**Autonomous Commercial Food-Surplus Rescue, 3-Tier Zero-Landfill Dispatch & Scope 3 Carbon Agent**

Built for the **Create AI Agents Championship** — turning perishable commercial food surplus into 100% zero-landfill community meals, discounted B2B recovery, and cryptographically signed Scope 3 ESG certificates in under 35 seconds with zero proprietary hardware.

- **Live Prototype (Azure Container Apps — UAE North):** https://ca-circaplate-web.wonderfulbush-b74cbed4.uaenorth.azurecontainerapps.io
- **Architecture Documentation:** [docs/architecture.md](docs/architecture.md)

---

## Key Capabilities

1. **Zero-Hardware Multilingual Intake (Web + Bi-Directional WhatsApp):**
   - Upload a kitchen/buffet photo (EXIF-stripped for UAE PDPL/GDPR) + 5-second voice note in 50+ languages (Arabic, Hindi, Urdu, Tagalog, English, Spanish), or send directly via the **WhatsApp Bot Webhook** (`POST /api/webhooks/whatsapp/inbound`).
   - Powered by **Azure OpenAI** (`gpt-4.1-mini` Vision + Pydantic Structured Outputs & `whisper`).
2. **Neuro-Symbolic HACCP Safety Gate:**
   - Semantic regulatory lookup (`pgvector` + `text-embedding-3-small`) over Dubai Municipality Food Code, FDA Food Code, and EU allergen rules, enforced by a **deterministic Python rule engine** (zero LLM override on safety cutoffs).
   - Hard-blocks unsafe/warm high-risk trays straight to **Tier 3 Compost**, and pauses `<95%` certainty or `>100 kg` batches for **Human-in-the-Loop (HITL)** supervisor sign-off.
3. **3-Tier Zero-Landfill Allocation (`PostGIS` + Redis Atomic Locks):**
   - **Tier 1 (Priority — \$0 Free):** Vetted charities & food banks matched by `PostGIS` geodesic distance, halal/dietary rules, and live fridge capacity.
   - **Tier 2 (Discounted B2B):** Overflow short-expiry lots routed to staff canteens (8–12% orchestration fee).
   - **Tier 3 (Certified Bio-Energy / Compost):** Unsafe/expired items diverted from landfill for **100% landfill diversion**.
4. **Autonomous ~3-Second Self-Healing Recovery:**
   - When a shelter reports full capacity (via WhatsApp `"FULL"` reply or webhook) or a driver cancels, LangGraph releases the Redis/PostgreSQL fridge lock, recalculates backup recipients, updates the chilled courier, and pushes localized WhatsApp alerts with zero human clicks.
5. **Dual-QR Chain of Custody & Signed Scope 3 ESG PDFs:**
   - Mobile `/handoff/[token]` Dual-QR verification mints a SHA-256 signed **Scope 3 ESG PDF Certificate** archived in **Azure Blob Storage** and publicly verifiable at `/esg/[certId]`.

---

## Repository Structure

```text
circaPlate/
├── apps/
│   ├── api/            # Python FastAPI + LangGraph 5-agent backend
│   └── web/            # Next.js 15 TypeScript Command Center, /esg/[certId], /handoff/[token]
├── docs/
│   └── architecture.md # End-to-end system & Azure hosting architecture
├── infra/
│   ├── deploy-azure.sh # Idempotent Azure provisioning (RG, ACR, PG PostGIS+pgvector, Blob, OpenAI, ACA+Redis)
│   └── push-apps.sh    # Cloud-build & deploy to Azure Container Apps (no local Docker required)
└── .env.example
```

---

## Quick Start

### Local Development
```bash
# 1. Copy environment template and fill in your Azure OpenAI / PostgreSQL credentials
cp .env.example .env

# 2. Run FastAPI backend (port 8000)
cd apps/api
uv venv .venv && uv pip install --python .venv/bin/python -e .
.venv/bin/uvicorn app.main:app --reload --port 8000

# 3. Run Next.js frontend (port 3000)
cd apps/web
npm install && npm run dev
```

### Deploy to Azure (Visual Studio Enterprise)
```bash
az login
./infra/deploy-azure.sh
./infra/push-apps.sh
```
