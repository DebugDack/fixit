import {
  buildJsonPrompt, buildRequestBody, carLabel, extractDiagnosis, normalizeDiagnosis,
  type CarProfile, type ChatMessage, type ContentBlock, type Diagnosis,
} from '../shared/prompt';
import { dataUrlToBase64 } from './image';
import { getSettings } from './storage';

const PROXY_URL = (import.meta.env.VITE_PROXY_URL || '').trim();
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';

export type ApiMode = 'proxy' | 'claude' | 'direct' | 'none';

// ---- Claude-in-artifact backend: when FIXIT runs as a Claude artifact, it can ask Claude
// on the viewer's own plan, so no API key is needed. Absent everywhere else.
interface SampleError { code: string; message: string }
interface SampleFn {
  json<T = unknown>(
    input: string,
    opts?: { signal?: AbortSignal; images?: Blob[]; modelTier?: string; cache?: boolean; webSearch?: boolean },
  ): Promise<T>;
  limits(): Promise<{ images?: { maxCount: number }; webSearch?: unknown }>;
}
interface ClaudeHost { use(name: string): Promise<unknown> }

let sampleFn: SampleFn | null = null;
let sampleImages = false;
let sampleSearch = false;

/** Resolves once we know whether the in-Claude backend is available. */
export async function initBackend(): Promise<void> {
  const host = (window as unknown as { claude?: ClaudeHost }).claude;
  if (!host?.use || PROXY_URL) return;
  try {
    sampleFn = ((await host.use('sample')) as SampleFn | null) ?? null;
    if (sampleFn) {
      const lim = await sampleFn.limits().catch(() => null);
      sampleImages = !!lim?.images;
      sampleSearch = !!lim?.webSearch;
    }
  } catch {
    sampleFn = null;
  }
}

export function photosSupported(): boolean {
  return apiMode() !== 'claude' || sampleImages;
}

export function apiMode(): ApiMode {
  if (PROXY_URL) return 'proxy';
  if (sampleFn) return 'claude';
  return getSettings().apiKey ? 'direct' : 'none';
}

/** True when answers are checked against the web (slower, but more specific to the car). */
export function usesWebSearch(): boolean {
  return apiMode() === 'claude' && sampleSearch;
}

export interface PlanInput {
  problem: string;
  car: CarProfile;
  symptom?: string;
  image?: string;
  previous?: Diagnosis;
  doneSteps?: string[];
  chosenCause?: string;
  update?: string;
}

function buildText(input: PlanInput): string {
  const c = input.car;
  let text = `Car: ${carLabel(c)}`;
  if (c.engine) text += `, engine ${c.engine}`;
  if (c.fuel) text += `, ${c.fuel}`;
  if (c.gearbox) text += `, ${c.gearbox} gearbox`;
  if (c.mileage) text += `, mileage ${c.mileage}`;
  text += '\n';
  if (input.symptom) text += `Type of problem: ${input.symptom}\n`;
  text += `Problem in the owner's words: ${input.problem}`;
  if (input.image) text += '\n(A photo is attached: it may show the problem, a warning light, or the part.)';
  if (input.previous && input.update) {
    const prev = {
      title: input.previous.title,
      causes: input.previous.causes.map((c) => c.name),
      checks: input.previous.checks.map((c) => c.title),
    };
    text += `\n\nYour previous plan: ${JSON.stringify(prev)}`;
    if (input.chosenCause) text += `\nThe user was fixing: ${input.chosenCause}`;
    if (input.doneSteps?.length) text += `\nSteps the user has completed: ${input.doneSteps.join('; ')}`;
    text += `\n\nUpdate from the user: ${input.update}\n\nGive an updated plan that builds on what they've already tried and found. Don't repeat completed steps unless re-checking is genuinely needed.`;
  }
  return text;
}

function buildMessage(input: PlanInput): ChatMessage {
  const content: ContentBlock[] = [];
  if (input.image) {
    content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: dataUrlToBase64(input.image) } });
  }
  content.push({ type: 'text', text: buildText(input) });
  return { role: 'user', content };
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

async function requestViaClaude(input: PlanInput, signal?: AbortSignal): Promise<Diagnosis> {
  const withImage = !!input.image && sampleImages;
  const images = withImage ? [await dataUrlToBlob(input.image!)] : undefined;
  const text = buildText(withImage ? input : { ...input, image: undefined });
  try {
    const raw = await sampleFn!.json(buildJsonPrompt(text, sampleSearch), {
      signal, images, modelTier: 'default', cache: false, webSearch: sampleSearch || undefined,
    });
    return normalizeDiagnosis(raw);
  } catch (e) {
    const code = (e as SampleError)?.code;
    if (code === 'cancelled') throw Object.assign(new Error('Cancelled'), { name: 'AbortError' });
    if (!code) throw e;
    throw new Error(sampleErrorText(code));
  }
}

function sampleErrorText(code: string): string {
  switch (code) {
    case 'not_granted':
      return 'FIXIT needs permission to use Claude. Reload and choose Allow.';
    case 'rate_limited':
      return "You've hit a usage limit. Try again a bit later.";
    case 'refused':
      return "Claude couldn't help with that one. Try describing it differently.";
    case 'invalid_json':
    case 'empty_completion':
      return 'The answer came back garbled. Please try again.';
    case 'image_rejected':
      return "That photo couldn't be used. Try a JPG or PNG.";
    case 'session_expired':
      return 'Your Claude session expired. Sign in again.';
    case 'sampling_disabled':
      return 'Claude is not available on this account.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

export async function requestPlan(input: PlanInput, signal?: AbortSignal): Promise<Diagnosis> {
  if (apiMode() === 'claude') return requestViaClaude(input, signal);
  const message = buildMessage(input);
  const { apiKey, model } = getSettings();
  let res: Response;
  try {
    if (PROXY_URL) {
      res = await fetch(PROXY_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: [message], model }),
        signal,
      });
    } else if (apiKey) {
      res = await fetch(ANTHROPIC_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify(buildRequestBody([message], model)),
        signal,
      });
    } else {
      throw new Error('No API key set. Add one in Settings, or try the demo.');
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    if ((e as Error).message.startsWith('No API key')) throw e;
    throw new Error("Couldn't reach the server. Check your connection and try again.");
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new Error(friendlyError(res.status, data));
  return extractDiagnosis(data);
}

function friendlyError(status: number, data: unknown): string {
  const msg = (data as { error?: { message?: string } } | null)?.error?.message;
  switch (status) {
    case 401:
      return 'Your API key was rejected. Check it in Settings.';
    case 403:
      return msg || 'Access denied.';
    case 413:
      return 'That photo is too large. Try a smaller one.';
    case 429:
      return 'Too many requests right now. Wait a minute and try again.';
    case 529:
    case 503:
      return 'The AI service is busy. Try again in a moment.';
    default:
      return msg ? `Something went wrong: ${msg}` : `Something went wrong (error ${status}).`;
  }
}
