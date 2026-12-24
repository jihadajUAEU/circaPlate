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
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname != "/api/pilot")
      return new Response("Not found", { status: 404 });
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
    const { name, email, company, interest, website } =
      (await req.json().catch(() => null)) ?? {};
    if (
      website ||
      ![name, email, company, interest].every(
        (v) => typeof v === "string" && v.trim() && v.length <= 150,
      ) ||
      !/^\S+@\S+\.\S+$/.test(email)
    )
      return new Response(null, { status: 400 });
    const ok = await inbox.submit(
      { name, email, company, interest },
      req.headers.get("CF-Connecting-IP") || "local",
    );
    return new Response(null, { status: ok ? 201 : 429 });
  },
};
