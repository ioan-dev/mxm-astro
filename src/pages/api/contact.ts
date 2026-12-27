import type { APIRoute } from 'astro';

export const prerender = false;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const REQUEST_TIMEOUT_MS = 7000;

const ipBuckets = new Map<string, number[]>();

function readEnv(key: string): string {
  return (process.env[key] ?? (import.meta.env as Record<string, string | undefined>)[key] ?? '').trim();
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (ipBuckets.get(ip) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    ipBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipBuckets.set(ip, recent);
  return false;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function parsePayload(request: Request): Promise<Record<string, unknown>> {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await request.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  }
  if (
    contentType.includes('multipart/form-data') ||
    contentType.includes('application/x-www-form-urlencoded')
  ) {
    const form = await request.formData();
    const out: Record<string, unknown> = {};
    for (const [key, value] of form.entries()) {
      out[key] = typeof value === 'string' ? value : '';
    }
    return out;
  }
  return {};
}

async function saveToDirectus(record: {
  name: string;
  geo: string;
  email: string;
  task: string;
  consent: boolean;
  page_url: string;
}): Promise<{ ok: boolean; id?: string | number; skipped?: boolean; error?: string }> {
  const token = readEnv('DIRECTUS_SUBMISSIONS_TOKEN');
  if (!token) return { ok: false, skipped: true };

  const baseUrl = (
    readEnv('DIRECTUS_URL') ||
    readEnv('PUBLIC_DIRECTUS_URL') ||
    'https://cms.max-mikhailov.com'
  ).replace(/\/+$/, '');
  const collection = readEnv('DIRECTUS_SUBMISSIONS_COLLECTION') || 'submissions';

  try {
    const res = await fetchWithTimeout(`${baseUrl}/items/${encodeURIComponent(collection)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status: 'new',
        name: record.name,
        geo: record.geo || null,
        email: record.email,
        task: record.task,
        consent: record.consent,
        page_url: record.page_url || null,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error('[api/contact] Directus error:', res.status, body.slice(0, 300));
      return { ok: false, error: `directus_${res.status}` };
    }

    const json = (await res.json().catch(() => ({}))) as { data?: { id?: string | number } };
    return { ok: true, id: json?.data?.id };
  } catch (err) {
    console.error('[api/contact] Directus request failed:', err);
    return { ok: false, error: 'directus_network' };
  }
}

async function sendToTelegram(record: {
  id?: string | number;
  name: string;
  geo: string;
  email: string;
  task: string;
  page_url: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const botToken = readEnv('TELEGRAM_BOT_TOKEN');
  const chatId = readEnv('TELEGRAM_CHAT_ID');
  if (!botToken || !chatId) return { ok: false, skipped: true };

  // По умолчанию отправляем полные данные заявки.
  // Если нужно не передавать ПДн в Telegram, задайте TELEGRAM_INCLUDE_DETAILS=false.
  const includeDetails = readEnv('TELEGRAM_INCLUDE_DETAILS').toLowerCase() !== 'false';
  const idLabel = record.id !== undefined ? ` #${escapeHtml(String(record.id))}` : '';

  const lines = includeDetails
    ? [
        `<b>Новая заявка${idLabel}</b>`,
        `<b>Имя:</b> ${escapeHtml(record.name)}`,
        record.geo ? `<b>Локация:</b> ${escapeHtml(record.geo)}` : null,
        `<b>Почта:</b> ${escapeHtml(record.email)}`,
        `<b>Задача:</b>\n${escapeHtml(record.task)}`,
        record.page_url ? `<b>Страница:</b> ${escapeHtml(record.page_url)}` : null,
      ].filter(Boolean)
    : [
        `<b>Новая заявка${idLabel}</b>`,
        'Проверьте детали в админке Directus (коллекция submissions).',
      ];

  const telegramApiBase = (
    readEnv('TELEGRAM_API_BASE') || 'https://api.telegram.org'
  ).replace(/\/+$/, '');

  try {
    const res = await fetchWithTimeout(`${telegramApiBase}/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join('\n'),
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error('[api/contact] Telegram error:', res.status, body.slice(0, 300));
      return { ok: false, error: `telegram_${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error('[api/contact] Telegram request failed:', err);
    return { ok: false, error: 'telegram_network' };
  }
}

export const POST: APIRoute = async ({ request }) => {
  let payload: Record<string, unknown>;
  try {
    payload = await parsePayload(request);
  } catch {
    return jsonResponse({ ok: false, error: 'Некорректный формат данных.' }, 400);
  }

  // Honeypot: боты заполняют скрытое поле, обычные пользователи — нет
  const honeypot = String(payload.website ?? '').trim();
  if (honeypot) {
    return jsonResponse({ ok: true });
  }

  const ip = getClientIp(request);
  if (isRateLimited(ip)) {
    return jsonResponse(
      { ok: false, error: 'Слишком много попыток. Пожалуйста, попробуйте позже.' },
      429
    );
  }

  const name = String(payload.name ?? '').trim();
  const geo = String(payload.geo ?? '').trim();
  const email = String(payload.email ?? '').trim();
  const task = String(payload.task ?? '').trim();
  const pageUrl = String(payload.page_url ?? request.headers.get('referer') ?? '').trim();
  const rawConsent = payload.consent;
  const consent =
    rawConsent === true || rawConsent === 'true' || rawConsent === 'on' || rawConsent === '1';

  if (name.length < 2 || name.length > 150) {
    return jsonResponse({ ok: false, error: 'Укажите, пожалуйста, имя (от 2 символов).' }, 400);
  }
  if (!EMAIL_RE.test(email) || email.length > 200) {
    return jsonResponse({ ok: false, error: 'Укажите корректный адрес электронной почты.' }, 400);
  }
  if (geo.length > 200) {
    return jsonResponse({ ok: false, error: 'Поле «Местоположение» слишком длинное.' }, 400);
  }
  if (task.length < 5 || task.length > 4000) {
    return jsonResponse(
      { ok: false, error: 'Опишите, пожалуйста, задачу (от 5 символов).' },
      400
    );
  }
  if (!consent) {
    return jsonResponse(
      { ok: false, error: 'Необходимо согласие на обработку персональных данных.' },
      400
    );
  }

  const directusResult = await saveToDirectus({
    name,
    geo,
    email,
    task,
    consent,
    page_url: pageUrl.slice(0, 500),
  });

  const telegramResult = await sendToTelegram({
    id: directusResult.id,
    name,
    geo,
    email,
    task,
    page_url: pageUrl.slice(0, 500),
  });

  if (directusResult.skipped && telegramResult.skipped) {
    console.error('[api/contact] Neither Directus nor Telegram is configured.');
    return jsonResponse(
      { ok: false, error: 'Отправка заявок временно недоступна. Напишите нам напрямую.' },
      503
    );
  }

  if (!directusResult.ok && !telegramResult.ok) {
    return jsonResponse(
      { ok: false, error: 'Не удалось отправить заявку. Попробуйте позже или напишите напрямую.' },
      502
    );
  }

  return jsonResponse({
    ok: true,
    id: directusResult.id ?? null,
    saved: directusResult.ok,
    notified: telegramResult.ok,
  });
};
