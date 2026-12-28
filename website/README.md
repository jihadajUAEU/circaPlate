# SaveEveryBite public website

Marketing site for SaveEveryBite — *Every bite counts.* — the AI food-rescue
platform (Charity · Caterer · Compost), formerly CircaPlate AI. This folder is
a standalone project. Only its contents are needed for deployment. It has its
own lockfile, local fonts, WebP photography, Three.js demo and Worker. It does
not call the operations API or share data with the application.

## Domains

- `https://saveeverybite.com/` — this site (canonical).
- `https://www.saveeverybite.com/` and the legacy `https://cplate.jihadaj.com/`
  301-redirect to the apex, preserving path and query (see `worker.js`).
- `https://app.saveeverybite.com/` — the application. Every app link on this
  site (play, dashboard, sign-in, farm/compost registration) points there.
  The app is hosted separately; nothing in this folder deploys it.

`wrangler.jsonc` declares all three marketing hosts as Worker custom domains,
so a deploy creates/updates their DNS records in the Cloudflare account that
holds the zones. The apex and `www` records therefore only appear once this
Worker is deployed with the `saveeverybite.com` zone in that account — and the
app links above only resolve once `app.saveeverybite.com` is pointed at the
application. Sequence those before promoting the new domain.

## Why the Worker is still called `circaplate-public`

Do not rename the Worker (or the package) as part of the rebrand. Renaming
creates a *new* Worker: the `Inbox` Durable Object holding pilot enquiries,
the `INBOX_TOKEN` secret and the existing custom domains would stay behind on
the old one. The name is internal only and never shown to visitors.

## Redirects and `run_worker_first`

Static assets normally match before the Worker runs, so a redirect in
`worker.js` alone would never fire for `/`. `wrangler.jsonc` therefore sets
`assets.run_worker_first: true` with an `ASSETS` binding: the Worker runs
first, redirects the legacy/`www` hosts, handles `/api/pilot`, and hands
everything else to `env.ASSETS.fetch(req)`, which keeps the normal static
serving and 404 behaviour. Side effect: every asset request now invokes the
Worker. After deploying, verify `/`, a hashed `/assets/*` file (including its
immutable `Cache-Control` from `public/_headers`), an unknown path (404), the
two redirects, and a test pilot submission.

## Preview

Use Node 24 and npm from this folder.

    npm ci
    npm run dev

Wrangler serves the production build and the pilot endpoint locally. Rebuild after frontend edits. Local enquiries stay in .wrangler. Use fictional data for tests. The simulation uses illustrative city models and routes. Drag to rotate. With reduced motion enabled, each play click advances one step.

## Cloudflare Workers

Deploy to the existing Worker named circaplate-public in the intended account (see above — do not rename it). Keep it separate from the operations host. A static-only Pages upload will not handle enquiries or redirects.

    npx wrangler login
    npm run build
    npx wrangler deploy --dry-run
    npm run deploy
    npx wrangler secret put INBOX_TOKEN

Workers Builds is connected to this repository (since 28 Dec 2026): pushes to main build and deploy automatically with root directory website, build command npm run build and deploy command npx wrangler deploy. Set the secret separately in the Worker settings. Use a long random secret from a password manager. The custom domains are declared in wrangler.jsonc.

## Handling enquiries

The SQLite-backed Durable Object stores pilot and partner requests. It has no email delivery. Assign someone to check the inbox. The read endpoint stays disabled until the secret is set. To download JSON from PowerShell, set INBOX_TOKEN in your secure local environment and replace the sample origin.

    Invoke-RestMethod -Uri 'https://saveeverybite.com/api/pilot' -Headers @{Authorization="Bearer $env:INBOX_TOKEN"}

Use the apex (or workers.dev) origin for the export: the legacy and www hosts redirect, and clients drop the Authorization header across that redirect. Never put this token in frontend code or source control. Leads expire on the daily cleanup after 90 days. A short-lived IP limit record is cleared daily. Before promotion, confirm the retention notice with the site owner, add edge rate limiting for POST /api/pilot and verify a test request and private export. The calculator shows hypothetical gross savings at the entered rate. No commercial results are guaranteed.

## Media

`public/logo.svg` is the plate-loop/leaf mark (deep green `#0C3B2E`, harvest amber `#E9A426`); the same paths are inlined in `index.html` and `main.js` so the lockup can recolour on the dark footer. Keep the three copies in sync.

The homepage uses an illustrative AI-generated Dubai skyline at 540 and 1122 pixels in responsive WebP format.

Original built-in Image Gen prompts below. Production files in public are optimized WebP exports. The four secondary photos were separated in reading order.

- chef.webp — Wide 2:1 high-end editorial PHOTOGRAPH only. Dramatic cinematic luxury hotel kitchen in UAE. Tight cropped closeup, on RIGHT third a chef's hand with fine long steel culinary tweezers places a small vivid green delicate herb atop a beautiful colorful fine dining dish of roasted carrots, greens and pomegranate on a pale organic stoneware plate at lower right on dark kitchen pass. Chef's white sleeve enters upper right. Steam, shallow depth, warm amber rim light from brass heat lamps, exquisite realistic textures, natural deep forest green-black shadows, glowing golden bokeh. Left 50% very dark shadowy blurred kitchen background empty negative space. Subject within right 45%, hand visible. No writing, no graphics.
- donate.webp, market.webp, soil.webp, uae.webp — A 2x2 photographic contact sheet, 2048x1536, four separate premium documentary photographs touching exactly at center, full bleed no borders or text. Golden sunlight, forest shadows, Dubai hospitality, editorial. Top left close up chef in white handing sealed kraft meal boxes to community volunteer in green apron, focus hands. Top right rich vivid closeup colorful crates of fresh aubergines tomatoes peppers greens at a gourmet market. Bottom left closeup hands holding rich dark compost and young seedling on sunset farm. Bottom right Dubai skyline Burj Khalifa aerial at warm orange sunset.
