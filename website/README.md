# CircaPlate AI public website

This folder is a standalone project. Only its contents are needed for deployment. It has its own lockfile, local fonts, WebP photography, Three.js demo and Worker. It does not call the operations API or share data with the Azure application.

## Preview

Use Node 24 and npm from this folder.

    npm ci
    npm run dev

Wrangler serves the production build and the pilot endpoint locally. Rebuild after frontend edits. Local enquiries stay in .wrangler. Use fictional data for tests. The simulation uses illustrative city models and routes. Drag to rotate. With reduced motion enabled, each play click advances one step.

## Cloudflare Workers

Use a new Worker named circaplate-public in the intended account. Change the name in wrangler.jsonc first if it is taken. Keep it separate from the operations host. A static-only Pages upload will not handle enquiries.

    npx wrangler login
    npm run build
    npx wrangler deploy --dry-run
    npm run deploy
    npx wrangler secret put INBOX_TOKEN

For Git builds set root directory to website, build command npm run build and deploy command npx wrangler deploy. Set the secret separately in the Worker settings. Use a long random secret from a password manager. Add the public domain under Worker settings after validating the workers.dev URL.

## Handling enquiries

The SQLite-backed Durable Object stores pilot and partner requests. It has no email delivery. Assign someone to check the inbox. The read endpoint stays disabled until the secret is set. To download JSON from PowerShell, set INBOX_TOKEN in your secure local environment and replace the sample origin.

    Invoke-RestMethod -Uri 'https://YOUR-WORKER.workers.dev/api/pilot' -Headers @{Authorization="Bearer $env:INBOX_TOKEN"}

Never put this token in frontend code or source control. Leads expire on the daily cleanup after 90 days. A short-lived IP limit record is cleared daily. Before promotion, confirm the retention notice with the site owner, add edge rate limiting for POST /api/pilot and verify a test request and private export. The calculator shows hypothetical gross savings at the entered rate. No commercial results are guaranteed.

## Media

The homepage uses dubai-night.webp, created with built-in Image Gen from the approved Midnight + Warm Amber concept. Prompt summary: isolate the middle Dubai night scene in 16:9 with a midnight navy sky, illuminated waterfront, the Burj Khalifa on the right, and two amber location pins joined by a glowing route. Remove all text and interface elements. The route is illustrative.

Original built-in Image Gen prompts below. Production files in public are optimized WebP exports. The four secondary photos were separated in reading order.

- chef.webp — Wide 2:1 high-end editorial PHOTOGRAPH only. Dramatic cinematic luxury hotel kitchen in UAE. Tight cropped closeup, on RIGHT third a chef's hand with fine long steel culinary tweezers places a small vivid green delicate herb atop a beautiful colorful fine dining dish of roasted carrots, greens and pomegranate on a pale organic stoneware plate at lower right on dark kitchen pass. Chef's white sleeve enters upper right. Steam, shallow depth, warm amber rim light from brass heat lamps, exquisite realistic textures, natural deep forest green-black shadows, glowing golden bokeh. Left 50% very dark shadowy blurred kitchen background empty negative space. Subject within right 45%, hand visible. No writing, no graphics.
- donate.webp, market.webp, soil.webp, uae.webp — A 2x2 photographic contact sheet, 2048x1536, four separate premium documentary photographs touching exactly at center, full bleed no borders or text. Golden sunlight, forest shadows, Dubai hospitality, editorial. Top left close up chef in white handing sealed kraft meal boxes to community volunteer in green apron, focus hands. Top right rich vivid closeup colorful crates of fresh aubergines tomatoes peppers greens at a gourmet market. Bottom left closeup hands holding rich dark compost and young seedling on sunset farm. Bottom right Dubai skyline Burj Khalifa aerial at warm orange sunset.
