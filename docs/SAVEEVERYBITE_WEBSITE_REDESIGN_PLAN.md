# SaveEveryBite: Website Analysis & Redesign Plan

**Site analysed:** https://saveeverybite.com (plus `/demo` and https://app.saveeverybite.com)
**Date:** 2027-01-01
**Founder / Architect:** Jihad Aravassery
**Goal:** Turn the current single-page demo showcase into a credible, multi-page company website that gets hotels, caterers and receiving partners to sign up for pilots, in any market.

---

## 1. Executive Summary

Today saveeverybite.com is a **landing page for a demo, not a company website**. It has a strong visual identity (deep green and amber palette, Instrument Serif and DM Sans, bilingual EN/AR) and a clear promise ("Every surplus meal deserves a destination"). But almost all of its copy retells **one simulated scenario** (*Dubai Creekside Hotel, 50 kg, 45 minutes*), and it uses internal product language ("seven agents", "reviewed farm feed", "processor compost", "staff-canteen resale"). It sends visitors to **six different demo destinations** and gives no information on pricing, safety and compliance, the team, or legal terms.

The redesign keeps the brand and the interactive demo, and rebuilds the site around **buyers and outcomes**:

1. **Multi-page structure.** Separate pages for Product, Solutions by audience, Safety, Impact, Pricing, About and Contact, each in English and Arabic with its own URL.
2. **Outcome-led messaging.** Lead with the business results: less waste, lower disposal cost, ESG reporting that survives an audit, and the food-safety approach. The 50 kg story becomes one proof point, not the whole site.
3. **One primary conversion path:** *Book a pilot*, with *Try the interactive demo* as the only secondary path.
4. **Trust layer:** a Safety & Compliance page, a methodology page, a Privacy Policy and Terms, the founder and team, and an FAQ.
5. **Technical fixes:** pre-rendered HTML for every section (today the content below the hero is added by JavaScript), proper `/ar/` URLs with `hreflang`, a full sitemap, a lighter `/demo` page, and a Turnstile-protected form.

---

## 2. Current-State Analysis

### 2.1 What exists

| Item | Finding |
|---|---|
| Pages | `/` (single scrolling page), `/demo` (standalone animated demo, **3.4 MB HTML**). `/about`, `/privacy` and `/terms` return **404**. |
| Sitemap | Lists **only 1 URL** (`/`). |
| Home sections | Hero → Watch the rescue → How it works (5 steps) → Meet the seven agents → Four routes → See the rescue (log + receipts) → Inside the prototype (KPIs + impact calculator) → For partners → About → Pilot CTA → Footer. Plus a contact modal and a film modal. |
| Stack | Vite SPA-style build served from Cloudflare (Worker + cache HIT). The initial HTML contains **only the hero**. Every other section is injected by a 43 KB JS bundle. Lucide icons, self-hosted fonts. |
| Brand tokens | `--deep #0C3B2E`, `--amber #E9A426`, `--sage #A8C3A0`, `--sand #F3EAD8`, `--charcoal #1A2E28`, `--paper #FAF6EC`. Fonts: Instrument Serif (display), DM Sans (body), IBM Plex Sans Arabic. |
| i18n | Arabic via the `?ar` query string. Both languages sit in the DOM on every page and are toggled with CSS. There is no `/ar/` URL and no `hreflang`. |
| Security headers | Good: HSTS, `nosniff`, `X-Frame-Options`, Referrer-Policy, Permissions-Policy. There is no Content-Security-Policy. |
| Product app | `app.saveeverybite.com` (Next.js) is titled "Food Rescue Operations". It is linked as "prototype dashboard". |

### 2.2 Strengths to keep

- **A distinctive, warm brand.** The palette, logo mark and serif-plus-sans type pairing look premium and fit the subject.
- **An honest "simulated" disclosure** on every claim. That builds trust, as long as the rest of the site doesn't sound like a hackathon entry.
- **Strong concepts:** a food hierarchy ("People first, compost last"), per-item safety holds, a human in the loop, and meal equivalents counted only for donated food. These are real differentiators.
- **Bilingual from day one**, with RTL support.
- **Useful interactive elements:** the impact calculator, the demo film and the playable rescue.
- **A clear partner form**, with a data-retention note (90 days) and a feed-eligibility intake.

### 2.3 Problems found

#### A. Positioning & messaging
| # | Issue | Evidence |
|---|---|---|
| A1 | **The site is one demo story, repeated.** "Dubai Creekside Hotel / 50 kg / 45 minutes" appears in the meta description, OG tags, hero, How it works, See the rescue, the KPIs and the CTAs. | Visitors learn about one fictional evening, not about the company or what it does for *their* business. |
| A2 | **Internal jargon in the headlines.** | "Seven agents", "Lead Agent / Recovery Agent", "reviewed farm feed", "processor compost", "staff-canteen resale", "meal equivalents at 400 g". |
| A3 | **No buyer value proposition.** | Nothing about cost savings, compliance risk, ESG/Scope 3 reporting, staff time or brand reputation. These are what F&B directors and sustainability leads buy. |
| A4 | **Inconsistent story across properties.** | Home says Dubai and donation → resale → farm → compost. `/demo` says **Al Ain**, "Charity → caterer → compost", a different tagline ("Every kilo counted. Every meal measured."), and **pricing (AED 299/549/799)** that appears nowhere on the main site. |
| A5 | **UAE-only framing** ("Born in the UAE", `areaServed: AE`, AED only). | This limits global credibility. The product idea works in every hospitality market. |
| A6 | **Film length contradicts itself.** | "Watch the 80-second film" vs "2-minute demo video" vs "Two minutes to watch". |

#### B. UX & conversion
| # | Issue |
|---|---|
| B1 | **Too many competing CTAs.** *Try the rescue*, *Play the 50 kg rescue*, *Watch the 80-second film*, *Try the demo*, *See the prototype dashboard*, *Guided scenarios*, *Ask about a pilot* and *Become a pilot partner* all appear. There is no clear primary action. |
| B2 | **Most CTAs leave the site** (to `app.` or `/demo`) before the visitor understands the offer. |
| B3 | **The prototype dashboard is exposed publicly** as a marketing link, which invites judgement of unfinished product UI (see the existing `USABILITY_AUDIT.md`). |
| B4 | **Audience paths are weak.** Hotels, charities, caterers and campuses share one paragraph-card section. There is nothing for charities/food banks, farms, or ESG/procurement buyers. |
| B5 | **No pricing, no FAQ, no "how a pilot works"** (duration, setup, cost, what's required from the hotel). |
| B6 | **No proof.** There are no logos, testimonials, pilot results, advisors, certifications or press. The honest "no results claimed" notes leave an empty trust column. |

#### C. Trust, legal & compliance
| # | Issue |
|---|---|
| C1 | **No Privacy Policy or Terms**, although the form collects personal data. This is required under UAE PDPL and GDPR, and is expected by enterprise buyers. |
| C2 | **No Food-Safety & Liability page.** This is the number one objection for hotels ("What if someone gets sick?"). Relevant topics: Good Samaritan / donor-protection laws, HACCP alignment, the temperature and time rules, and who holds liability. |
| C3 | **No team, founder or company details** (entity, address, registration). Only `hello@` is given. |
| C4 | **Impact methodology is buried** (400 g per meal, donated-only rule). It deserves a standalone, citable methodology page. |
| C5 | The footer still says **© 2026**. |

#### D. SEO & discoverability
| # | Issue |
|---|---|
| D1 | **Content below the hero is not in the initial HTML**, because JS renders it. Crawlers and social scrapers see only the hero. |
| D2 | **One indexable URL.** There are no pages to rank for "hotel food waste software", "surplus food donation platform", "food rescue app", "Scope 3 food waste reporting" and similar searches. |
| D3 | **The bilingual setup is bad for SEO:** both languages sit on one URL, `?ar` is a duplicate, and there is no `hreflang`. |
| D4 | The meta description is a story excerpt ("Dubai Creekside Hotel, 50 kg left…"), not a search-intent summary. |
| D5 | There is no blog or resources section, so there is nothing to build topical authority or backlinks from. |

#### E. Technical, performance & accessibility
| # | Issue |
|---|---|
| E1 | The `/demo` page is a **3.4 MB single HTML file**. It should be split into cached assets and lazy-loaded. |
| E2 | The hero video (≈800 KB) autoplays on every visit, including mobile. It should respect `prefers-reduced-motion` and `Save-Data`. |
| E3 | Duplicate-language DOM doubles the page weight and can confuse screen readers if the CSS hiding fails. |
| E4 | Lucide icons are hydrated by JS (`<i data-lucide>`), so icons pop in late. Inline SVG at build time instead. |
| E5 | There is no Content-Security-Policy, and the form has no visible bot protection beyond a 30-second rate limit. |

---

## 3. Redesign Goals & Success Metrics

| Goal | KPI (first 90 days after launch) |
|---|---|
| Generate qualified pilot leads | ≥ 3% of homepage visitors reach `/pilot`; ≥ 20 qualified pilot enquiries per quarter |
| Build trust with enterprise buyers | ≥ 40% of enquirers have viewed Safety or Pricing; sales calls report fewer "liability" objections |
| Be discoverable worldwide | 25+ indexed pages; ranking for 10 non-brand keywords; EN and AR both indexed |
| Activate receiving partners | A separate charity sign-up funnel with ≥ 15 partner sign-ups per quarter |
| Fast & accessible | Lighthouse ≥ 95 on all four categories; LCP < 2.0 s on 4G; WCAG 2.2 AA |

---

## 4. Audiences & Jobs-to-be-Done

| Audience | What they need to see | Primary CTA |
|---|---|---|
| **Hotel / resort F&B & Executive Chefs** | A fast workflow at closing time, safety handled, no extra headcount | Book a pilot |
| **Sustainability / ESG leads, hotel groups** | Audit-ready kg and CO₂e data, Scope 3 and SDG 12.3 alignment, exportable reports | Download sample ESG report |
| **Caterers, airline/event kitchens, campuses, hospitals** | Volume handling, multi-site support, integrations | Book a pilot |
| **Charities, food banks, community kitchens** | Free, reliable offers they can accept or decline, in their own language | Join as a receiving partner (free) |
| **Farms, processors, composters** | A feed/compost supply channel that passes review | Register a recovery site |
| **Investors, press, governments, NGOs** | Mission, founder, traction, methodology | Contact / press kit |

---

## 5. New Positioning & Messaging

**Category:** AI food-rescue operations platform for commercial kitchens.

**Primary headline (proposal):**
> **Surplus food, rescued properly.**
> SaveEveryBite turns end-of-service surplus into donated meals, resale and certified recovery, with the safety checked item by item and every kilogram on record.

**Supporting pillars (these replace "seven agents" on the homepage):**
1. **Safe by design.** Each item is checked against time and temperature rules. Anything uncertain stays on hold. A human approves every safety call.
2. **Placed in minutes.** The AI matches surplus to nearby charities, staff canteens, farms and processors, and re-plans when someone says no.
3. **Proven, kilo by kilo.** QR-confirmed handoffs give you an audit trail for ESG, Scope 3 and regulators.
4. **People first, compost last.** The food-recovery hierarchy is built in, and meals are counted only when food is actually donated.

**Tone rules:**
- Lead with the outcome, then explain how. The AI agents go on the Product page, not in the hero.
- Use plain words: "farm feed" → "animal feed (reviewed)"; "processor compost" → "composting"; "staff-canteen resale" → "staff meals / resale".
- Keep the honest "simulated / pilot stage" labels, but put them in a consistent "Pilot stage" badge, not in every sentence.
- Global framing: headquartered in the UAE, built for kitchens everywhere. Show multi-currency support and local-law notes per region.

---

## 6. Information Architecture (New Sitemap)

```mermaid
flowchart TD
  H["Home /"] --> P["Product /product"]
  P --> P1["How it works /product/how-it-works"]
  P --> P2["AI agents /product/ai-agents"]
  P --> P3["ESG reporting /product/reporting"]
  P --> P4["Integrations /product/integrations"]
  H --> S["Solutions /solutions"]
  S --> S1["Hotels & resorts"]
  S --> S2["Caterers & event kitchens"]
  S --> S3["Campuses & hospitals"]
  S --> S4["Hotel groups / enterprise"]
  H --> N["Partners /partners"]
  N --> N1["Charities & food banks"]
  N --> N2["Farms & composters"]
  H --> SF["Safety & compliance /safety"]
  H --> I["Impact /impact"]
  I --> I1["Methodology /impact/methodology"]
  I --> I2["Calculator /impact/calculator"]
  H --> PR["Pricing /pricing"]
  H --> D["Interactive demo /demo"]
  H --> A["About /about"]
  A --> A1["Team & founder"]
  A --> A2["Careers / Press"]
  H --> R["Resources /resources"]
  R --> R1["Blog / guides"]
  R --> R2["FAQ"]
  H --> C["Book a pilot /pilot"]
  H --> L["Legal: privacy, terms, cookies"]
```

**Primary navigation (desktop):** Product ▾ · Solutions ▾ · Partners ▾ · Safety · Impact · Pricing · About | `EN/عربي` | **Book a pilot** (button)
**Secondary link in the header:** *Try the demo*.
**Remove from public navigation:** "Prototype dashboard" and "Guided scenarios". Move them inside the demo page or behind a *Sign in* link for pilot users.

Every page also exists under `/ar/...` with mirrored RTL layout and `hreflang` pairs.

---

## 7. Page-by-Page Blueprint

### 7.1 Home `/`
| # | Section | Content |
|---|---|---|
| 1 | **Hero** | Headline and subline (§5). CTAs: **Book a pilot** (primary) and **Try the 2-min demo** (secondary). Short muted loop of the product UI, not a story film. A "Pilot stage · Built in the UAE for kitchens worldwide" badge. |
| 2 | **Problem strip** | Three stats with sources: ~1.05 bn tonnes of food wasted per year (UNEP Food Waste Index 2024); hospitality as a major share; disposal costs rising. Sources cited. |
| 3 | **How it works (4 steps)** | Snap → Safety check → Match & route → Confirm & report. An icon and one line per step. Link to the full page. |
| 4 | **Four destinations** | A visual hierarchy: Donate → Staff meals/resale → Animal feed → Compost, with "People first, compost last". |
| 5 | **Safety block** | "What if someone gets sick?" answered in three bullets, linking to `/safety`. |
| 6 | **Dashboard / report preview** | A polished screenshot of the ESG report (kg, CO₂e, meals, receipts). CTA: *See a sample report*. |
| 7 | **Who it's for** | Four audience cards (Hotels, Caterers, Campuses/Hospitals, Charities) linking to solution pages. |
| 8 | **Demo teaser** | The 50 kg rescue as **one** interactive proof point, embedded in a click-to-play card. |
| 9 | **Impact calculator (compact)** | Inputs: sites, kg per day, currency. Output: kg diverted, meals, CO₂e, disposal savings. Link to the full calculator. |
| 10 | **Proof** | Pilot partner logos, quotes and advisor headshots. Until these exist, show a "Founding pilot partners, 2027: 3 spots left" panel. |
| 11 | **FAQ (5 questions)** | Cost, liability, setup time, integrations, regions. |
| 12 | **Final CTA** | "Make every bite count" → Book a pilot. Charities get their own link: "Join free". |
| 13 | **Footer** | Sitemap columns, company entity and address, social links, language switch, legal links, © 2027. |

### 7.1a Alternative: Video-Only Home (layout options)

> [!NOTE]
> Requested direction: the home page shows **only the introduction video**, with no long scroll. All other content moves to the inner pages (§6), which stay reachable from the header. Each option below keeps a minimal header (logo · nav · `EN/عربي` · **Book a pilot**) and a one-line footer (© 2027 · Privacy · Terms).

**Video spec (applies to every option):** 60–90 s intro film, captions in EN and AR (burned-in or WebVTT), a poster frame so the page paints instantly, muted by default with a clear **Sound on** control, and an end-screen with the two CTAs. It autoplays only when `prefers-reduced-motion` is off and Save-Data is off; otherwise it shows the poster and a play button.

#### Option A: Full-Bleed Cinematic
```
┌──────────────────────────────────────────────────────────┐
│ ◐ SaveEveryBite   Product Solutions Safety Pricing  [Book a pilot] │
│                                                          │
│                                                          │
│              ▶  FULL-SCREEN VIDEO (100vw × 100vh)        │
│                                                          │
│   Surplus food, rescued properly.                        │
│   [Book a pilot]  [▶ Watch with sound]                   │
│                                              🔇  ⏸  CC   │
└──────────────────────────────────────────────────────────┘
```
- The video fills the viewport and plays as a muted loop. The headline and CTAs sit bottom-left over a dark gradient for contrast. Clicking *Watch with sound* restarts the film from 0:00 with sound and captions.
- **Pros:** the most immersive; feels premium (Apple/Tesla style). **Cons:** text over video needs a careful contrast overlay, and the film must look good cropped to any aspect ratio.

#### Option B: Centered Theatre (Framed Player)
```
┌──────────────────────────────────────────────────────────┐
│ ◐ SaveEveryBite        nav …                [Book a pilot] │
│                                                          │
│            Surplus food, rescued properly.               │
│     From kitchen surplus to donated meals, safely.       │
│                                                          │
│        ┌──────────────────────────────────────┐          │
│        │                                      │          │
│        │        ▶  16:9 VIDEO PLAYER          │          │
│        │          (poster + play)             │          │
│        └──────────────────────────────────────┘          │
│          [Book a pilot]     [Try the demo →]             │
│ © 2027 · Privacy · Terms                                 │
└──────────────────────────────────────────────────────────┘
```
- A headline above, a framed 16:9 player in the centre (max ~960 px, rounded corners, on the sand background), and CTAs below. Clicking plays with sound.
- **Pros:** the clearest and most accessible; fits on one screen on laptops; easy to build. **Cons:** less dramatic than A.

#### Option C: Split Screen (Message + Video)
```
┌──────────────────────────────────────────────────────────┐
│ ◐ SaveEveryBite        nav …                [Book a pilot] │
│                                                          │
│  Surplus food,            ┌───────────────────────────┐  │
│  rescued properly.        │                           │  │
│                           │     ▶ VIDEO (16:9 / 4:5)  │  │
│  Safe, fast, and          │                           │  │
│  every kilo on record.    │                           │  │
│                           └───────────────────────────┘  │
│  [Book a pilot]                                          │
│  [▶ Watch the 90-s film]                                 │
└──────────────────────────────────────────────────────────┘
```
- The message sits on the left at about 40% width and the video on the right at about 60%. In Arabic the layout mirrors automatically. On mobile it stacks: headline, then video, then CTAs.
- **Pros:** the value proposition is readable before the video plays, which is good for SEO and for visitors who never press play. **Cons:** the video is smaller, and the layout is more conventional.

#### Option D: Poster-First, Click to Play in a Lightbox
```
┌──────────────────────────────────────────────────────────┐
│ ◐ SaveEveryBite        nav …                [Book a pilot] │
│                                                          │
│     [ still image of a chef handing food to a charity ]  │
│                                                          │
│                        ( ▶ )                             │
│               Watch how it works · 90 s                  │
│                                                          │
│     Surplus food, rescued properly.   [Book a pilot]     │
└──────────────────────────────────────────────────────────┘
        click ▶ → dimmed <dialog> lightbox plays the film with sound
```
- A high-quality still with a big play button. The film opens in a modal `<dialog>` with sound and captions. Nothing heavy loads until the visitor clicks.
- **Pros:** the fastest page (LCP is a single image, with no video bytes loaded on arrival); works well on mobile data. **Cons:** there's no motion until the visitor clicks, and some never will.

#### Option E: Chaptered Video (Video + Step Rail)
```
┌──────────────────────────────────────────────────────────┐
│ ◐ SaveEveryBite        nav …                [Book a pilot] │
│  ┌────────────────────────────────────────────────────┐  │
│  │                                                    │  │
│  │               ▶ VIDEO (wide)                       │  │
│  │                                                    │  │
│  └────────────────────────────────────────────────────┘  │
│  ● Snap   ○ Safety check   ○ Match   ○ Confirm & report  │
│  ▔▔▔▔▔▔▔▔▔                                                │
│  [Book a pilot]  [Try the demo →]                        │
└──────────────────────────────────────────────────────────┘
```
- The film is cut into four chapters. A clickable chapter rail under the player jumps to each step, and the active chapter is highlighted as it plays. This is still only the video, but it doubles as "How it works".
- **Pros:** explains the product without extra sections; visitors can skip to what they care about, such as Safety. **Cons:** the film must be edited in clear chapters, and the rail needs a little JavaScript.

#### Comparison

| | A: Cinematic | B: Theatre | C: Split | D: Poster + Lightbox | E: Chaptered |
|---|---|---|---|---|---|
| Visual impact | ★★★★★ | ★★★ | ★★★ | ★★★ | ★★★★ |
| Clarity of message | ★★★ | ★★★★ | ★★★★★ | ★★★★ | ★★★★★ |
| Page speed | ★★ | ★★★★ | ★★★★ | ★★★★★ | ★★★ |
| Mobile experience | ★★★ | ★★★★ | ★★★★ | ★★★★★ | ★★★ |
| Build effort | Medium | Low | Low | Low | Medium |

**Recommendation:** **Option A on desktop, falling back to D on mobile and Save-Data.** Desktop visitors get a muted full-bleed loop (a 10–15 s excerpt, ≤ 1.5 MB) with a *Watch with sound* button that opens the full film with captions. Mobile and reduced-motion visitors get the poster with a play button. If you'd rather keep it simpler, **Option B** is the safest choice.

**SEO note for a video-only home:** keep a visually minimal but real `<h1>` and a one-line description in the HTML, add `VideoObject` structured data (name, description, thumbnail, duration, transcript), and host the transcript at `/film`. That way the page still ranks and stays accessible.

### 7.2 Product `/product` and sub-pages
- **How it works:** the full five-step flow (Identify, Check safety, Match, Adapt, Confirm) with real UI screenshots per step. This is where the 50 kg walkthrough lives.
- **AI agents:** the seven agents as a diagram (Lead, Recognition, Safety, Matching, Negotiation, Delivery, Recovery). The message here is that each agent owns one decision and humans approve.
- **ESG reporting:** report samples, export formats (CSV/PDF/API), alignment with GHG Protocol Scope 3, SDG 12.3, WRAP/Champions 12.3 and local regulations.
- **Integrations:** POS / inventory (e.g. Oracle MICROS/Simphony, Lightspeed), WhatsApp/SMS for partners, courier APIs, SSO. Mark "planned" honestly.

### 7.3 Solutions `/solutions/*`
One template per audience. Sections: pain points → how SaveEveryBite fits their shift → features that matter → a mini case or scenario → a pricing hint → CTA. Audiences: **Hotels & resorts**, **Caterers & event kitchens** (airline, banqueting), **Campuses & hospitals**, **Hotel groups / enterprise** (multi-site, SSO, group ESG roll-up).

### 7.4 Partners `/partners/*`
- **Charities & food banks:** "Free, always." Covers how offers arrive (app, WhatsApp, in English/Arabic and other languages), accept or decline in one tap, pickup or delivery options, and verification requirements. CTA: **Register as a receiving partner**.
- **Farms & composters:** the eligibility review process (this is the existing animal-feed form, moved here), accepted categories, and capacity.

### 7.5 Safety & Compliance `/safety`  *(new, critical)*
- A per-item decision model with time and temperature thresholds, allergen handling, and "hold when unsure".
- Human-in-the-loop approvals and the audit trail.
- The legal landscape: donor-protection / Good Samaritan principles by region (UAE, GCC, EU, UK, US), each with a "consult local counsel" disclaimer.
- Alignment with HACCP and ISO 22000, and with local food-safety codes (e.g. Dubai Municipality food code).
- Data security: hosting region, encryption, and roles/permissions.

### 7.6 Impact `/impact`
- Aggregate counters, clearly labelled **simulated** until pilot data exists.
- **Methodology** page: 400 g per meal equivalent, meals counted only for donated food, CO₂e factors with sources, and how QR receipts verify weight.
- **Full calculator**, with currency selection (AED, USD, EUR, GBP, SAR, INR) and a shareable result URL.

### 7.7 Pricing `/pricing`
Bring the `/demo` tiers onto the main site and make them consistent:

| Plan | Price (indicative) | For |
|---|---|---|
| Starter | AED 299 / ≈ USD 79 per site/month | Single kitchen |
| Growth | AED 549 / ≈ USD 149 per site/month | High-volume sites, ESG exports |
| Multi-site / Enterprise | AED 799 per site/month, or custom | Groups, SSO, API, group reporting |
| **Receiving partners** | **Free, always** | Charities, food banks |

Add a **Founding Pilot** offer (e.g. a 30-day pilot, free setup), a feature comparison table and a pricing FAQ. Detect the visitor's currency and show it, with AED as a toggle.

### 7.8 Interactive Demo `/demo`
- One page that combines the current `/demo` animation and the "Play the 50 kg rescue" flow from `app.`.
- The page loads instantly (poster image, then click to load). Target ≤ 300 KB before interaction.
- After the demo ends, show CTAs: *Book a pilot* and *See pricing*.
- Guided scenarios (Unexpected Rejection, Hotel Closing Time, etc.) go in a "More scenarios" tab here.

### 7.9 About `/about`
- The mission and the story of why this started.
- **Founder & Architect: Jihad Aravassery.** Photo, bio and LinkedIn. Add team and advisors as they join.
- Values (People first, compost last; honesty about what is simulated).
- Company details: legal entity, HQ address, registration. Press kit download (logo, screenshots, boilerplate).
- Careers placeholder.

### 7.10 Book a Pilot `/pilot`
- A dedicated page instead of only a modal. Explains what a pilot includes (duration, setup, training, reporting, cost) and shows a 4-step timeline.
- Short form: name, work email, organisation, role, type (hotel/caterer/campus/charity/farm), country, sites, approximate kg per day, message. Cloudflare Turnstile and a server-side check in a Worker. Consent checkbox linking to the Privacy Policy.
- Optional calendar embed (Cal.com) so visitors can book a call straight away.
- A thank-you page with next steps and the demo link. It also fires the conversion event.

### 7.11 Resources `/resources`
- Blog and guides, for example: "How to donate surplus food safely from a hotel kitchen", "Food waste reporting for Scope 3", "UAE food donation rules explained", "Hotel closing-time checklist".
- A full FAQ with `FAQPage` schema.
- Downloadables: sample ESG report, a safety one-pager, a pilot brochure (PDF).

### 7.12 Legal
Privacy Policy (PDPL/GDPR), Terms of Use, Cookie notice (only if non-essential cookies are used; Cloudflare Web Analytics is cookieless), and a responsible-AI statement.

---

## 8. Design System

**Keep:** the logo mark, palette and type families. They are the strongest part of the current site.

| Token | Value | Use |
|---|---|---|
| `--deep` | `#0C3B2E` | Primary brand, headers, primary buttons |
| `--amber` | `#E9A426` | Accent, highlights, key numbers (use on dark backgrounds or at large sizes for AA contrast) |
| `--sage` | `#A8C3A0` | Secondary surfaces, illustrations |
| `--sand` / `--paper` | `#F3EAD8` / `#FAF6EC` | Page backgrounds |
| `--charcoal` | `#1A2E28` | Body text |
| Add: `--hold` | e.g. `#B5472F` | Safety hold / error states (check contrast) |
| Add: dark theme | Deep green base | Optional `prefers-color-scheme` |

**Typography:** Instrument Serif for display (H1/H2 only, with an italic accent word as today), DM Sans for UI and body, IBM Plex Sans Arabic for AR. Use a fluid type scale (`clamp()`), body at 17–18 px and a 1.6 line-height.

**Components to build:** header with mega-menu, language switch, buttons (primary/secondary/ghost), badge ("Pilot stage", "Simulated"), stat counter, step card, audience card, destination hierarchy graphic, pricing card, comparison table, FAQ accordion (`<details>`), testimonial, logo wall, CTA band, form fields with inline validation, video/demo poster, footer.

**Imagery:** real kitchen, charity and farm photography with diverse, global settings. Use UI screenshots instead of abstract illustrations. Keep the hero video short (≤ 10 s loop, ≤ 600 KB, AV1/H.264, with a poster image).

**Motion:** subtle scroll reveals and view transitions between pages. Everything honours `prefers-reduced-motion`.

---

## 9. Internationalisation

- Separate URLs: `/` (EN) and `/ar/` (AR), each with `<html lang dir>`, `hreflang="en"`, `hreflang="ar"` and `x-default`.
- Render only one language per page. This removes the dual-DOM approach.
- The language switcher keeps the visitor on the equivalent page.
- Build RTL with CSS logical properties (`margin-inline`, `inset-inline`) and mirror directional icons.
- Structure the content files so that more languages can be added later (e.g. FR, HI, UR, ES) for global expansion.
- Currency and number formatting through `Intl.NumberFormat`. Use Western digits for data in AR and Arabic-Indic digits for prose, optionally.

---

## 10. Technical Architecture

| Layer | Recommendation | Why |
|---|---|---|
| Framework | **Astro** (static output, islands for the calculator, demo and form) | Full HTML at build time (fixes D1), zero JS by default, built-in i18n routing |
| Styling | Plain CSS with design tokens (or Tailwind v4 mapped to tokens) | Carries over the existing CSS variables |
| Content | Markdown/MDX in the repo (later a headless CMS such as Sanity or Decap if non-developers need to edit) | Versioned and translatable |
| Hosting | **Cloudflare Workers Static Assets** (already on Cloudflare) | Same account, edge cache, custom domain already in place |
| Forms | Cloudflare Worker endpoint + **Turnstile** + storage in D1 + email notification (Email Routing/Resend) + 90-day auto-delete cron | Matches the stated retention policy; no third-party form vendor |
| Analytics | Cloudflare Web Analytics (cookieless) + custom conversion events | Privacy-friendly; no cookie banner needed |
| Demo | Lazy-loaded island or sub-route; media split into cached assets | Fixes the 3.4 MB `/demo` page |
| Security | Add CSP, keep the existing headers, use SRI for third-party scripts | Closes E5 |
| App | Keep `app.saveeverybite.com` for pilot users behind *Sign in*; stop linking it in marketing CTAs | Fixes B3 |

**Performance budget:** HTML+CSS ≤ 60 KB gzipped per page; JS ≤ 30 KB on content pages; LCP image ≤ 120 KB (AVIF/WebP); fonts subset and preloaded (≤ 2 families per language); CLS < 0.05; INP < 200 ms.

---

## 11. SEO Plan

- **Titles and meta descriptions** written per page around search intent, e.g. *"Hotel Food Waste Software: Donate Surplus Safely | SaveEveryBite"*.
- **Structured data:** `Organization` (with `founder: Jihad Aravassery`, `areaServed: Worldwide`), `WebSite`, `SoftwareApplication` with `offers`, `FAQPage`, `BreadcrumbList`, and `Article` for the blog.
- **Sitemap** with every EN and AR URL, including `hreflang` alternates.
- **OG images per page**, generated at build time.
- **Keyword clusters:**

  | Cluster | Example terms |
  |---|---|
  | Food waste software | hotel food waste management, commercial kitchen waste tracking |
  | Donation | surplus food donation platform, donate leftover food from hotel |
  | Compliance | food donation liability, food donation law UAE/UK/US |
  | ESG | food waste Scope 3 reporting, SDG 12.3 reporting |
  | Arabic | منصة التبرع بفائض الطعام، هدر الطعام في الفنادق |

- **Content cadence:** two articles per month for the first six months.
- **Off-page:** listings on sustainability directories, hospitality associations, and food-bank partner pages (partners get a link back), plus PR around pilot launches.

---

## 12. Accessibility Checklist (WCAG 2.2 AA)

- Colour contrast checked for every token pair. Amber text is not used on sand/paper at body sizes.
- Visible focus rings, a skip link, semantic landmarks, and one H1 per page.
- The video has captions and a transcript. Autoplay loops are muted, can be paused, and are disabled under reduced motion.
- Form fields have labels and error messages linked through `aria-describedby`, plus a success message announced via a live region.
- Tap targets are at least 24×24 px (44×44 px recommended).
- RTL is tested with a screen reader (NVDA and VoiceOver) in Arabic.

---

## 13. Content & Asset Checklist

| Asset | Owner | Status |
|---|---|---|
| Rewritten EN copy for every page (per §5 tone) | Marketing / founder | ☐ |
| Professional AR translation (not machine-only) | Translator | ☐ |
| Founder photo and bio (Jihad Aravassery) | Founder | ☐ |
| Company legal details | Founder | ☐ |
| Product screenshots (clean demo data) | Product | ☐ |
| Sample ESG report PDF | Product | ☐ |
| Safety & compliance copy (reviewed by a food-safety consultant and counsel) | Advisor | ☐ |
| Privacy Policy, Terms, responsible-AI statement | Counsel | ☐ |
| Kitchen, charity and farm photography | Photographer / licensed stock | ☐ |
| Updated 60–90 s product film with captions | Video | ☐ |
| Pricing confirmation (global currencies) | Founder | ☐ |
| Pilot partner logos and quotes (as they become available) | Sales | ☐ |

---

## 14. Delivery Roadmap

```mermaid
flowchart LR
  A["Phase 0: Discovery and content (Week 1-2)"] --> B["Phase 1: Design system and wireframes (Week 2-3)"]
  B --> C["Phase 2: Build core pages (Week 4-6)"]
  C --> D["Phase 3: Arabic, SEO, QA (Week 7)"]
  D --> E["Phase 4: Launch and measure (Week 8)"]
  E --> F["Phase 5: Content and CRO (ongoing)"]
```

| Phase | Deliverables |
|---|---|
| **0: Discovery (W1–2)** | Confirm audiences, pricing and positioning; gather assets; write EN copy; inventory redirects |
| **1: Design (W2–3)** | Token file, component library, desktop and mobile wireframes, high-fidelity mock-ups of Home, Solution template, Safety, Pricing and Pilot |
| **2: Build (W4–6)** | Astro project; Home, Product, Solutions (4), Partners (2), Safety, Impact + Methodology + Calculator, Pricing, About, Pilot, Legal, 404; form Worker with Turnstile and D1 |
| **3: Localise & QA (W7)** | AR pages, `hreflang`, sitemap, schema, Lighthouse/axe passes, cross-browser and RTL QA, CSP |
| **4: Launch (W8)** | 301 redirects (`/?ar` → `/ar/`, old anchors → new pages), Search Console and Bing submission, analytics goals, announcement |
| **5: Grow (ongoing)** | Blog cadence, case studies from the first pilots, A/B tests on the hero and CTA, new languages |

**Quick wins before the full redesign (can ship this week):**
1. Add Privacy Policy and Terms pages, and link them from the form.
2. Change the footer to © 2027 and make the film length consistent.
3. Cut hero CTAs to two (*Book a pilot* and *Try the demo*). Remove the public "prototype dashboard" link.
4. Rewrite the meta description and OG text around the value proposition instead of the Dubai Creekside story.
5. Add Turnstile to the enquiry form.
6. Make `/demo` and the home page tell one consistent story and tagline.

---

## 15. Redirect Map

| Old | New |
|---|---|
| `/?ar` | `/ar/` |
| `/#how` | `/product/how-it-works` |
| `/#agents` | `/product/ai-agents` |
| `/#destinations` | `/product/how-it-works#destinations` |
| `/#impact`, `/#validation` | `/impact` |
| `/#partners` | `/solutions` |
| `/#about` | `/about` |
| `/demo` | `/demo` (rebuilt) |
| `app.saveeverybite.com/play` | `/demo` (marketing entry point) |

*(Hash fragments can't be redirected on the server. Handle them with a tiny client-side script on `/`.)*

---

## 16. Open Questions for the Founder

1. **Stage and claims:** are we still "simulated / pre-pilot", or can we name any pilot partners or LOIs?
2. **Pricing:** are the `/demo` tiers (AED 299/549/799) final, and should USD/EUR pricing be published?
3. **Launch markets:** UAE first, with which next markets (GCC, UK, EU, India, US)? This decides which legal and safety content comes first.
4. **Brand naming:** the product has also been called *CircaPlate* / *CirclePlate AI* in other materials. Confirm that **SaveEveryBite** is the single public brand.
5. **Demo scenario location:** Dubai (home) or Al Ain (`/demo`)? Pick one.
6. **Editing:** do non-developers need to edit content (which would mean a CMS), or is Markdown in Git fine?
7. **Sign-in:** should `app.saveeverybite.com` be linked only for pilot users (*Sign in*), or stay publicly explorable?
