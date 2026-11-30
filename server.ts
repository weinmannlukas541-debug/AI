import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const LOCAL_OLLAMA_URLS = Array.from(
  new Set([
    normalizeBaseUrl(process.env.OLLAMA_LOCAL_URL || 'http://localhost:11434', ['http:', 'https:']) ||
      'http://localhost:11434',
    'http://localhost:11434',
    'http://127.0.0.1:11434',
  ])
);

const NGROK_API_URLS = Array.from(
  new Set([
    normalizeBaseUrl(process.env.NGROK_API_URL || 'http://127.0.0.1:4040/api/tunnels', ['http:']) ||
      'http://127.0.0.1:4040/api/tunnels',
    'http://127.0.0.1:4040/api/tunnels',
    'http://localhost:4040/api/tunnels',
  ])
);

const PREFERRED_OLLAMA_MODEL = (process.env.OLLAMA_MODEL || '').trim();

const CONFIGURED_NGROK_TUNNEL_URL = isValidHttpsNgrokUrl(
  process.env.OLLAMA_TUNNEL_URL || 'https://primp-deflator-outsmart.ngrok-free.dev'
);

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

interface OllamaModelTag {
  name: string;
  size: number;
  modified_at?: string;
  details?: {
    family?: string;
    parameter_size?: string;
    quantization_level?: string;
  };
}

interface PublicModelInfo {
  name: string;
  size: number;
  modifiedAt: string;
  family?: string;
  parameterSize?: string;
}

interface NgrokTunnelEntry {
  public_url?: string;
  proto?: string;
  config?: {
    addr?: string;
  };
}

interface ConnectionSnapshot {
  status: 'connected' | 'connecting' | 'disconnected';
  ollamaReachable: boolean;
  tunnelActive: boolean;
  activeEndpoint: string | null;
  ngrokHttpsUrl: string | null;
  models: PublicModelInfo[];
  defaultModel: string | null;
  lastCheckedAt: number;
  message: string;
}

function normalizeBaseUrl(raw: string, allowedProtocols: string[]): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (!allowedProtocols.includes(parsed.protocol)) {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function isValidHttpsNgrokUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' || !parsed.hostname) {
      return null;
    }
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

class OllamaTunnelManager {
  private snapshot: ConnectionSnapshot = {
    status: 'connecting',
    ollamaReachable: false,
    tunnelActive: false,
    activeEndpoint: null,
    ngrokHttpsUrl: null,
    models: [],
    defaultModel: null,
    lastCheckedAt: 0,
    message: 'Verbindung zu Ollama wird hergestellt…',
  };

  private refreshInFlight: Promise<ConnectionSnapshot> | null = null;
  private pollInterval: ReturnType<typeof setInterval> | null = null;

  startPolling(): void {
    void this.refresh(true);
    if (!this.pollInterval) {
      this.pollInterval = setInterval(() => {
        void this.refresh(true);
      }, 15000);
      this.pollInterval.unref();
    }
  }

  async getSnapshot(forceRefresh = false): Promise<ConnectionSnapshot> {
    const ageMs = Date.now() - this.snapshot.lastCheckedAt;
    if (!forceRefresh && ageMs < 3000 && this.snapshot.lastCheckedAt > 0) {
      return this.snapshot;
    }
    return this.refresh(forceRefresh);
  }

  private async refresh(force = false): Promise<ConnectionSnapshot> {
    if (this.refreshInFlight && !force) {
      return this.refreshInFlight;
    }
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    this.refreshInFlight = this.performDetection().finally(() => {
      this.refreshInFlight = null;
    });

    return this.refreshInFlight;
  }

  private async detectNgrokHttpsTunnel(): Promise<string | null> {
    for (const apiUrl of NGROK_API_URLS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1400);

      try {
        const response = await fetch(apiUrl, {
          method: 'GET',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });

        if (!response.ok) {
          continue;
        }

        const payload = (await response.json()) as { tunnels?: NgrokTunnelEntry[] };
        const tunnels = Array.isArray(payload?.tunnels) ? payload.tunnels : [];

        const httpsTunnels = tunnels.filter(
          (t) =>
            t.proto === 'https' &&
            typeof t.public_url === 'string' &&
            t.public_url.startsWith('https://')
        );

        const ollamaSpecific = httpsTunnels.find(
          (t) =>
            typeof t.config?.addr === 'string' &&
            (t.config.addr.includes('11434') || t.config.addr.includes('localhost:11434'))
        );

        const chosen = ollamaSpecific || httpsTunnels[0];
        if (!chosen?.public_url) {
          continue;
        }

        const validated = isValidHttpsNgrokUrl(chosen.public_url);
        if (validated) {
          return validated;
        }
      } catch {
        // Try next local ngrok API address
      } finally {
        clearTimeout(timer);
      }
    }

    return null;
  }

  private async probeOllama(baseUrl: string): Promise<PublicModelInfo[] | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2400);

    try {
      const response = await fetch(`${baseUrl}/api/tags`, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as { models?: OllamaModelTag[] };
      const rawModels = Array.isArray(data?.models) ? data.models : [];

      return rawModels
        .filter((m) => typeof m?.name === 'string' && m.name.trim().length > 0)
        .map((m) => ({
          name: m.name,
          size: typeof m.size === 'number' ? m.size : 0,
          modifiedAt: typeof m.modified_at === 'string' ? m.modified_at : '',
          family: m.details?.family,
          parameterSize: m.details?.parameter_size,
        }));
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async performDetection(): Promise<ConnectionSnapshot> {
    const previousNgrok = this.snapshot.ngrokHttpsUrl;
    const detectedNgrokUrl = await this.detectNgrokHttpsTunnel();

    if (detectedNgrokUrl !== previousNgrok) {
      if (detectedNgrokUrl) {
        console.info('[Lui-1] Aktiver HTTPS-Tunnel über lokale ngrok-API erkannt.');
      } else if (previousNgrok) {
        console.info('[Lui-1] Lokaler ngrok-Tunnel wurde getrennt.');
      }
    }

    // Priority:
    // 1. Auto-detected local ngrok API tunnel (http://127.0.0.1:4040/api/tunnels)
    // 2. Configured ngrok HTTPS tunnel (OLLAMA_TUNNEL_URL / primp-deflator-outsmart.ngrok-free.dev)
    // 3. Local Ollama fallback (http://localhost:11434 / http://127.0.0.1:11434)
    let activeEndpoint: string | null = null;
    let models: PublicModelInfo[] | null = null;

    const tunnelCandidates = Array.from(
      new Set(
        [detectedNgrokUrl, CONFIGURED_NGROK_TUNNEL_URL].filter(
          (url): url is string => Boolean(url)
        )
      )
    );

    for (const tunnelUrl of tunnelCandidates) {
      models = await this.probeOllama(tunnelUrl);
      if (models !== null) {
        activeEndpoint = tunnelUrl;
        break;
      }
    }

    if (models === null) {
      for (const localUrl of LOCAL_OLLAMA_URLS) {
        models = await this.probeOllama(localUrl);
        if (models !== null) {
          activeEndpoint = localUrl;
          break;
        }
      }
    }

    const ollamaReachable = models !== null && activeEndpoint !== null;
    const safeModels = models || [];
    const matchedPreferred =
      PREFERRED_OLLAMA_MODEL && safeModels.some((m) => m.name === PREFERRED_OLLAMA_MODEL)
        ? PREFERRED_OLLAMA_MODEL
        : null;
    const defaultModel = matchedPreferred || (safeModels.length > 0 ? safeModels[0].name : null);
    const isReady = ollamaReachable && defaultModel !== null;

    let message = '';
    if (isReady) {
      message = 'Lui-1 ist verbunden und bereit.';
    } else {
      message = 'Die Server sind aktuell offline. Bitte versuche es später erneut.';
    }

    this.snapshot = {
      status: isReady ? 'connected' : 'disconnected',
      ollamaReachable: isReady,
      tunnelActive: Boolean(detectedNgrokUrl || (activeEndpoint && activeEndpoint.startsWith('https://'))),
      activeEndpoint,
      ngrokHttpsUrl: detectedNgrokUrl || CONFIGURED_NGROK_TUNNEL_URL,
      models: safeModels,
      defaultModel,
      lastCheckedAt: Date.now(),
      message,
    };

    return this.snapshot;
  }
}

// Sliding-window rate limiter ("Zugriffsbremse") without external dependencies
interface RateBucket {
  timestamps: number[];
  activeStreams: number;
}

class AccessThrottle {
  private buckets = new Map<string, RateBucket>();

  constructor() {
    const cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [key, bucket] of this.buckets.entries()) {
        bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < 60_000);
        if (bucket.timestamps.length === 0 && bucket.activeStreams <= 0) {
          this.buckets.delete(key);
        }
      }
    }, 60_000);
    cleanupTimer.unref();
  }

  getClientIp(req: Request): string {
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  checkRateLimit(ip: string, maxRequestsPerMinute: number): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    const bucket = this.buckets.get(ip) || { timestamps: [], activeStreams: 0 };
    bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < 60_000);

    if (bucket.timestamps.length >= maxRequestsPerMinute) {
      const oldest = bucket.timestamps[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((60_000 - (now - oldest)) / 1000));
      this.buckets.set(ip, bucket);
      return { allowed: false, retryAfterSec };
    }

    bucket.timestamps.push(now);
    this.buckets.set(ip, bucket);
    return { allowed: true, retryAfterSec: 0 };
  }

  acquireStreamSlot(ip: string, maxConcurrent: number): boolean {
    const bucket = this.buckets.get(ip) || { timestamps: [], activeStreams: 0 };
    if (bucket.activeStreams >= maxConcurrent) {
      return false;
    }
    bucket.activeStreams += 1;
    this.buckets.set(ip, bucket);
    return true;
  }

  releaseStreamSlot(ip: string): void {
    const bucket = this.buckets.get(ip);
    if (!bucket) return;
    bucket.activeStreams = Math.max(0, bucket.activeStreams - 1);
  }
}

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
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

  const sanitizedMessages: IncomingChatMessage[] = [];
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
    sanitizedMessages.push({
      role: msg.role,
      content: msg.content,
    });
  }

  return {
    ok: true,
    messages: sanitizedMessages,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  const tunnelManager = new OllamaTunnelManager();
  const throttle = new AccessThrottle();

  tunnelManager.startPolling();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers (iframe-compatible for AI Studio preview, strict content/referrer hygiene)
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', express.json({ limit: '256kb' }));

  // General API rate limit (90 req/min per IP)
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const ip = throttle.getClientIp(req);
    const check = throttle.checkRateLimit(`api:${ip}`, 90);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSec));
      res.status(429).json({
        error: 'Zu viele Anfragen in kurzer Zeit. Bitte warte einen Moment und versuche es erneut.',
      });
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Returns sanitized public status without exposing internal tunnel URLs, Ollama, or model names
  app.get('/api/status', async (req: Request, res: Response) => {
    const force = req.query.refresh === '1';
    const snap = await tunnelManager.getSnapshot(force);
    res.json({
      status: snap.status,
      ready: snap.ollamaReachable && Boolean(snap.defaultModel),
      message: snap.message,
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const ip = throttle.getClientIp(req);

    // Stricter chat rate limit: max 20 messages/minute + max 2 concurrent streams per IP
    const chatRate = throttle.checkRateLimit(`chat:${ip}`, 20);
    if (!chatRate.allowed) {
      res.setHeader('Retry-After', String(chatRate.retryAfterSec));
      res.status(429).json({
        error: 'Zugriffs-Bremse aktiv: Bitte warte kurz, bevor du weitere Nachrichten sendest.',
      });
      return;
    }

    const validation = validateChatPayload(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const snap = await tunnelManager.getSnapshot(false);
    const endpoint = snap.activeEndpoint;
    const activeModel = snap.defaultModel;
    if (!snap.ollamaReachable || !endpoint || !activeModel) {
      res.status(503).json({
        error: 'Die Server sind aktuell offline. Bitte versuche es später erneut.',
      });
      return;
    }

    if (!throttle.acquireStreamSlot(ip, 2)) {
      res.status(429).json({
        error: 'Es laufen bereits zu viele parallele Antworten. Bitte warte kurz.',
      });
      return;
    }

    const upstreamController = new AbortController();
    let clientClosed = false;

    req.on('close', () => {
      clientClosed = true;
      upstreamController.abort();
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const ollamaResponse = await fetch(`${endpoint}/api/chat`, {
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
        if (done) {
          break;
        }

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
            // Ignore partial JSON chunk until next line completes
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
          // Trigger background refresh in case tunnel changed or Ollama restarted
          void tunnelManager.getSnapshot(true);
          sendEvent({
            error:
              'Die Verbindung zum Server wurde während der Antwort unterbrochen. Bitte versuche es erneut.',
          });
        }
        if (!res.writableEnded) {
          res.end();
        }
      }
    } finally {
      throttle.releaseStreamSlot(ip);
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    } else {
      app.get('*', (_req: Request, res: Response) => {
        res.status(500).send('Build-Verzeichnis (dist/) fehlt. Bitte zuerst „npm run build“ ausführen.');
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`[Lui-1] Server läuft auf http://localhost:${PORT}`);
  });
}

void startServer();
