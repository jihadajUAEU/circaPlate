import { DurableObject } from "cloudflare:workers";
export class Inbox extends DurableObject {
  async submit(data, ip) {
    const now = Date.now();
    const last = await this.ctx.storage.get("limit:" + ip);
    if (last && now - last < 30000) return false;
    await this.ctx.storage.put({
      ["limit:" + ip]: now,
      ["lead:" + crypto.randomUUID()]: { ...data, created: now },
    });
    if (!(await this.ctx.storage.getAlarm()))
      await this.ctx.storage.setAlarm(now + 86400000);
    return true;
  }
  async list() {
    return [...(await this.ctx.storage.list({ prefix: "lead:" })).values()];
  }
  async alarm() {
    const now = Date.now();
    for (const [k, v] of await this.ctx.storage.list()) {
      if (k.startsWith("limit:") || now - v.created >= 90 * 86400000)
        await this.ctx.storage.delete(k);
    }
    if ((await this.ctx.storage.list({ limit: 1 })).size)
      await this.ctx.storage.setAlarm(now + 86400000);
  }
}
// Canonical host is saveeverybite.com. The legacy cplate.jihadaj.com host
// and www permanently redirect there, preserving path and query.

// Security headers on every response (redirects, assets, API). Set here in
// the Worker because run_worker_first means _headers may not apply.
const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "X-Frame-Options": "SAMEORIGIN",
};
function secure(res, url) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  // Hashed Vite assets are immutable; keep the long cache _headers intended.
  if (url.pathname.startsWith("/assets/"))
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}
const REDIRECT_HOSTS = new Set(["www.saveeverybite.com", "cplate.jihadaj.com"]);
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    return secure(await handle(req, env, url), url);
  },
};
async function handle(req, env, url) {
  if (REDIRECT_HOSTS.has(url.hostname))
    return Response.redirect(
      "https://saveeverybite.com" + url.pathname + url.search,
      301,
    );
  // run_worker_first is on (wrangler.jsonc) so the redirects above fire
  // even for "/" — otherwise the static asset would match before the
  // Worker runs. Everything that is not the pilot API is handed back to
  // the static-assets binding, which keeps its normal 404 behaviour.
  if (url.pathname != "/api/pilot")
    return env.ASSETS
      ? env.ASSETS.fetch(req)
      : new Response("Not found", { status: 404 });
  const inbox = env.LEADS.getByName("pilot");
  if (
    req.method === "GET" &&
    env.INBOX_TOKEN &&
    req.headers.get("Authorization") === "Bearer " + env.INBOX_TOKEN
  )
    return Response.json(await inbox.list(), {
      headers: { "Cache-Control": "no-store" },
    });
  if (
    req.method !== "POST" ||
    req.headers.get("Origin") !== url.origin ||
    req.headers.get("Content-Type") !== "application/json" ||
    Number(req.headers.get("Content-Length") ?? Infinity) > 4096
  )
    return new Response(null, { status: 403 });
  const { name, email, company, interest, website, area, species, capacity } =
    (await req.json().catch(() => null)) ?? {};
  if (
    website ||
    ![name, email, company, interest].every(
      (v) => typeof v === "string" && v.trim() && v.length <= 150,
    ) ||
    !/^\S+@\S+\.\S+$/.test(email)
  )
    return new Response(null, { status: 400 });
  const data = { name, email, company, interest };
  if (interest === "animal-feed") {
    if (typeof area !== "string" || !area.trim() || area.length > 100 ||
        typeof species !== "string" || !species.trim() || species.length > 80 ||
        typeof capacity !== "string" || !/^[1-9][0-9]{0,5}$/.test(capacity) || Number(capacity)>100000)
      return new Response(null,{status:400});
    Object.assign(data,{area:area.trim(),species:species.trim(),capacityKg:Number(capacity),status:"pending-review"});
  }
  const ok = await inbox.submit(
    data,
    req.headers.get("CF-Connecting-IP") || "local",
  );
  return new Response(null, { status: ok ? 201 : 429 });
}
