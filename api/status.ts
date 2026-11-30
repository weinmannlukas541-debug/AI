import type { IncomingMessage, ServerResponse } from 'node:http';

const DEFAULT_TUNNEL_URL = 'https://primp-deflator-outsmart.ngrok-free.dev';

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

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Methode nicht erlaubt.' });
    return;
  }

  const tunnelUrl = getValidTunnelUrl();
  if (!tunnelUrl) {
    sendJson(res, 200, {
      status: 'disconnected',
      ready: false,
      message: 'Die Server sind aktuell offline. Bitte versuche es später erneut.',
    });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetch(`${tunnelUrl}/api/tags`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
    });

    if (!response.ok) {
      sendJson(res, 200, {
        status: 'disconnected',
        ready: false,
        message: 'Die Server sind aktuell offline. Bitte versuche es später erneut.',
      });
      return;
    }

    const data = (await response.json()) as { models?: Array<{ name?: string }> };
    const hasModels =
      Array.isArray(data?.models) &&
      data.models.some((m) => typeof m?.name === 'string' && m.name.trim().length > 0);

    if (!hasModels) {
      sendJson(res, 200, {
        status: 'disconnected',
        ready: false,
        message: 'Die Server sind aktuell offline. Bitte versuche es später erneut.',
      });
      return;
    }

    sendJson(res, 200, {
      status: 'connected',
      ready: true,
      message: 'Lui-1 ist verbunden und bereit.',
    });
  } catch {
    sendJson(res, 200, {
      status: 'disconnected',
      ready: false,
      message: 'Die Server sind aktuell offline. Bitte versuche es später erneut.',
    });
  } finally {
    clearTimeout(timer);
  }
}
