import type { LocationKey, PartIcon, ToolIcon } from '../shared/prompt';

// ---------- icons (24×24, stroked line art; colour comes from CSS currentColor) ----------

const P: Record<PartIcon, string> = {
  battery: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M7 7V5h3v2M14 7V5h3v2M6.5 13.5h3M8 12v3M14.5 13.5h3"/>',
  spark_plug: '<path d="M10 2h4v3h-4zM9 5h6v4H9zM10.5 9h3v6h-3zM12 15v3M10 18h4M12 18v3"/>',
  ignition_coil: '<rect x="7" y="2" width="10" height="7" rx="1.5"/><path d="M10 9v11a2 2 0 0 0 4 0V9M10 13h4M10 16h4"/>',
  brake_pad: '<path d="M4 8a10 10 0 0 1 16 0v4H4z"/><path d="M4 12h16v3H4zM8 15v3M16 15v3"/>',
  brake_disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 5.5v.01M18.5 12h.01M12 18.5v.01M5.5 12h.01"/><path d="M17 4.5a9 9 0 0 1 3 4l-3 1a6 6 0 0 0-1.7-2.5z"/>',
  belt: '<circle cx="7" cy="8" r="4"/><circle cx="17" cy="16" r="4"/><path d="M4 10.5 14 19M10 5.5l10 8.5"/>',
  oil: '<path d="M3 11h11l3-3h3l-1 3-5 6H5a2 2 0 0 1-2-2zM8 11V8M6 8h4"/><path d="M20 14c0 1.5-1 2.5-1 2.5s-1-1-1-2.5 1-2.5 1-2.5 1 1 1 2.5z"/>',
  oil_filter: '<rect x="5" y="6" width="14" height="15" rx="3"/><path d="M8 3h8v3H8zM9 10v7M12 10v7M15 10v7"/>',
  air_filter: '<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M6 6l2 12M10 6l2 12M14 6l2 12M18 6l1.5 9"/>',
  coolant: '<path d="M12 3s-6 6.5-6 11a6 6 0 0 0 12 0c0-4.5-6-11-6-11z"/><path d="M9 15h6M12 12v6"/>',
  bulb: '<path d="M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.5 14.5c-.8.7-1.5 1.6-1.5 2.5h-4c0-.9-.7-1.8-1.5-2.5z"/>',
  fuse: '<rect x="6" y="3" width="12" height="11" rx="2"/><path d="M8 14v7M16 14v7M10 8.5h4"/>',
  tyre: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.9 2.9M15.5 15.5l2.9 2.9M5.6 18.4l2.9-2.9M15.5 8.5l2.9-2.9"/>',
  wiper: '<path d="M4 20 18 4M8 16l2.5 2.5M11 13l2.5 2.5M14 10l2.5 2.5M3 21h3"/>',
  sensor: '<path d="M9 3h6v5H9zM10 8h4v8h-4zM12 16v5M8 21h8"/><path d="M5 6a5 5 0 0 0 0 6M19 6a5 5 0 0 1 0 6"/>',
  hose: '<path d="M4 6h3c5 0 4 12 10 12h3M4 9h3c3 0 2 12 10 12h3"/><path d="M3 5v5M21 17v5"/>',
  alternator: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3M6.3 6.3l2.1 2.1M15.6 15.6l2.1 2.1M6.3 17.7l2.1-2.1M15.6 8.4l2.1-2.1"/>',
  starter: '<rect x="3" y="8" width="12" height="8" rx="2"/><path d="M15 10h4v4h-4M19 9v6M7 8V5h4v3"/>',
  fluid: '<path d="M7 7h10l-1 14H8zM9 3h6v4H9z"/><path d="M9 13h6"/>',
  exhaust: '<path d="M2 10h12l4 2h3v4h-3l-4 2H2z"/><path d="M6 10v8"/>',
  suspension: '<path d="M12 2v3M12 19v3M8 5h8M8 19h8"/><path d="M9 7l6 2-6 2 6 2-6 2 6 2"/>',
  cable: '<path d="M3 17c4 0 4-10 9-10s5 10 9 10"/><circle cx="3" cy="17" r="1.5"/><circle cx="21" cy="17" r="1.5"/>',
  generic: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
};

const T: Record<ToolIcon, string> = {
  spanner: '<path d="M14.5 3.5a4.5 4.5 0 0 0-4.2 6.1L3 17l4 4 7.4-7.3a4.5 4.5 0 0 0 6.1-4.2l-3 3-3-1-1-3z"/>',
  socket_set: '<rect x="3" y="12" width="18" height="8" rx="1.5"/><path d="M6 12V8h3v4M11 12V6h3v6M16 12V9h3v3"/>',
  screwdriver: '<path d="M14 3l7 7-3 3-7-7zM11 6l-7 7v3l-1 4 4-1h3l7-7"/>',
  pliers: '<path d="M8 3c2 3 3 6 3 9l-5 9M16 3c-2 3-3 6-3 9l5 9M10 12h4"/>',
  jack: '<path d="M3 21h18M6 21v-3h12v3M9 18l3-8 3 8M8 10h8M12 10V5M10 5h4"/>',
  axle_stands: '<path d="M4 21 9 9h6l5 12M9 9V6h6v3M12 6V3M7 15h10"/>',
  wheel_chocks: '<path d="M3 20h18L9 9H3z"/><circle cx="17" cy="9" r="5"/>',
  multimeter: '<rect x="6" y="2" width="12" height="20" rx="2"/><rect x="8.5" y="4.5" width="7" height="5"/><circle cx="12" cy="14" r="2.5"/><path d="M9.5 19h.01M14.5 19h.01"/>',
  torch: '<path d="M8 3h8v4l-2 3v11h-4V10L8 7z"/><path d="M12 13v3"/>',
  gloves: '<path d="M7 21v-7L4 10l1.5-1.5L8 11V4a1.2 1.2 0 0 1 2.4 0v6M10.4 9V3a1.2 1.2 0 0 1 2.4 0v6M12.8 9V4a1.2 1.2 0 0 1 2.4 0v5M15.2 9V6a1.2 1.2 0 0 1 2.4 0v8L15 21z"/>',
  obd_scanner: '<rect x="5" y="2" width="14" height="14" rx="2"/><rect x="8" y="5" width="8" height="5"/><path d="M12 16v3M8 19h8v3H8z"/>',
  torque_wrench: '<path d="M3 21l11-11M13 6a3 3 0 1 0 5 5M14 13l-3-3M5.5 18.5l2 2"/>',
  funnel: '<path d="M3 4h18l-7 8v6l-4 3v-9z"/>',
  wheel_brace: '<path d="M4 4l16 16M20 4 4 20"/><circle cx="12" cy="12" r="1.5"/>',
  jump_leads: '<path d="M4 4l3 3-2 2-3-3zM20 4l-3 3 2 2 3-3zM6 8c0 8 12 8 12 0"/>',
  rags: '<path d="M4 6c3-2 5 2 8 0s5 2 8 0v12c-3 2-5-2-8 0s-5-2-8 0z"/>',
  tyre_gauge: '<circle cx="9" cy="9" r="6"/><path d="M9 9l3-2M13 13l8 8"/>',
  generic: '<path d="M14.5 3.5a4.5 4.5 0 0 0-4.2 6.1L3 17l4 4 7.4-7.3a4.5 4.5 0 0 0 6.1-4.2l-3 3-3-1-1-3z"/>',
};

function svgIcon(body: string, label: string): string {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${label}">${body}</svg>`;
}

export const partIcon = (k: PartIcon, label = ''): string => svgIcon(P[k] ?? P.generic, label);
export const toolIcon = (k: ToolIcon, label = ''): string => svgIcon(T[k] ?? T.generic, label);

// ---------- car diagram ----------

interface Spot { x: number; y: number; label: string; under?: boolean }

/** Typical positions on a front-engined car seen from above, front at the top. */
export const LOCATIONS: Record<Exclude<LocationKey, 'none'>, Spot> = {
  radiator: { x: 120, y: 42, label: 'Radiator' },
  washer_fluid: { x: 58, y: 58, label: 'Washer fluid' },
  battery: { x: 66, y: 96, label: 'Battery' },
  air_filter: { x: 176, y: 80, label: 'Air filter box' },
  engine_top: { x: 120, y: 104, label: 'Engine top' },
  oil_filler: { x: 138, y: 84, label: 'Oil filler cap' },
  oil_dipstick: { x: 104, y: 132, label: 'Oil dipstick' },
  drive_belt: { x: 82, y: 128, label: 'Drive belt' },
  coolant_reservoir: { x: 178, y: 120, label: 'Coolant tank' },
  brake_fluid: { x: 70, y: 160, label: 'Brake fluid' },
  engine_fuse_box: { x: 176, y: 156, label: 'Fuse box (engine)' },
  headlights: { x: 196, y: 26, label: 'Headlights' },
  front_wheels: { x: 24, y: 118, label: 'Front wheels & brakes' },
  under_front: { x: 140, y: 168, label: 'Under the engine', under: true },
  dashboard: { x: 150, y: 208, label: 'Dashboard' },
  obd_port: { x: 78, y: 226, label: 'OBD port' },
  interior_fuse_box: { x: 44, y: 214, label: 'Fuse box (inside)' },
  under_middle: { x: 120, y: 300, label: 'Under the car', under: true },
  fuel_filler: { x: 218, y: 350, label: 'Fuel filler' },
  rear_wheels: { x: 24, y: 362, label: 'Rear wheels & brakes' },
  boot: { x: 120, y: 420, label: 'Boot (spare, jack)' },
  exhaust: { x: 84, y: 462, label: 'Exhaust', under: true },
  taillights: { x: 196, y: 458, label: 'Rear lights' },
};

export function locationLabel(k: LocationKey): string {
  return k === 'none' ? '' : LOCATIONS[k]?.label ?? '';
}

/** Top-down car with every location the plan mentions numbered and highlighted. */
export function carDiagram(active: LocationKey[], focus?: LocationKey, crop = false): string {
  const keys = [...new Set(active)].filter((k): k is Exclude<LocationKey, 'none'> => k !== 'none' && k in LOCATIONS);
  const marks = keys.map((k) => {
    const s = LOCATIONS[k];
    const on = k === focus;
    return `<g class="spot${on ? ' focus' : ''}${s.under ? ' under' : ''}" data-loc="${k}" tabindex="0" role="button" aria-label="${s.label}">
      <circle cx="${s.x}" cy="${s.y}" r="${on ? 13 : 10}" class="ring"/>
      <circle cx="${s.x}" cy="${s.y}" r="4.5" class="dot"/>
      <text x="${s.x + (s.x > 150 ? -16 : 16)}" y="${s.y + 4}" text-anchor="${s.x > 150 ? 'end' : 'start'}">${s.label}</text>
    </g>`;
  }).join('');
  const fy = focus && focus !== 'none' ? LOCATIONS[focus]?.y ?? 0 : 0;
  const vb = crop ? (fy < 250 ? '0 0 240 260' : '0 220 240 260') : '0 0 240 480';
  return `<svg class="car${crop ? ' crop' : ''}" viewBox="${vb}" role="img" aria-label="Car seen from above, front at the top">
    <rect x="8" y="88" width="22" height="60" rx="8" class="tyre"/><rect x="210" y="88" width="22" height="60" rx="8" class="tyre"/>
    <rect x="8" y="332" width="22" height="60" rx="8" class="tyre"/><rect x="210" y="332" width="22" height="60" rx="8" class="tyre"/>
    <path class="body" d="M70 10h100q42 0 46 44v360q-4 56-46 58H70q-42-2-46-58V54q4-44 46-44z"/>
    <path class="bay" d="M44 34q6-14 26-14h100q20 0 26 14v142H44z"/>
    <rect x="96" y="70" width="52" height="58" rx="6" class="engine"/>
    <path class="glass" d="M48 190h144l-12 34H60z"/><path class="glass" d="M60 396h120l10 24H50z"/>
    <path class="seat" d="M64 236h44v56H64zM132 236h44v56h-44zM64 316h112v44H64z"/>
    <text x="120" y="8" text-anchor="middle" class="hint">FRONT</text>
    ${marks}
  </svg>`;
}
