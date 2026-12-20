import { ALLOWED_MODELS, carLabel, type CarProfile, type Diagnosis, type LocationKey } from '../shared/prompt';
import { apiMode, initBackend, photosSupported, requestPlan, usesWebSearch, type PlanInput } from './api';
import { carDiagram, locationLabel, partIcon, toolIcon } from './art';
import { DEMO_CAR, DEMO_DIAGNOSIS, DEMO_PROBLEM } from './demo';
import { fileToDataUrl } from './image';
import {
  activeCar, clearAll, deleteCar, deleteSession, getCars, getSession, getSettings, listSessions, newId, saveCar,
  saveSession, saveSettings, setActiveCar, type SavedCar, type Session,
} from './storage';

const app = document.getElementById('app')!;

const SYMPTOMS = ["Won't start", 'Warning light', 'Weird noise', 'Leaking', 'Smoke or smell', 'Brakes', 'Shaking', 'Other'];
const EXAMPLES = [
  'It makes a clicking sound when I turn the key and nothing happens.',
  'An orange engine light came on this morning. The car drives normally.',
  'There is a squealing noise from the front when I start it on cold mornings.',
  'The steering wheel shakes when I drive faster than 90 km/h.',
  "There's a small puddle under the front of the car after it's been parked overnight.",
  'The brakes make a grinding noise when I stop.',
];
const MAKES = [
  'Audi', 'BMW', 'BYD', 'Citroën', 'Dacia', 'Fiat', 'Ford', 'Honda', 'Hyundai', 'Jaguar', 'Jeep', 'Kia', 'Land Rover',
  'Lexus', 'Mazda', 'Mercedes-Benz', 'MG', 'Mini', 'Mitsubishi', 'Nissan', 'Opel', 'Peugeot', 'Polestar', 'Porsche',
  'Renault', 'Seat', 'Škoda', 'Subaru', 'Suzuki', 'Tesla', 'Toyota', 'Vauxhall', 'Volkswagen', 'Volvo',
];
const FUELS = ['Petrol', 'Diesel', 'Hybrid', 'Plug-in hybrid', 'Electric', 'Other'];
const DIFFICULTY_LABEL: Record<string, string> = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard', pro_only: 'Mechanic job' };
const URGENCY: Record<string, { label: string; cls: string }> = {
  dont_drive: { label: "Don't drive it", cls: 'stop' },
  drive_carefully: { label: 'Drive carefully, fix soon', cls: 'caution' },
  drive_ok: { label: 'Safe to drive for now', cls: 'ok' },
};
const HINTS = ['Reading your description…', 'Thinking about your car…', 'Checking what usually fails on this model…', 'Checking safety…', 'Finding the parts…', 'Writing beginner-friendly steps…'];

const draft = { problem: '', symptom: '', image: '' };
let busy = false;
let abort: AbortController | null = null;

// ---------- helpers ----------

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function go(hash: string): void {
  if ((location.hash || '#') === hash) render();
  else location.hash = hash;
}

function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(ts).toLocaleDateString();
}

function toast(msg: string): void {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

function setView(html: string): void {
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

const yt = (car: CarProfile, q: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${carLabel(car)} ${q}`)}`;
const photos = (car: CarProfile, q: string) =>
  `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${carLabel(car)} ${car.engine ?? ''} ${q}`.replace(/\s+/g, ' '))}`;
const ext = (href: string, label: string, cls = 'ext') =>
  `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;

/** Keep only the first range/amount from a wordy answer, e.g. "1-3 hours for the checks…" → "1–3 hours". */
function short(text: string): string {
  const t = text.trim();
  if (t.length <= 16) return t;
  const m = t.match(/(?:[£$€]\s?)?\d[\d\s.,]*(?:\s?(?:[–-]|to)\s?(?:[£$€]\s?)?\d[\d\s.,]*)?\s?(?:kr|nok|sek|dkk|eur|usd|gbp|€|£|\$|hours?|hrs?|h|minutes?|mins?|min)?\b/i);
  if (!m) return t.split(/\s+/)[0];
  return m[0].replace(/\s?-\s?(?=[£$€]?\s?\d)/, '–').trim();
}

// ---------- views ----------

function carForm(car?: SavedCar): string {
  const c = car ?? ({} as Partial<SavedCar>);
  return `<form id="car" class="card stack" autocomplete="off" data-id="${esc(c.id ?? '')}">
    <div class="grid2">
      <label class="field wide">Make<input id="c-make" list="makes" required placeholder="e.g. Volkswagen" value="${esc(c.make)}" /></label>
      <label class="field">Model<input id="c-model" required placeholder="e.g. Golf" value="${esc(c.model)}" /></label>
      <label class="field">Year<input id="c-year" inputmode="numeric" maxlength="4" required placeholder="2014" value="${esc(c.year)}" /></label>
    </div>
    <details${c.engine || c.fuel ? ' open' : ''}>
      <summary class="muted small">Engine, fuel, gearbox (optional, better answers)</summary>
      <div class="grid2" style="margin-top:10px">
        <label class="field">Engine<input id="c-engine" placeholder="e.g. 1.6 TDI" value="${esc(c.engine)}" /></label>
        <label class="field">Fuel<select id="c-fuel"><option value="">Not sure</option>${FUELS.map((f) => `<option${c.fuel === f ? ' selected' : ''}>${f}</option>`).join('')}</select></label>
        <label class="field">Gearbox<select id="c-gearbox"><option value="">Not sure</option>${['Manual', 'Automatic'].map((g) => `<option${c.gearbox === g ? ' selected' : ''}>${g}</option>`).join('')}</select></label>
        <label class="field">Mileage<input id="c-mileage" placeholder="145 000 km" value="${esc(c.mileage)}" /></label>
      </div>
    </details>
    <datalist id="makes">${MAKES.map((m) => `<option value="${m}">`).join('')}</datalist>
    <button class="btn primary big" type="submit">${car ? 'Save car' : "Let's go →"}</button>
  </form>`;
}

function homeView(): string {
  const car = activeCar();
  if (!car) {
    return `<section class="hero">
      <div class="hero-ico">${toolIcon('spanner')}</div>
      <h1>Fix your car yourself.</h1>
      <p class="lead">No experience needed. Let's start with your car.</p>
    </section>
    ${carForm()}
    <p class="center"><button class="btn ghost" data-action="demo">See an example first</button></p>`;
  }
  const mode = apiMode();
  const recent = listSessions().filter((s) => carLabel(s.car) === carLabel(car)).slice(0, 3);
  return `
  <a class="card car-card" href="#garage">
    <span class="car-ico">${partIcon('tyre')}</span>
    <span class="grow"><span class="strong">${esc(carLabel(car))}</span><span class="muted small block">${esc([car.engine, car.fuel, car.gearbox].filter(Boolean).join(' · ') || 'Tap to change')}</span></span>
    
  </a>

  ${mode === 'none' ? `<div class="card notice">
    <p><strong>One more step.</strong> Add an Anthropic API key in Settings to get real diagnoses, or look at an example.</p>
    <div class="row"><button class="btn ghost" data-action="demo">See example</button><a class="btn ghost" href="#prefs">Settings</a></div>
  </div>` : ''}

  <form id="ask" class="stack" autocomplete="off">
    <h1>What's wrong with it?</h1>
    <div class="chips" role="group" aria-label="Type of problem">
      ${SYMPTOMS.map((a) => `<button type="button" class="chip${draft.symptom === a ? ' on' : ''}" data-symptom="${esc(a)}" aria-pressed="${draft.symptom === a}">${esc(a)}</button>`).join('')}
    </div>
    <label class="sr-only" for="problem">Describe the problem</label>
    <textarea id="problem" rows="5" maxlength="4000" placeholder="Tell me like you'd tell a friend.\n\ne.g. ${esc(EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)])}">${esc(draft.problem)}</textarea>
    ${photosSupported() ? `<div class="photo-row">
      <label class="btn ghost">
        <input type="file" id="photo" accept="image/*" hidden />
        ${partIcon('generic')} ${draft.image ? 'Change photo' : 'Add a photo'}
      </label>
      ${draft.image ? `<div class="thumb"><img src="${draft.image}" alt="Your photo" /><button type="button" class="x" data-action="remove-photo" aria-label="Remove photo">×</button></div>` : '<span class="muted small">optional</span>'}
    </div>` : ''}
    <button class="btn primary big" type="submit"${busy ? ' disabled' : ''}>Diagnose my ${esc(car.make)}</button>
  </form>

  ${recent.length ? `<section class="stack recent">
    <div class="section-head"><h2>Recent</h2><a href="#history">All</a></div>
    ${recent.map(sessionRow).join('')}
  </section>` : ''}`;
}

function garageView(): string {
  const { cars } = getCars();
  const act = activeCar();
  const editing = location.hash === '#garage-new' ? undefined : act;
  return `<a class="back" href="#">← Back</a>
  <h1>My cars</h1>
  ${cars.length ? `<div class="stack">${cars.map((c) => `
    <div class="card car-row${c.id === act?.id ? ' active' : ''}">
      <button class="grow plain" data-action="pick-car" data-id="${esc(c.id)}"><span class="strong">${esc(carLabel(c))}</span>
      <span class="muted small block">${esc([c.engine, c.fuel].filter(Boolean).join(' · '))}</span></button>
      ${c.id === act?.id ? '<span class="pill ok">Selected</span>' : ''}
      <button class="btn ghost danger small-btn" data-action="delete-car" data-id="${esc(c.id)}">Remove</button>
    </div>`).join('')}</div>
    <p><a class="btn ghost" href="#garage-new">+ Add another car</a></p>` : ''}
  <h2 class="label">${editing ? `Edit ${esc(carLabel(editing))}` : 'Add a car'}</h2>
  ${carForm(editing)}`;
}

function sessionRow(s: Session): string {
  const doneCount = s.done.filter(Boolean).length;
  const u = URGENCY[s.diagnosis.urgency];
  const status = s.resolved
    ? '<span class="pill ok">Fixed</span>'
    : fixSteps(s).length ? `<span class="pill">${doneCount}/${fixSteps(s).length}</span>` : '';
  return `<a class="card row-link" href="#plan-${esc(s.id)}">
    <span class="urg-dot ${u.cls}" title="${esc(u.label)}"></span>
    <div class="grow"><div class="strong">${esc(s.diagnosis.title)}</div><div class="muted small">${esc(carLabel(s.car))} · ${esc(timeAgo(s.updatedAt))}</div></div>
    ${status}
  </a>`;
}

function loadingView(car: CarProfile): string {
  return `<section class="loading" aria-live="polite">
    <div class="spinner" aria-hidden="true"></div>
    <p class="strong">Popping the bonnet on your ${esc(carLabel(car))}…</p>
    <p id="hint" class="muted">${HINTS[0]}</p>
    <p class="muted small">${usesWebSearch() ? 'Up to a minute' : 'About 30 seconds'}</p>
    <button class="btn ghost" data-action="cancel">Cancel</button>
  </section>`;
}

let viewStep: number | null = null; // which fix-step card is showing; null = first unfinished

/** The cause being fixed, or null while the user is still doing the checks. */
function chosenCause(s: Session): number | null {
  const n = s.diagnosis.causes.length;
  if (!n) return null;
  if (s.cause !== null && s.cause !== undefined && s.cause >= 0 && s.cause < n) return s.cause;
  return s.diagnosis.checks.length ? null : 0;
}

function fixSteps(s: Session) {
  const c = chosenCause(s);
  return c === null ? [] : s.diagnosis.causes[c].steps;
}

function currentStepIndex(s: Session): number {
  const total = fixSteps(s).length;
  if (viewStep !== null && viewStep >= 0 && viewStep <= total) return viewStep;
  const i = s.done.findIndex((x) => !x);
  return i === -1 ? total : Math.min(i, total);
}

function chooseCause(s: Session, i: number): void {
  s.cause = i;
  s.done = s.diagnosis.causes[i].steps.map(() => false);
  s.updatedAt = Date.now();
  viewStep = null;
  if (s.id !== 'demo') saveSession(s);
  render(false);
  document.getElementById('fix')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function miniMap(loc: LocationKey): string {
  return loc === 'none' ? '' : `<div class="mini-map">${carDiagram([loc], loc, true)}<span class="where">${esc(locationLabel(loc))}</span></div>`;
}

const TAGS = ['Most likely', 'Likely', 'Maybe'];

function planView(s: Session): string {
  const d = s.diagnosis;
  const car = s.car;
  const u = URGENCY[d.urgency];
  const ci = chosenCause(s);

  const causesBox = d.causes.length ? `<section class="causes-box">
    <h2>Most likely problems</h2>
    <ul>${d.causes.slice(0, 3).map((c, i) => `<li class="c${i}${ci === i ? ' chosen' : ''}">
      <button class="cause-btn" data-cause="${i}"><span class="cname">${esc(c.name)}</span><span class="ctag">${TAGS[i]}</span><span class="go">${ci === i ? 'Fixing' : 'Fix →'}</span></button>
    </li>`).join('')}</ul>
  </section>` : '';

  // ---- phase 1: find the problem
  const checkCard = () => {
    const total = d.checks.length;
    const i = Math.min(s.checkIdx ?? 0, total);
    if (i >= total) {
      return `<section class="step-card" id="fix">
        <p class="phase">Find the problem</p>
        <h2 class="step-title">Not sure yet</h2>
        <p class="step-detail">None of the checks matched. Try the most likely fix, or tell me what you saw.</p>
        <div class="stack">
          <button class="btn primary big" data-cause="0">Fix: ${esc(d.causes[0]?.name ?? '')}</button>
          <button class="btn ghost" data-action="not-fixed">Tell me what I saw</button>
          <button class="linkish" data-action="recheck">Do the checks again</button>
        </div>
      </section>`;
    }
    const c = d.checks[i];
    return `<section class="step-card" id="fix" aria-live="polite">
      <p class="phase">Find the problem · check ${i + 1} of ${total}</p>
      <h2 class="step-title">${esc(c.title)}</h2>
      ${miniMap(c.location)}
      <p class="step-detail">${esc(c.detail)}</p>
      ${c.videoSearch ? ext(yt(car, c.videoSearch), `${partIcon('generic')} Watch how`, 'btn ghost video') : ''}
      <p class="question">${esc(c.question)}</p>
      <div class="yn">
        <button class="btn ok big" data-action="check-yes">Yes</button>
        <button class="btn ghost big" data-action="check-no">No</button>
      </div>
      <button class="linkish" data-cause="0">Skip, just fix the most likely</button>
    </section>`;
  };

  // ---- phase 2: fix it
  const fixPart = () => {
    const c = d.causes[ci!];
    const steps = c.steps;
    const total = steps.length;
    const idx = currentStepIndex(s);
    const kit = [
      ...c.tools.map((t) => ({ ico: toolIcon(t.icon, t.name), name: t.name, tag: 'Tool', info: t.why ? `<p>${esc(t.why)}</p>` : '' })),
      ...c.parts.map((p) => ({
        ico: partIcon(p.icon, p.name), name: p.name, tag: p.price ? esc(short(p.price)) : 'Part',
        info: `${p.whatItLooksLike ? `<p><b>Looks like:</b> ${esc(p.whatItLooksLike)}</p>` : ''}
          ${p.whereToFind ? `<p><b>Where:</b> ${esc(p.whereToFind)}</p>` : ''}
          ${p.howToBuyRight ? `<p><b>Buying:</b> ${esc(p.howToBuyRight)}</p>` : ''}
          ${ext(photos(car, p.name), 'See photos ↗')}`,
      })),
    ];
    let card = '';
    if (idx >= total) {
      card = `<section class="step-card finish">
        <div class="big-ico">${toolIcon('spanner')}</div>
        <h2>All steps done!</h2>
        <p class="muted">Did that fix it?</p>
        <div class="row center-row">
          ${s.id === 'demo' ? '<a class="btn primary big" href="#">Try your own car</a>' : `<button class="btn ok big" data-action="resolve">Yes, it's fixed!</button>
          <button class="btn ghost big" data-action="not-fixed">No, still broken</button>`}
        </div>
        <button class="linkish" data-goto="0">Go through the steps again</button>
      </section>`;
    } else if (total) {
      const st = steps[idx];
      card = `<section class="step-card" aria-live="polite">
        <div class="dots">${steps.map((_, i) => `<button class="dot-btn${s.done[i] ? ' done' : ''}${i === idx ? ' now' : ''}" data-goto="${i}" aria-label="Step ${i + 1}"></button>`).join('')}</div>
        <p class="step-of">Step ${idx + 1} of ${total}</p>
        <h2 class="step-title">${esc(st.title)}</h2>
        ${miniMap(st.location)}
        <p class="step-detail">${esc(st.detail)}</p>
        ${st.checkpoint ? `<p class="checkpoint"><strong>You should see:</strong> ${esc(st.checkpoint)}</p>` : ''}
        ${st.videoSearch ? ext(yt(car, st.videoSearch), `${partIcon('generic')} Watch someone do it`, 'btn ghost video') : ''}
        <div class="step-nav">
          ${idx > 0 ? '<button class="btn ghost" data-action="prev" aria-label="Previous step">←</button>' : ''}
          <button class="btn primary big grow" data-action="next">${idx === total - 1 ? 'Done!' : 'Done, next step →'}</button>
        </div>
      </section>`;
    }
    return `<section class="fix-head" id="fix">
      <p class="phase">Let's fix it</p>
      <h2>${esc(c.name)}</h2>
    </section>
    <div class="facts">
      <div><span class="k">Level</span><span class="v diff-${esc(c.difficulty)}">${esc(DIFFICULTY_LABEL[c.difficulty] ?? c.difficulty)}</span></div>
      ${c.time ? `<div><span class="k">Time</span><span class="v">${esc(short(c.time))}</span></div>` : ''}
      ${c.diyCost ? `<div><span class="k">Rough total cost</span><span class="v">${esc(short(c.diyCost))}</span></div>` : ''}
      ${c.garageCost ? `<div><span class="k">Rough garage cost</span><span class="v">${esc(short(c.garageCost))}</span></div>` : ''}
    </div>
    ${kit.length ? `<details class="kit"${kitOpen ? ' open' : ''}>
      <summary>Grab these <span class="muted">(${kit.length})</span></summary>
      <ul class="kit-list">${kit.map((k) => `<li class="kit-item" tabindex="0">
        <span class="kit-ico">${k.ico}</span><span class="kit-name">${esc(k.name)}</span><span class="kit-tag">${k.tag}</span>
        ${k.info ? `<div class="tip" role="tooltip">${k.info}</div>` : ''}
      </li>`).join('')}</ul>
      <p class="muted small kit-hint">Hover or tap an item for more info.</p>
    </details>` : ''}
    ${card}
    ${d.checks.length ? '<p class="center"><button class="linkish" data-action="recheck">Not this problem? Back to the checks</button></p>' : ''}`;
  };

  return `
  <a class="back" href="#">← New problem</a>

  <section class="verdict ${u.cls}">
    <p class="v-car">${esc(carLabel(car))}</p>
    <h1>${esc(d.title)}</h1>
    <div class="v-urg"><span class="urg-dot ${u.cls}"></span><strong>${u.label}</strong></div>
    ${d.urgency !== 'drive_ok' && d.urgencyReason ? `<p class="v-why">${esc(d.urgencyReason)}</p>` : ''}
  </section>

  ${causesBox}


  ${d.questions.length ? `<section class="card quick-q"><strong>Quick question:</strong> ${esc(d.questions[0])}<span class="muted small block">Answer it under "Stuck?" below.</span></section>` : ''}

  ${!d.causes.length ? `<section class="card"><p>${esc(d.summary || d.callAPro)}</p></section>` : ci === null ? checkCard() : fixPart()}

  ${s.id === 'demo' ? '' : `<details class="card stuck"${notFixedOpen ? ' open' : ''}>
    <summary>Stuck? Tell me what happened</summary>
    <form id="followup" class="stack">
      <textarea id="update" rows="3" maxlength="2000" placeholder="e.g. Battery shows 12.6 V but it still just clicks."></textarea>
      <button class="btn primary" type="submit"${busy ? ' disabled' : ''}>Get a new plan</button>
    </form>
  </details>`}

  <details class="more">
    <summary>More details</summary>
    ${d.summary ? `<h3>Summary</h3><p>${esc(d.summary)}</p>` : ''}
    ${d.safetyWarnings.length ? `<h3>Stay safe</h3><ul>${d.safetyWarnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    ${d.glossary.length ? `<h3>Car words</h3><dl class="glossary">${d.glossary.map((g) => `<dt>${esc(g.term)}</dt><dd>${esc(g.meaning)}</dd>`).join('')}</dl>` : ''}
    ${d.callAPro ? `<h3>When to get a mechanic</h3><p>${esc(d.callAPro)}</p>` : ''}
    ${d.sources.length ? `<h3>Sources</h3><ul class="sources">${d.sources.map((x) => `<li>${ext(x.url, esc(x.title || x.url))}</li>`).join('')}</ul>` : ''}
    <div class="row actions">
      <button class="btn ghost" data-action="share">Copy plan</button>
      ${s.id === 'demo' ? '' : '<button class="btn ghost danger" data-action="delete">Delete</button>'}
    </div>
    <p class="muted small">AI advice can be wrong. If anything feels unsafe, use a mechanic.</p>
  </details>`;
}

let notFixedOpen = false;
let kitOpen = true;

function historyView(): string {
  const list = listSessions();
  return `<h1>History</h1>
  ${list.length ? `<div class="stack">${list.map(sessionRow).join('')}</div>` : '<p class="muted">No repairs yet. <a href="#">Describe a problem</a> to get started.</p>'}`;
}

function settingsView(): string {
  const s = getSettings();
  const mode = apiMode();
  return `<h1>Settings</h1>
  ${mode === 'proxy' || mode === 'claude' ? `<section class="card"><h2>Connection</h2><p>${
    mode === 'claude'
      ? `Running inside Claude. Answers use your Claude plan, so no API key is needed.${usesWebSearch() ? ' Answers are checked against the web for your exact model.' : ''}`
      : 'Connected to the FIXIT server. No API key needed.'
  }</p></section>` : `
  <form id="settings" class="card stack" autocomplete="off">
    <h2>Anthropic API key</h2>
    <p class="muted small">Stored only in this browser and sent only to Anthropic. Get a key at console.anthropic.com → API Keys, and set a monthly spend limit there.</p>
    <input id="apikey" type="password" placeholder="sk-ant-…" value="${esc(s.apiKey)}" autocomplete="off" spellcheck="false" />
    <label class="field">Model<select id="model">${ALLOWED_MODELS.map((m) => `<option value="${m}"${m === s.model ? ' selected' : ''}>${m}</option>`).join('')}</select></label>
    <button class="btn primary" type="submit">Save</button>
  </form>`}
  <section class="card stack">
    <h2>Data</h2>
    <p class="muted small">Your cars, repairs and photos are saved on this device only.</p>
    <button class="btn ghost danger" data-action="clear">Clear repair history</button>
  </section>
  <p class="muted small">FIXIT v0.2.0</p>`;
}

// ---------- actions ----------

async function runPlan(input: PlanInput, existing?: Session): Promise<void> {
  if (busy) return;
  busy = true;
  abort = new AbortController();
  setView(loadingView(input.car));
  let i = 0;
  const timer = window.setInterval(() => {
    const el = document.getElementById('hint');
    if (el) el.textContent = HINTS[++i % HINTS.length];
  }, 3500);

  try {
    const diagnosis = await requestPlan(input, abort.signal);
    const now = Date.now();
    const session: Session = existing
      ? {
          ...existing, diagnosis, updatedAt: now, done: [], cause: null, checkIdx: 0, resolved: false,
          followUps: [...existing.followUps, { at: now, message: input.update ?? '' }],
        }
      : {
          id: newId(), createdAt: now, updatedAt: now, problem: input.problem, car: input.car, symptom: input.symptom,
          image: input.image, diagnosis, followUps: [], done: [], cause: null, checkIdx: 0, resolved: false,
        };
    saveSession(session);
    if (!existing) Object.assign(draft, { problem: '', symptom: '', image: '' });
    busy = false;
    go(`#plan-${session.id}`);
  } catch (e) {
    busy = false;
    render();
    if ((e as Error).name !== 'AbortError') toast((e as Error).message || 'Something went wrong.');
  } finally {
    clearInterval(timer);
    abort = null;
  }
}

function currentSession(): Session | undefined {
  const m = location.hash.match(/^#plan-(.+)$/);
  if (!m) return undefined;
  return m[1] === 'demo' ? demoSession() : getSession(m[1]);
}

let demo: Session | null = null;
function demoSession(): Session {
  demo ??= {
    id: 'demo', createdAt: Date.now(), updatedAt: Date.now(), problem: DEMO_PROBLEM, car: DEMO_CAR,
    diagnosis: DEMO_DIAGNOSIS, followUps: [], done: [], cause: null, checkIdx: 0, resolved: false,
  };
  return demo;
}

function planAsText(s: Session): string {
  const d: Diagnosis = s.diagnosis;
  const L = [`FIXIT: ${d.title} (${carLabel(s.car)})`, d.summary, `${URGENCY[d.urgency].label}. ${d.urgencyReason}`, ''];
  if (d.safetyWarnings.length) L.push('Safety:', ...d.safetyWarnings.map((w) => `- ${w}`), '');
  if (d.checks.length) L.push('Checks:', ...d.checks.map((c, i) => `${i + 1}. ${c.title}: ${c.detail} ${c.question}`), '');
  for (const c of d.causes) {
    L.push(`FIX: ${c.name} (${c.time}, ${c.diyCost})`);
    if (c.parts.length) L.push(`Parts: ${c.parts.map((p) => p.name).join(', ')}`);
    if (c.tools.length) L.push(`Tools: ${c.tools.map((t) => t.name).join(', ')}`);
    L.push(...c.steps.map((st, i) => `${i + 1}. ${st.title}: ${st.detail}`), '');
  }
  if (d.callAPro) L.push(`When to get a mechanic: ${d.callAPro}`);
  return L.join('\n');
}

async function copyPlan(s: Session): Promise<void> {
  try {
    await navigator.clipboard.writeText(planAsText(s));
    toast('Plan copied');
  } catch {
    toast("Couldn't copy the plan.");
  }
}

/** Two-tap confirm (browser confirm() dialogs are blocked in some places FIXIT runs). */
function armed(btn: HTMLElement, prompt: string): boolean {
  if (btn.dataset.armed === '1') return true;
  const label = btn.textContent;
  btn.dataset.armed = '1';
  btn.textContent = prompt;
  setTimeout(() => {
    if (btn.isConnected) {
      btn.dataset.armed = '';
      btn.textContent = label;
    }
  }, 3500);
  return false;
}

// ---------- events (delegated) ----------

app.addEventListener('click', (ev) => {
  const target = ev.target as HTMLElement;

  const sym = target.closest<HTMLElement>('[data-symptom]');
  if (sym) {
    draft.symptom = draft.symptom === sym.dataset.symptom ? '' : sym.dataset.symptom!;
    app.querySelectorAll<HTMLElement>('[data-symptom]').forEach((b) => {
      const on = b.dataset.symptom === draft.symptom;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    return;
  }

  const cb = target.closest<HTMLElement>('[data-cause]');
  if (cb) {
    const s = currentSession();
    if (s) chooseCause(s, Number(cb.dataset.cause));
    return;
  }

  const gt = target.closest<HTMLElement>('[data-goto]');
  if (gt) {
    viewStep = Number(gt.dataset.goto);
    render(false);
    return;
  }

  const el = target.closest<HTMLElement>('[data-action]');
  if (!el) return;
  const s = currentSession();
  switch (el.dataset.action) {
    case 'demo':
      demo = null;
      go('#plan-demo');
      break;
    case 'next':
      if (s) {
        const i = currentStepIndex(s);
        if (i < fixSteps(s).length) {
          s.done[i] = true;
          s.updatedAt = Date.now();
          if (s.id !== 'demo') saveSession(s);
          viewStep = i + 1;
          render(false);
          if (viewStep >= fixSteps(s).length) celebrate();
          document.querySelector('.step-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
      break;
    case 'check-yes':
      if (s) {
        const c = s.diagnosis.checks[s.checkIdx ?? 0];
        if (c && c.yesCause >= 0 && c.yesCause < s.diagnosis.causes.length) {
          toast(`Found it: ${s.diagnosis.causes[c.yesCause].name}`);
          chooseCause(s, c.yesCause);
        } else {
          s.checkIdx = (s.checkIdx ?? 0) + 1;
          if (s.id !== 'demo') saveSession(s);
          render(false);
        }
      }
      break;
    case 'check-no':
      if (s) {
        s.checkIdx = (s.checkIdx ?? 0) + 1;
        if (s.id !== 'demo') saveSession(s);
        render(false);
        document.getElementById('fix')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      break;
    case 'recheck':
      if (s) {
        s.cause = null;
        s.checkIdx = 0;
        s.done = [];
        viewStep = null;
        if (s.id !== 'demo') saveSession(s);
        render(false);
        document.getElementById('fix')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      break;
    case 'prev':
      if (s) {
        viewStep = Math.max(0, currentStepIndex(s) - 1);
        render(false);
      }
      break;
    case 'not-fixed':
      notFixedOpen = true;
      render(false);
      document.getElementById('update')?.focus();
      break;
    case 'remove-photo':
      draft.image = '';
      render(false);
      break;
    case 'cancel':
      abort?.abort();
      break;
    case 'resolve':
      if (s && s.id !== 'demo') {
        s.resolved = true;
        s.updatedAt = Date.now();
        saveSession(s);
        render(false);
        celebrate();
        toast('You fixed your car. Legend.');
      }
      break;
    case 'share':
      if (s) void copyPlan(s);
      break;
    case 'delete':
      if (s && armed(el, 'Tap again to delete')) {
        deleteSession(s.id);
        go('#');
      }
      break;
    case 'clear':
      if (armed(el, 'Tap again to clear everything')) {
        clearAll();
        toast('History cleared');
        render();
      }
      break;
    case 'pick-car':
      setActiveCar(el.dataset.id!);
      go('#');
      break;
    case 'delete-car':
      if (armed(el, 'Tap again')) {
        deleteCar(el.dataset.id!);
        render();
      }
      break;
  }
});

app.addEventListener('change', async (ev) => {
  const target = ev.target as HTMLInputElement;
  if (target.id === 'photo' && target.files?.[0]) {
    try {
      draft.image = await fileToDataUrl(target.files[0]);
      render(false);
    } catch (e) {
      toast((e as Error).message);
    }
    return;
  }
  if (target.dataset.step !== undefined) {
    const s = currentSession();
    if (!s) return;
    s.done[Number(target.dataset.step)] = target.checked;
    s.updatedAt = Date.now();
    if (s.id !== 'demo') saveSession(s);
    render(false);
  }
});

app.addEventListener('toggle', (ev) => {
  const t = ev.target as HTMLDetailsElement;
  if (t.classList?.contains('kit')) kitOpen = t.open;
}, true);

app.addEventListener('input', (ev) => {
  const t = ev.target as HTMLTextAreaElement;
  if (t.id === 'problem') draft.problem = t.value;
});

const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? '';

app.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const form = ev.target as HTMLFormElement;

  if (form.id === 'car') {
    const car: SavedCar = {
      id: form.dataset.id || newId(), make: val('c-make'), model: val('c-model'), year: val('c-year'),
      engine: val('c-engine') || undefined, fuel: val('c-fuel') || undefined, gearbox: val('c-gearbox') || undefined,
      mileage: val('c-mileage') || undefined,
    };
    if (!car.make || !car.model || !/^(19|20)\d\d$/.test(car.year)) {
      toast('Add the make, model and a 4-digit year.');
      return;
    }
    saveCar(car);
    toast(`${carLabel(car)} saved`);
    go('#');
    return;
  }

  if (form.id === 'ask') {
    const car = activeCar();
    if (!car) return;
    const problem = draft.problem.trim();
    if (problem.length < 8) {
      toast('Tell me a bit more about what happens.');
      return;
    }
    const { id: _id, ...profile } = car;
    void runPlan({ problem, car: profile, symptom: draft.symptom || undefined, image: draft.image || undefined });
    return;
  }

  if (form.id === 'followup') {
    const s = currentSession();
    const update = val('update');
    if (!s || !update) return;
    void runPlan({
      problem: s.problem, car: s.car, symptom: s.symptom, image: s.image, previous: s.diagnosis, update,
      doneSteps: fixSteps(s).filter((_, i) => s.done[i]).map((st) => st.title),
      chosenCause: chosenCause(s) !== null ? s.diagnosis.causes[chosenCause(s)!].name : undefined,
    }, s);
    return;
  }

  if (form.id === 'settings') {
    saveSettings({ apiKey: val('apikey'), model: val('model') });
    toast('Saved');
    go('#');
  }
});

// ---------- router ----------

function render(scrollTop = true): void {
  if (busy) return;
  const y = window.scrollY;
  const hash = location.hash || '#';
  document.querySelectorAll('nav a').forEach((a) => {
    const h = a.getAttribute('href')!;
    a.classList.toggle('active', h === '#' ? hash === '#' : hash.startsWith(h));
  });

  let html: string;
  if (hash === '#history') html = historyView();
  else if (hash === '#prefs') html = settingsView();
  else if (hash.startsWith('#garage')) html = garageView();
  else if (hash.startsWith('#plan-')) {
    const s = currentSession();
    html = s ? planView(s) : '<p class="muted">That repair isn\'t on this device. <a href="#">Start a new one</a>.</p>';
  } else html = homeView();

  setView(html);
  if (!scrollTop) window.scrollTo(0, y);
}

window.addEventListener('hashchange', () => {
  viewStep = null;
  notFixedOpen = false;
  render();
});

function celebrate(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#ffb020', '#34c77b', '#4da3ff', '#ff5d8f', '#f2f2f3'];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = `${Math.random() * 100}vw`;
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = `${Math.random() * 0.4}s`;
    c.style.setProperty('--dx', `${(Math.random() - 0.5) * 200}px`);
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 2600);
  }
}
render();
void initBackend().then(() => {
  if (apiMode() === 'claude') render(false);
});

if (!('claude' in window) && 'serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
