import { DEFAULT_MODEL, type CarProfile, type Diagnosis } from '../shared/prompt';

export interface FollowUp {
  at: number;
  message: string;
}

export interface Session {
  id: string;
  createdAt: number;
  updatedAt: number;
  problem: string;
  car: CarProfile;
  symptom?: string;
  image?: string; // data URL, already downscaled
  diagnosis: Diagnosis;
  followUps: FollowUp[];
  done: boolean[]; // fix-step completion for the chosen cause
  cause: number | null; // chosen cause index (null = still checking)
  checkIdx: number; // which check card is showing
  resolved: boolean;
}

export interface Settings {
  apiKey: string;
  model: string;
}

const SESSIONS_KEY = 'fixit.car.sessions.v2';
const CARS_KEY = 'fixit.cars.v1';
const SETTINGS_KEY = 'fixit.settings.v1';
const MAX_SESSIONS = 30;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function getSettings(): Settings {
  return { apiKey: '', model: DEFAULT_MODEL, ...read<Partial<Settings>>(SETTINGS_KEY, {}) };
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable (private mode) — settings last for this visit only */
  }
}

export function listSessions(): Session[] {
  const list = read<Session[]>(SESSIONS_KEY, []);
  return Array.isArray(list) ? list.sort((a, b) => b.updatedAt - a.updatedAt) : [];
}

export function getSession(id: string): Session | undefined {
  return listSessions().find((s) => s.id === id);
}

/** Saves a session. If storage is full, drops photos from the oldest sessions, then old sessions, until it fits. */
export function saveSession(session: Session): void {
  let list = [session, ...listSessions().filter((s) => s.id !== session.id)].slice(0, MAX_SESSIONS);
  for (let attempt = 0; attempt < MAX_SESSIONS * 2; attempt++) {
    try {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(list));
      return;
    } catch {
      const oldestWithImage = [...list].reverse().find((s, i) => s.image && i < list.length - 1);
      if (oldestWithImage) oldestWithImage.image = undefined;
      else if (list.length > 1) list = list.slice(0, -1);
      else return; // nothing more we can drop
    }
  }
}

export function deleteSession(id: string): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(listSessions().filter((s) => s.id !== id)));
  } catch {
    /* ignore */
  }
}

export function clearAll(): void {
  try {
    localStorage.removeItem(SESSIONS_KEY);
  } catch {
    /* ignore */
  }
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------- cars ----------

export interface SavedCar extends CarProfile {
  id: string;
}

interface CarStore {
  cars: SavedCar[];
  activeId: string;
}

export function getCars(): CarStore {
  const st = read<Partial<CarStore>>(CARS_KEY, {});
  return { cars: Array.isArray(st.cars) ? st.cars : [], activeId: st.activeId ?? '' };
}

export function activeCar(): SavedCar | undefined {
  const { cars, activeId } = getCars();
  return cars.find((c) => c.id === activeId) ?? cars[0];
}

export function saveCar(car: SavedCar, makeActive = true): void {
  const st = getCars();
  const cars = [car, ...st.cars.filter((c) => c.id !== car.id)];
  try {
    localStorage.setItem(CARS_KEY, JSON.stringify({ cars, activeId: makeActive ? car.id : st.activeId }));
  } catch {
    /* ignore */
  }
}

export function setActiveCar(id: string): void {
  try {
    localStorage.setItem(CARS_KEY, JSON.stringify({ ...getCars(), activeId: id }));
  } catch {
    /* ignore */
  }
}

export function deleteCar(id: string): void {
  const st = getCars();
  const cars = st.cars.filter((c) => c.id !== id);
  try {
    localStorage.setItem(CARS_KEY, JSON.stringify({ cars, activeId: st.activeId === id ? cars[0]?.id ?? '' : st.activeId }));
  } catch {
    /* ignore */
  }
}
