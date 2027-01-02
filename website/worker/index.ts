interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  EMAIL?: {
    send(message: {
      from: string | { email: string; name: string };
      to: string | string[];
      replyTo?: string | { email: string; name: string };
      subject: string;
      text: string;
      html: string;
    }): Promise<{ messageId: string }>;
  };
  TURNSTILE_SECRET?: string;
  TURNSTILE_HOSTNAMES?: string;
  NOTIFY_EMAIL?: string;
  SENDER_EMAIL?: string;
}

const ALLOWED_TYPES = new Set(['hotel', 'caterer', 'campus', 'charity', 'farm']);
const EXPECTED_ACTION = 'pilot_enquiry';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function escapeHtml(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function verifyTurnstile(
  token: string,
  clientIp: string,
  env: Env,
): Promise<{ ok: boolean; reason?: string }> {
  if (!env.TURNSTILE_SECRET) {
    return { ok: false, reason: 'turnstile_not_configured' };
  }
  const allowedHostnames = new Set(
    (env.TURNSTILE_HOSTNAMES ?? 'saveeverybite.com,www.saveeverybite.com')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  );
  if (
    typeof token !== 'string' ||
    token.length === 0 ||
    token.length > 2048 ||
    allowedHostnames.size === 0
  ) {
    return { ok: false, reason: 'missing_token' };
  }

  let result: { success?: boolean; action?: string; hostname?: string; 'error-codes'?: string[] };
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: token,
        ...(clientIp ? { remoteip: clientIp } : {}),
      }),
    });
    if (!res.ok) return { ok: false, reason: `siteverify_${res.status}` };
    result = (await res.json()) as typeof result;
  } catch {
    return { ok: false, reason: 'siteverify_unreachable' };
  }

  if (
    !result.success ||
    result.action !== EXPECTED_ACTION ||
    !result.hostname ||
    !allowedHostnames.has(result.hostname.toLowerCase())
  ) {
    return { ok: false, reason: 'verification_failed' };
  }
  return { ok: true };
}

async function handlePilotPost(request: Request, env: Env): Promise<Response> {
  let payload: Record<string, unknown>;
  try {
    const ct = request.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      payload = (await request.json()) as Record<string, unknown>;
    } else if (ct.includes('application/x-www-form-urlencoded') || ct.includes('multipart/form-data')) {
      const fd = await request.formData();
      payload = Object.fromEntries(fd.entries());
    } else {
      return json({ ok: false, error: 'Unsupported content type.' }, 415);
    }
  } catch {
    return json({ ok: false, error: 'Invalid request body.' }, 400);
  }

  const name = String(payload.name ?? '').trim();
  const email = String(payload.email ?? '').trim().toLowerCase();
  const organization = String(payload.organization ?? '').trim();
  const orgType = String(payload.type ?? '').trim();
  const country = String(payload.country ?? '').trim();
  const notes = String(payload.notes ?? '').trim().slice(0, 2000);
  const lang = payload.lang === 'ar' ? 'ar' : 'en';
  const consent = payload.consent === true || payload.consent === 'on' || payload.consent === 'true';
  const turnstileToken = String(
    payload['cf-turnstile-response'] ?? payload.turnstileToken ?? '',
  ).trim();

  if (name.length < 2 || name.length > 120) {
    return json({ ok: false, error: 'Please enter a valid name.' }, 400);
  }
  if (!EMAIL_RE.test(email) || email.length > 200) {
    return json({ ok: false, error: 'Please enter a valid work email.' }, 400);
  }
  if (organization.length < 2 || organization.length > 160) {
    return json({ ok: false, error: 'Please enter your organization name.' }, 400);
  }
  if (!ALLOWED_TYPES.has(orgType)) {
    return json({ ok: false, error: 'Please select a valid organization type.' }, 400);
  }
  if (country.length < 2 || country.length > 120) {
    return json({ ok: false, error: 'Please enter your country and city.' }, 400);
  }
  if (!consent) {
    return json({ ok: false, error: 'Consent is required before submitting.' }, 400);
  }

  const clientIp = request.headers.get('CF-Connecting-IP') || '';
  const check = await verifyTurnstile(turnstileToken, clientIp, env);
  if (!check.ok) {
    console.warn(JSON.stringify({ event: 'pilot_turnstile_rejected', reason: check.reason }));
    return json({ ok: false, error: 'Bot verification failed. Please retry.' }, 403);
  }

  const id = `SEB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const cfCountry = String((request.cf as { country?: string } | undefined)?.country ?? '');

  try {
    await env.DB.prepare(
      `INSERT INTO pilot_enquiries (id, name, email, organization, org_type, country, notes, lang, cf_country)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`,
    )
      .bind(id, name, email, organization, orgType, country, notes, lang, cfCountry)
      .run();
  } catch (err) {
    console.error(JSON.stringify({ event: 'pilot_db_error', message: String(err) }));
    return json({ ok: false, error: 'Could not save your request. Please try again.' }, 500);
  }

  // Send transactional notification via Cloudflare Email Service (non-blocking if email fails)
  if (env.EMAIL && env.NOTIFY_EMAIL && env.SENDER_EMAIL) {
    const subject = `[SaveEveryBite Pilot] ${organization} (${orgType}) — ${id}`;
    const text = [
      `New pilot / partner enquiry (${id})`,
      '',
      `Name: ${name}`,
      `Email: ${email}`,
      `Organization: ${organization}`,
      `Type: ${orgType}`,
      `Country / City: ${country}`,
      `Language: ${lang}`,
      `Notes: ${notes || '(none)'}`,
      '',
      'Stored in D1 (auto-purged after 90 days per Privacy Policy).',
    ].join('\n');

    const html = `
      <div style="font-family: system-ui, sans-serif; color: #1A2E28; max-width: 600px;">
        <h2 style="color: #0C3B2E; margin-bottom: 8px;">New SaveEveryBite Enquiry (${escapeHtml(id)})</h2>
        <table style="border-collapse: collapse; width: 100%; font-size: 14px;">
          <tr><td style="padding: 6px 0; font-weight: 600;">Name</td><td>${escapeHtml(name)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Email</td><td><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Organization</td><td>${escapeHtml(organization)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Type</td><td>${escapeHtml(orgType)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Country / City</td><td>${escapeHtml(country)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Language</td><td>${escapeHtml(lang)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600; vertical-align: top;">Notes</td><td>${escapeHtml(notes || '(none)')}</td></tr>
        </table>
        <p style="font-size: 12px; color: #4A6058; margin-top: 16px;">
          Saved in Cloudflare D1 (<code>pilot_enquiries</code>). Automatically deleted after 90 days.
        </p>
      </div>
    `;

    try {
      await env.EMAIL.send({
        from: { email: env.SENDER_EMAIL, name: 'SaveEveryBite Website' },
        to: env.NOTIFY_EMAIL,
        replyTo: { email, name },
        subject,
        text,
        html,
      });
    } catch (err) {
      console.error(JSON.stringify({ event: 'pilot_email_error', id, message: String(err) }));
    }
  }

  console.log(JSON.stringify({ event: 'pilot_enquiry_saved', id, orgType, lang }));
  return json({ ok: true, id }, 201);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/pilot') {
      if (request.method === 'POST') {
        return handlePilotPost(request, env);
      }
      return json({ ok: false, error: 'Method not allowed.' }, 405);
    }
    return env.ASSETS.fetch(request);
  },

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    const res = await env.DB.prepare(
      `DELETE FROM pilot_enquiries WHERE expires_at <= datetime('now')`,
    ).run();
    console.log(
      JSON.stringify({
        event: 'pilot_enquiries_purged',
        deleted: res.meta?.changes ?? 0,
      }),
    );
  },
};
