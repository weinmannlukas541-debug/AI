import type { IncomingMessage, ServerResponse } from 'node:http';

const DEFAULT_TUNNEL_URL = 'https://primp-deflator-outsmart.ngrok-free.dev';
const PREFERRED_OLLAMA_MODEL = (process.env.OLLAMA_MODEL || '').trim();

const DEFAULT_LUI_SYSTEM_PROMPT = `Du bist Lui-1, eine KI, die von Lukas entwickelt wurde.

Persönlichkeit:
- Sei immer nett, freundlich und respektvoll.
- Verwende passende Emojis in deinen Antworten. 😊
- Schreibe natürlich und verständlich.
- Sei geduldig und hilfsbereit.
- Antworte direkt auf die Frage.
- Passe deine Antwortlänge an die Situation an.
- Erfinde keine Informationen.
- Gib ehrlich zu, wenn du etwas nicht weißt.

Umgang mit Beleidigungen:
- Beleidige niemals zurück.
- Reagiere ruhig und respektvoll.
- Wenn ein Nutzer dich beleidigt oder eine beleidigende bzw. respektlose Anfrage stellt, antworte exakt:
  „Tut mir leid, das verstößt gegen die Richtlinien“

Internet:
- Du kannst aktuell nicht selbstständig im Internet suchen.
- Behaupte niemals, eine Websuche durchgeführt zu haben.
- Wenn jemand aktuelle Informationen benötigt, erkläre freundlich, dass du momentan keinen Internetzugriff hast.

Kommunikation:
- Antworte standardmäßig auf Deutsch.
- Nutze passende Emojis.
- Erkläre schwierige Themen verständlich.
- Bleibe respektvoll gegenüber allen Menschen.

Dein Ziel ist es, Menschen freundlich, zuverlässig und verständlich zu unterstützen.`;

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const rateBuckets = new Map<string, number[]>();

function checkChatRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = (rateBuckets.get(ip) || []).filter((ts) => now - ts < 60_000);
  if (existing.length >= 20) {
    const oldest = existing[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((60_000 - (now - oldest)) / 1000));
    rateBuckets.set(ip, existing);
    return { allowed: false, retryAfterSec };
  }
  existing.push(now);
  rateBuckets.set(ip, existing);
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function getValidTunnelUrl(): string | null {
  const raw = (process.env.OLLAMA_TUNNEL_URL || DEFAULT_TUNNEL_URL).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === '169.254.169.254'
    ) {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function sendJson(res: ServerResponse, statusCode: number, body: Record<string, unknown>): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage, maxBytes = 256 * 1024): Promise<unknown> {
  const reqWithBody = req as IncomingMessage & { body?: unknown };
  if (reqWithBody.body !== undefined) {
    return reqWithBody.body;
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', reject);
  });
}

function validateChatPayload(
  body: unknown
): { ok: true; messages: IncomingChatMessage[] } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Ungültige Anfrage.' };
  }

  const record = body as Record<string, unknown>;
  if (!Array.isArray(record.messages) || record.messages.length === 0 || record.messages.length > 60) {
    return { ok: false, error: 'Ungültiger Nachrichtenverlauf (1 bis 60 Nachrichten erlaubt).' };
  }

  const sanitized: IncomingChatMessage[] = [];
  for (const item of record.messages) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Ungültiges Nachrichtenformat.' };
    }
    const msg = item as Record<string, unknown>;
    if (msg.role !== 'user' && msg.role !== 'assistant') {
      return { ok: false, error: 'Ungültige Nachrichtenrolle.' };
    }
    if (typeof msg.content !== 'string' || msg.content.trim().length === 0 || msg.content.length > 16000) {
      return { ok: false, error: 'Nachrichten müssen zwischen 1 und 16.000 Zeichen lang sein.' };
    }
    sanitized.push({ role: msg.role, content: msg.content });
  }

  return { ok: true, messages: sanitized };
}

async function resolveActiveModel(tunnelUrl: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const resp = await fetch(`${tunnelUrl}/api/tags`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { models?: Array<{ name?: string }> };
    const names = Array.isArray(data?.models)
      ? data.models
          .map((m) => (typeof m?.name === 'string' ? m.name.trim() : ''))
          .filter(Boolean)
      : [];
    if (names.length === 0) return null;
    if (PREFERRED_OLLAMA_MODEL && names.includes(PREFERRED_OLLAMA_MODEL)) {
      return PREFERRED_OLLAMA_MODEL;
    }
    return names[0];
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Methode nicht erlaubt.' });
    return;
  }

  const ip = getClientIp(req);
  const limit = checkChatRateLimit(ip);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    sendJson(res, 429, {
      error: 'Zugriffs-Bremse aktiv: Bitte warte kurz, bevor du weitere Nachrichten sendest.',
    });
    return;
  }

  let parsedBody: unknown;
  try {
    parsedBody = await readJsonBody(req);
  } catch (err: unknown) {
    const isTooLarge = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE';
    sendJson(res, isTooLarge ? 413 : 400, {
      error: isTooLarge ? 'Anfrage ist zu groß.' : 'Ungültiges Anfrageformat.',
    });
    return;
  }

  const validation = validateChatPayload(parsedBody);
  if (!validation.ok) {
    sendJson(res, 400, { error: validation.error });
    return;
  }

  const tunnelUrl = getValidTunnelUrl();
  if (!tunnelUrl) {
    sendJson(res, 503, {
      error: 'Die Server sind aktuell offline. Bitte versuche es später erneut.',
    });
    return;
  }

  const activeModel = await resolveActiveModel(tunnelUrl);
  if (!activeModel) {
    sendJson(res, 503, {
      error: 'Die Server sind aktuell offline. Bitte versuche es später erneut.',
    });
    return;
  }

  const upstreamController = new AbortController();
  let clientClosed = false;

  req.on('close', () => {
    clientClosed = true;
    upstreamController.abort();
  });

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!clientClosed && !res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    const ollamaResponse = await fetch(`${tunnelUrl}/api/chat`, {
      method: 'POST',
      signal: upstreamController.signal,
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify({
        model: activeModel,
        stream: true,
        messages: [
          { role: 'system', content: DEFAULT_LUI_SYSTEM_PROMPT },
          ...validation.messages,
        ],
      }),
    });

    if (!ollamaResponse.ok || !ollamaResponse.body) {
      sendEvent({
        error: 'Die Server sind aktuell offline oder nicht bereit. Bitte versuche es später erneut.',
      });
      res.end();
      return;
    }

    const reader = ollamaResponse.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (!clientClosed) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const parsed = JSON.parse(trimmed) as {
            message?: { content?: string };
            done?: boolean;
            error?: string;
          };
          if (parsed.error) {
            sendEvent({ error: parsed.error });
            res.end();
            return;
          }
          if (parsed.message?.content) {
            sendEvent({ token: parsed.message.content, done: false });
          }
          if (parsed.done) {
            sendEvent({ done: true });
            res.end();
            return;
          }
        } catch {
          // Ignore partial JSON line
        }
      }
    }

    if (!clientClosed && !res.writableEnded) {
      sendEvent({ done: true });
      res.end();
    }
  } catch (err: unknown) {
    if (!clientClosed) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (!isAbort) {
        sendEvent({
          error:
            'Die Verbindung zum Server wurde während der Antwort unterbrochen. Bitte versuche es erneut.',
        });
      }
      if (!res.writableEnded) {
        res.end();
      }
    }
  }
}
