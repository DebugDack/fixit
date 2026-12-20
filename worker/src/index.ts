// FIXIT API proxy — Cloudflare Worker (free tier is enough to start).
// Keeps the Anthropic key on the server, pins the prompt/model/limits, and only accepts
// requests from your site. Deploy: see README "Release: hide the API key".
import { buildRequestBody, type ChatMessage } from '../../shared/prompt';

interface Env {
  ANTHROPIC_API_KEY: string; // secret: wrangler secret put ANTHROPIC_API_KEY
  ALLOWED_ORIGINS: string; // comma-separated, e.g. "https://debugdack.github.io,http://localhost:5173"
}

const MAX_TEXT_CHARS = 12_000;
const MAX_IMAGE_B64_CHARS = 2_000_000; // ~1.5 MB image

function cors(origin: string): Record<string, string> {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'origin',
  };
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json' } });
}

function err(message: string, status: number, headers: Record<string, string>): Response {
  return json({ error: { message } }, status, headers);
}

/** Only allow the single-user-message shape the app sends: optional image + text. */
function validate(messages: unknown): ChatMessage[] | string {
  if (!Array.isArray(messages) || messages.length !== 1) return 'Expected exactly one message.';
  const m = messages[0] as ChatMessage;
  if (m?.role !== 'user' || !Array.isArray(m.content) || m.content.length < 1 || m.content.length > 2) return 'Invalid message.';
  let text = 0;
  let images = 0;
  for (const block of m.content) {
    if (block.type === 'text' && typeof block.text === 'string') text += block.text.length;
    else if (
      block.type === 'image' && block.source?.type === 'base64' &&
      ['image/jpeg', 'image/png', 'image/webp'].includes(block.source.media_type) &&
      typeof block.source.data === 'string'
    ) {
      images++;
      if (block.source.data.length > MAX_IMAGE_B64_CHARS) return 'Image too large.';
    } else return 'Invalid content.';
  }
  if (text === 0 || text > MAX_TEXT_CHARS) return 'Text missing or too long.';
  if (images > 1) return 'Only one image allowed.';
  return [{ role: 'user', content: m.content }];
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
    if (!allowed.includes(origin)) return new Response('Forbidden', { status: 403 });
    const headers = cors(origin);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return err('Method not allowed.', 405, headers);

    const len = Number(request.headers.get('content-length') ?? 0);
    if (len > MAX_IMAGE_B64_CHARS + MAX_TEXT_CHARS + 10_000) return err('Request too large.', 413, headers);

    let body: { messages?: unknown; model?: string };
    try {
      body = await request.json();
    } catch {
      return err('Invalid JSON.', 400, headers);
    }
    const messages = validate(body.messages);
    if (typeof messages === 'string') return err(messages, 400, headers);

    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(buildRequestBody(messages, body.model)),
    });

    // Pass status and body through; the app turns errors into friendly messages.
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { ...headers, 'content-type': 'application/json' },
    });
  },
};
