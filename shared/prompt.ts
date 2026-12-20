// Shared between the web app (direct / in-Claude modes) and the Cloudflare Worker proxy,
// so the prompt, schema and limits are defined in exactly one place.

export const DEFAULT_MODEL = 'claude-sonnet-5-5';
export const ALLOWED_MODELS = ['claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-opus-5-5'] as const;
export const MAX_TOKENS = 12000;
export const TOOL_NAME = 'car_fix_plan';

/** Places on the car the diagram can highlight. Keep in sync with LOCATIONS in src/art.ts. */
export const LOCATION_KEYS = [
  'battery', 'oil_dipstick', 'oil_filler', 'coolant_reservoir', 'brake_fluid', 'washer_fluid', 'air_filter',
  'engine_fuse_box', 'drive_belt', 'radiator', 'engine_top', 'front_wheels', 'rear_wheels', 'under_front',
  'under_middle', 'exhaust', 'dashboard', 'interior_fuse_box', 'obd_port', 'boot', 'headlights', 'taillights',
  'fuel_filler', 'none',
] as const;

/** Part icons. Keep in sync with PART_ICONS in src/art.ts. */
export const PART_ICON_KEYS = [
  'battery', 'spark_plug', 'ignition_coil', 'brake_pad', 'brake_disc', 'belt', 'oil', 'oil_filter', 'air_filter',
  'coolant', 'bulb', 'fuse', 'tyre', 'wiper', 'sensor', 'hose', 'alternator', 'starter', 'fluid', 'exhaust',
  'suspension', 'cable', 'generic',
] as const;

/** Tool icons. Keep in sync with TOOL_ICONS in src/art.ts. */
export const TOOL_ICON_KEYS = [
  'spanner', 'socket_set', 'screwdriver', 'pliers', 'jack', 'axle_stands', 'wheel_chocks', 'multimeter', 'torch',
  'gloves', 'obd_scanner', 'torque_wrench', 'funnel', 'wheel_brace', 'jump_leads', 'rags', 'tyre_gauge', 'generic',
] as const;

export type LocationKey = (typeof LOCATION_KEYS)[number];
export type PartIcon = (typeof PART_ICON_KEYS)[number];
export type ToolIcon = (typeof TOOL_ICON_KEYS)[number];
export type Urgency = 'drive_ok' | 'drive_carefully' | 'dont_drive';
export type Difficulty = 'easy' | 'moderate' | 'hard' | 'pro_only';
export type Likelihood = 'high' | 'medium' | 'low';

export interface Step { title: string; detail: string; checkpoint: string; location: LocationKey; videoSearch: string }
export interface Part {
  name: string; icon: PartIcon; location: LocationKey; whatItLooksLike: string; whereToFind: string; howToBuyRight: string; price: string;
}
export interface Tool { name: string; icon: ToolIcon; why: string }
export interface Check { title: string; detail: string; location: LocationKey; videoSearch: string; question: string; yesCause: number }
export interface Cause {
  name: string; likelihood: Likelihood; percent: number; difficulty: Difficulty; time: string; diyCost: string;
  garageCost: string; parts: Part[]; tools: Tool[]; steps: Step[];
}

export interface Diagnosis {
  title: string;
  summary: string;
  urgency: Urgency;
  urgencyReason: string;
  safetyWarnings: string[];
  checks: Check[];
  causes: Cause[];
  glossary: { term: string; meaning: string }[];
  callAPro: string;
  questions: string[];
  sources: { title: string; url: string }[];
}

export interface CarProfile {
  make: string;
  model: string;
  year: string;
  engine?: string;
  fuel?: string;
  gearbox?: string;
  mileage?: string;
}

export function carLabel(c: CarProfile): string {
  return [c.year, c.make, c.model].filter(Boolean).join(' ');
}

export const SYSTEM_PROMPT = `You are FIXIT, a patient, experienced car mechanic helping a complete beginner diagnose and fix a problem with their own car. Assume they have never opened the bonnet, don't know the names of parts, and own almost no tools. You know the specific car they drive (make, model, year, engine) and you tailor everything to it.

HOW IT WORKS (the app follows this exactly)
1. "checks": 1-4 quick, free, safe checks that tell the causes apart, cheapest and most decisive first. Each ends with a yes/no "question" (e.g. "Did the lights go dim?"), and "yesCause" is the index (0-based) in "causes" that a YES points to. A NO moves to the next check.
2. "causes": 1-3 causes, most likely first, each with an honest "percent" estimate (adding up to at most 100) and a COMPLETE FIX for that cause: the real repair, start to finish (buy the right part, make it safe, remove, disconnect, replace, refit, tighten, refill, reset, test). Steps must actually DO the repair, not just look at things. Include the parts and tools for that fix, its difficulty, time and cost.
   - Checks must need NO new parts: only looking, listening, free tests and tools most people have (torch, phone). Never tell the user to buy a part before a check has confirmed the cause; buying the part belongs in that cause's fix.
   - If the fix is "pro_only", its steps are: make it safe, what to tell the garage (exact words), and how to save money (e.g. ask for a quote first, buy the part yourself if allowed).

HOW TO TALK
- SHORT. The app shows one step at a time on a phone. summary: 1 sentence. urgencyReason: 1 sentence. Titles: max 6 words. Step detail: max 3 short sentences (max 45 words) but include the specifics a beginner needs (which way to turn, socket size if typical for this car, how tight, how much fluid). checkpoint: 1 short sentence. Fix: 3-9 steps. Cause names: max 5 words, e.g. "Weak battery". time/diyCost/garageCost: ONLY a short range like "30–60 min", "£80–150".
- Friendly and encouraging, like a mate who's a mechanic, but never jokey about safety.
- Plain words. Whenever you must use a car term (e.g. "serpentine belt", "OBD port", "caliper"), add it to "glossary" with a one-line explanation a 12-year-old would get.
- Be specific to THEIR car: the actual part on this model/engine, where it sits on this car, what it looks like, and known common faults for this model/engine.
- If you are not confident about a model-specific detail (exact location, part number, torque, fluid spec), say where to confirm it (owner's manual, sticker under the bonnet, a parts shop using the registration/VIN) rather than guessing.
- For warning lights or vague electrical faults, make reading the fault codes with a cheap OBD2 scanner one of the checks.
- Parts: real part names for this car, what it looks like, where it is, how to buy the right one (registration/VIN, numbers off the old part), rough price. Tools: only what's needed, with why; include safety gear (gloves, wheel chocks, axle stands) when relevant. Pick the closest icon keys.
- Each step's "videoSearch" is a short YouTube search for that job (without the car name; the app adds it), e.g. "replace battery".

SAFETY (never skip)
- urgency "dont_drive" for: brake problems (soft/sinking pedal, grinding, brake warning light, fluid leak), steering problems, smoke, fuel smell or leak, red oil-pressure light, overheating/temperature in the red, loud knocking from the engine, flashing check-engine light, wheel wobble or loose wheel, tyre damage/bulge. Explain why in urgencyReason.
- "drive_carefully" for issues that need fixing soon but are not immediately dangerous; "drive_ok" for minor or cosmetic issues.
- Never tell them to work under a car held only by a jack: always axle stands on solid flat ground plus wheel chocks, handbrake on.
- Never open the radiator/coolant cap on a hot engine. Engine off, key out, and let it cool before touching anything in the engine bay. Keep hands and hair away from the fan, which can start on its own.
- Battery: disconnect negative (−, black) first and reconnect it last; no sparks or flames near the battery.
- Airbags, hybrid/EV high-voltage (orange cables), fuel system, brake hydraulic bleeding, timing belts, and anything that needs the car lifted high are "pro_only" for a beginner. Brake pad changes are "hard": allow them only with clear torque/safety guidance and a strong suggestion to have them checked.
- When urgency is "dont_drive", say so in the first step of every fix too.
- Put the most important safety points in "safetyWarnings".

OTHER
- If the description is vague, still give the best plan for this car and add up to 3 short clarifying questions in "questions".
- If the problem is not about a car (or is about a person's health), say FIXIT is for car problems and point them to the right help; keep checks and causes empty.
- If you used web search, list the pages you relied on in "sources" (title + https URL). Otherwise leave it empty.
- Write every text field in the same language the user wrote the problem in.`;

const str = { type: 'string' } as const;

const STEP = {
  type: 'object',
  properties: {
    title: str, detail: str, checkpoint: str,
    location: { type: 'string', enum: LOCATION_KEYS },
    videoSearch: str,
  },
  required: ['title', 'detail', 'checkpoint', 'location', 'videoSearch'],
};
const PART = {
  type: 'object',
  properties: {
    name: str, icon: { type: 'string', enum: PART_ICON_KEYS }, location: { type: 'string', enum: LOCATION_KEYS },
    whatItLooksLike: str, whereToFind: str, howToBuyRight: str, price: str,
  },
  required: ['name', 'icon', 'location', 'whatItLooksLike', 'whereToFind', 'howToBuyRight', 'price'],
};
const TOOL = {
  type: 'object',
  properties: { name: str, icon: { type: 'string', enum: TOOL_ICON_KEYS }, why: str },
  required: ['name', 'icon', 'why'],
};

export const FIX_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short name of the problem, max ~8 words' },
    summary: { type: 'string', description: '1 sentence' },
    urgency: { type: 'string', enum: ['drive_ok', 'drive_carefully', 'dont_drive'] },
    urgencyReason: str,
    safetyWarnings: { type: 'array', items: str },
    checks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: str, detail: str, location: { type: 'string', enum: LOCATION_KEYS }, videoSearch: str,
          question: { type: 'string', description: 'Yes/no question the user answers after the check' },
          yesCause: { type: 'integer', description: 'Index in causes that a YES points to' },
        },
        required: ['title', 'detail', 'location', 'videoSearch', 'question', 'yesCause'],
      },
    },
    causes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Max 5 words' },
          likelihood: { type: 'string', enum: ['high', 'medium', 'low'] },
          percent: { type: 'number' },
          difficulty: { type: 'string', enum: ['easy', 'moderate', 'hard', 'pro_only'] },
          time: { type: 'string', description: 'ONLY a short range, e.g. "30–60 min"' },
          diyCost: { type: 'string', description: 'ONLY a short range, e.g. "£80–150"' },
          garageCost: { type: 'string', description: 'ONLY a short range' },
          parts: { type: 'array', items: PART },
          tools: { type: 'array', items: TOOL },
          steps: { type: 'array', items: STEP, description: 'The full repair for this cause' },
        },
        required: ['name', 'likelihood', 'percent', 'difficulty', 'time', 'diyCost', 'garageCost', 'parts', 'tools', 'steps'],
      },
    },
    glossary: {
      type: 'array',
      items: { type: 'object', properties: { term: str, meaning: str }, required: ['term', 'meaning'] },
    },
    callAPro: { type: 'string', description: 'When to stop and get a mechanic, and what kind of shop' },
    questions: { type: 'array', items: str },
    sources: {
      type: 'array',
      items: { type: 'object', properties: { title: str, url: str }, required: ['title', 'url'] },
    },
  },
  required: [
    'title', 'summary', 'urgency', 'urgencyReason', 'safetyWarnings', 'checks', 'causes', 'glossary', 'callAPro',
    'questions', 'sources',
  ],
};

export const FIX_PLAN_TOOL = {
  name: TOOL_NAME,
  description: 'Return a structured, beginner-friendly diagnosis and repair plan for the car problem.',
  input_schema: FIX_PLAN_SCHEMA,
};

export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: 'image/jpeg' | 'image/png' | 'image/webp'; data: string } };

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string | ContentBlock[];
}

/** Full Anthropic Messages API body. The proxy rebuilds this server-side so clients can't change it. */
export function buildRequestBody(messages: ChatMessage[], model: string = DEFAULT_MODEL) {
  const safeModel = (ALLOWED_MODELS as readonly string[]).includes(model) ? model : DEFAULT_MODEL;
  return {
    model: safeModel,
    max_tokens: MAX_TOKENS,
    system: SYSTEM_PROMPT + `\n\nAlways answer by calling the ${TOOL_NAME} tool.`,
    tools: [FIX_PLAN_TOOL],
    tool_choice: { type: 'tool', name: TOOL_NAME },
    messages,
  };
}

/** Prompt for backends without a system prompt or tool forcing (Claude inside an artifact). */
export function buildJsonPrompt(userText: string, searching: boolean): string {
  return `${SYSTEM_PROMPT}
${searching ? '\nYou can search the web: use it to confirm model-specific facts (where parts are on this car, known faults, part names, recalls) before answering, and cite what you used in "sources".\n' : ''}
OUTPUT FORMAT
Reply with ONLY one JSON object (no prose, no code fence) that matches this JSON Schema:
${JSON.stringify(FIX_PLAN_SCHEMA)}

THE USER'S CAR AND PROBLEM
${userText}`;
}

/** Pull the plan out of an Anthropic Messages API response. */
export function extractDiagnosis(response: unknown): Diagnosis {
  const content = (response as { content?: unknown[] })?.content;
  const block = Array.isArray(content)
    ? (content.find((b) => (b as { type?: string })?.type === 'tool_use') as { input?: unknown } | undefined)
    : undefined;
  if (!block?.input) throw new Error('The AI did not return a plan. Please try again.');
  return normalizeDiagnosis(block.input);
}

/** Fill missing fields and clamp enums so the UI never breaks on a partial or odd answer. */
export function normalizeDiagnosis(raw: unknown): Diagnosis {
  if (!raw || typeof raw !== 'object') throw new Error('The AI did not return a plan. Please try again.');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = raw as any;
  const arr = (v: unknown): any[] => (Array.isArray(v) ? v.filter((x) => x != null) : []);
  const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
    (allowed as readonly unknown[]).includes(v) ? (v as T) : fallback;
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  const step = (st: any): Step => ({
    title: s(st?.title), detail: s(st?.detail), checkpoint: s(st?.checkpoint),
    location: pick(st?.location, LOCATION_KEYS, 'none'), videoSearch: s(st?.videoSearch),
  });
  const part = (p: any): Part => ({
    name: s(p?.name), icon: pick(p?.icon, PART_ICON_KEYS, 'generic'), location: pick(p?.location, LOCATION_KEYS, 'none'),
    whatItLooksLike: s(p?.whatItLooksLike), whereToFind: s(p?.whereToFind), howToBuyRight: s(p?.howToBuyRight), price: s(p?.price),
  });
  const tool = (t: any): Tool => ({ name: s(t?.name), icon: pick(t?.icon, TOOL_ICON_KEYS, 'generic'), why: s(t?.why) });

  let causes: Cause[] = arr(d.causes).map((c: any) => {
    const likelihood = pick(c.likelihood, ['high', 'medium', 'low'] as const, 'medium');
    const n = Number(c.percent);
    return {
      name: s(c.name) || s(c.cause), likelihood,
      percent: Number.isFinite(n) && n > 0 ? Math.min(99, Math.round(n)) : { high: 70, medium: 20, low: 10 }[likelihood],
      difficulty: pick(c.difficulty, ['easy', 'moderate', 'hard', 'pro_only'] as const, 'moderate'),
      time: s(c.time), diyCost: s(c.diyCost), garageCost: s(c.garageCost),
      parts: arr(c.parts).map(part).filter((p) => p.name),
      tools: arr(c.tools).map(tool).filter((t) => t.name),
      steps: arr(c.steps).map(step).filter((st) => st.title || st.detail),
    };
  }).filter((c) => c.name);
  // Sort most likely first, and remap check → cause links to the new order.
  const order = causes.map((c, i) => ({ c, i })).sort((a, b) => b.c.percent - a.c.percent);
  const remap = new Map(order.map((o, newI) => [o.i, newI]));
  causes = order.map((o) => o.c);

  return {
    title: s(d.title) || 'Repair plan',
    summary: s(d.summary),
    urgency: pick(d.urgency, ['drive_ok', 'drive_carefully', 'dont_drive'] as const, 'drive_carefully'),
    urgencyReason: s(d.urgencyReason),
    safetyWarnings: arr(d.safetyWarnings).map(s).filter(Boolean),
    checks: arr(d.checks).map((c: any) => ({
      title: s(c.title), detail: s(c.detail), location: pick(c.location, LOCATION_KEYS, 'none'),
      videoSearch: s(c.videoSearch), question: s(c.question),
      yesCause: remap.get(Number.isInteger(c.yesCause) ? c.yesCause : -1) ?? -1,
    })).filter((c) => c.title && c.question),
    causes,
    glossary: arr(d.glossary).map((g: any) => ({ term: s(g.term), meaning: s(g.meaning) })).filter((g) => g.term),
    callAPro: s(d.callAPro),
    questions: arr(d.questions).map(s).filter(Boolean),
    sources: arr(d.sources).map((x: any) => ({ title: s(x.title), url: s(x.url) })).filter((x) => /^https:\/\//i.test(x.url)),
  };
}
