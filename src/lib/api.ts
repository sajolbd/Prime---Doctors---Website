import { doctors as doctorData } from '@/data/doctors';
import { sampleAppointments } from '@/data/appointments';
import { ADMIN_ACCOUNTS, BASE_COMMISSIONS } from '@/data/commissions';
import { specialities as specialityData } from '@/data/specialities';
import { staffMembers } from '@/data/staff';
import { symptoms as symptomData } from '@/data/symptoms';
import { addDaysISO, todayISO, weekdayOf } from '@/lib/date';
import type {
  AdminRole,
  AdminUser,
  Appointment,
  ChatMessage,
  ChatSession,
  DemoStaff,
  DemoUser,
  Doctor,
  DoctorFilters,
  FeeBounds,
  LocationNode,
  PagedDoctors,
  Slot,
  Speciality,
  SpecialitySuggestion,
  Symptom,
} from '@/types';

/**
 * MOCK API LAYER — the only module pages/components are allowed to call for data.
 * Swap the function bodies for real axios calls later; signatures stay identical.
 * See README ("Swapping the mock API for a real backend").
 */

const LS_APPOINTMENTS = 'pd_appointments';
const LS_USER = 'pd_user';
const LS_ADMIN = 'pd_admin';
const LS_DOCTOR_OVERRIDES = 'pd_doctor_overrides';
const LS_SPECIALITY_OVERRIDES = 'pd_speciality_overrides';
const LS_SYMPTOM_OVERRIDES = 'pd_symptom_overrides';
const LS_COMMISSION_OVERRIDES = 'pd_commission_overrides';

function delay(ms = 350): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Reference data (pure, server-safe)
//
// Admin CRUD writes localStorage "overrides" on top of the seed data, so
// demo edits show up everywhere (listing, filters, profile) without a DB.
// ---------------------------------------------------------------------------

function readOverrides<T>(key: string): Record<string, T> {
  if (typeof window === 'undefined') return {};
  const raw = window.localStorage.getItem(key);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, T>;
  } catch {
    return {};
  }
}

function writeOverrides<T>(key: string, value: Record<string, T>): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function allDoctors(): Doctor[] {
  const overrides = readOverrides<Doctor>(LS_DOCTOR_OVERRIDES);
  const base = doctorData.map((d) => overrides[d.id] ?? d);
  const known = new Set(doctorData.map((d) => d.id));
  const added = Object.values(overrides).filter((d) => !known.has(d.id));
  return [...base, ...added];
}

function allSpecialities(): Speciality[] {
  const overrides = readOverrides<Speciality>(LS_SPECIALITY_OVERRIDES);
  const base = specialityData.map((s) => overrides[s.id] ?? s);
  const known = new Set(specialityData.map((s) => s.id));
  const added = Object.values(overrides).filter((s) => !known.has(s.id));
  return [...base, ...added];
}

function allSymptoms(): Symptom[] {
  const overrides = readOverrides<Symptom>(LS_SYMPTOM_OVERRIDES);
  const base = symptomData.map((s) => overrides[s.id] ?? s);
  const known = new Set(symptomData.map((s) => s.id));
  const added = Object.values(overrides).filter((s) => !known.has(s.id));
  return [...base, ...added];
}

export async function getSpecialities(): Promise<Speciality[]> {
  await delay(150);
  return allSpecialities();
}

export async function getSymptoms(): Promise<Symptom[]> {
  await delay(150);
  return allSymptoms();
}

export function popularSymptoms(): Symptom[] {
  return symptomData.filter((s) => s.popular);
}

/** Division > district > area tree used by the doctors page location filter. */
export async function getLocations(): Promise<LocationNode[]> {
  await delay(150);
  const tree = new Map<string, Map<string, Set<string>>>();
  for (const d of allDoctors()) {
    const districts = tree.get(d.division) ?? new Map<string, Set<string>>();
    const areas = districts.get(d.district) ?? new Set<string>();
    areas.add(d.area);
    districts.set(d.district, areas);
    tree.set(d.division, districts);
  }
  return [...tree.entries()]
    .map(([division, districts]) => ({
      division,
      districts: [...districts.entries()]
        .map(([district, areas]) => ({ district, areas: [...areas].sort() }))
        .sort((a, b) => a.district.localeCompare(b.district)),
    }))
    .sort((a, b) => a.division.localeCompare(b.division));
}

/** Smallest and largest consultation fee across all doctors (slider bounds). */
export async function getFeeBounds(): Promise<FeeBounds> {
  await delay(150);
  const fees = allDoctors().map((d) => d.fee);
  return { min: Math.min(...fees), max: Math.max(...fees) };
}

// ---------------------------------------------------------------------------
// Suggestion (rule-based keyword triage — guidance, never a diagnosis)
// ---------------------------------------------------------------------------

export async function suggestSpeciality(text: string): Promise<SpecialitySuggestion> {
  await delay(400);
  const q = text.toLowerCase().trim();
  if (!q) return { specialityId: null, emergency: false, matchedKeywords: [] };

  const matches = allSymptoms()
    .map((symptom) => {
      const keywords = [...symptom.keywords_en, ...symptom.keywords_bn].map((k) => k.toLowerCase());
      const matched = keywords.filter((k) => q.includes(k));
      return { symptom, matched };
    })
    .filter((m) => m.matched.length > 0)
    // longest matched keyword wins (more specific)
    .sort((a, b) => longest(b.matched).length - longest(a.matched).length);

  if (matches.length === 0) {
    return { specialityId: null, emergency: false, matchedKeywords: [] };
  }

  const emergency = matches.some((m) => m.symptom.emergency);
  const best = matches[0];
  if (!best) return { specialityId: null, emergency: false, matchedKeywords: [] };

  return {
    specialityId: best.symptom.specialityId,
    emergency,
    matchedKeywords: best.matched,
  };
}

function longest(words: string[]): string {
  return words.reduce((acc, w) => (w.length > acc.length ? w : acc), '');
}

// ---------------------------------------------------------------------------
// Doctors + slots
// ---------------------------------------------------------------------------

export async function getDoctor(id: string): Promise<Doctor | null> {
  await delay(300);
  return allDoctors().find((d) => d.id === id) ?? null;
}

export async function getDoctors(filters: DoctorFilters = {}): Promise<PagedDoctors> {
  await delay(450);
  const {
    specialityId,
    mode,
    division,
    district,
    area,
    maxFee,
    minExperience,
    gender,
    language,
    availability,
    query,
    sort = 'best_match',
    page = 1,
    pageSize = 6,
  } = filters;

  const today = todayISO();
  let list = allDoctors().filter((d) => {
    if (specialityId && d.specialityId !== specialityId) return false;
    if (mode && mode !== 'any' && d.mode !== mode && d.mode !== 'both') return false;
    if (division && d.division !== division) return false;
    if (district && d.district !== district) return false;
    if (area && d.area !== area) return false;
    if (maxFee && d.fee > maxFee) return false;
    if (minExperience && d.experienceYears < minExperience) return false;
    if (gender && gender !== 'any' && d.gender !== gender) return false;
    if (language && language !== 'any' && !d.languages.includes(language)) return false;
    if (query) {
      const q = query.toLowerCase();
      const hay = `${d.name_en} ${d.name_bn} ${d.degrees.join(' ')} ${d.area}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (availability && availability !== 'any') {
      if (availability === 'today' && !isAvailableOn(d, today)) return false;
      if (availability === 'tomorrow' && !isAvailableOn(d, addDaysISO(today, 1))) return false;
      if (availability === 'this_week' && !nextAvailableDate(d, 7)) return false;
    }
    return true;
  });

  if (sort === 'lowest_fee') {
    list = [...list].sort((a, b) => a.fee - b.fee);
  } else if (sort === 'earliest') {
    list = [...list].sort(
      (a, b) => daysUntil(nextAvailableDate(a, 14)) - daysUntil(nextAvailableDate(b, 14)),
    );
  } else {
    // best match: keep curated order, relevant names float up for a search query
    if (query) {
      const q = query.toLowerCase();
      list = [...list].sort((a, b) => score(b, q) - score(a, q));
    }
  }

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return { items: list.slice(start, start + pageSize), total, page: safePage, totalPages };
}

function score(doctor: Doctor, q: string): number {
  if (doctor.name_en.toLowerCase().includes(q) || doctor.name_bn.toLowerCase().includes(q)) return 2;
  return 1;
}

function isAvailableOn(doctor: Doctor, date: string): boolean {
  const day = weekdayOf(date);
  return doctor.schedule.some((row) => row.day === day);
}

/** First date (ISO) within `withinDays` where the doctor has a schedule row. */
export function nextAvailableDate(doctor: Doctor, withinDays = 7): string {
  const start = todayISO();
  for (let i = 0; i < withinDays; i += 1) {
    const date = addDaysISO(start, i);
    if (isAvailableOn(doctor, date)) return date;
  }
  return addDaysISO(start, withinDays);
}

function daysUntil(date: string): number {
  return Math.round((new Date(`${date}T00:00:00`).getTime() - new Date(`${todayISO()}T00:00:00`).getTime()) / 86_400_000);
}

export async function getSlots(doctorId: string, date: string): Promise<Slot[]> {
  await delay(300);
  const doctor = allDoctors().find((d) => d.id === doctorId);
  if (!doctor) return [];

  const day = weekdayOf(date);
  return doctor.schedule
    .filter((row) => row.day === day)
    .map((row) => {
      const capacity = row.capacity ?? 20;
      return {
        id: `${row.start}-${row.end}`,
        start: row.start,
        end: row.end,
        capacity,
        // deterministic demo load so repeat visits look stable
        booked: pseudoRandom(`${doctorId}${date}${row.start}`) % (capacity - 2),
      };
    });
}

function pseudoRandom(seed: string): number {
  let h = 7;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

// ---------------------------------------------------------------------------
// Appointments (localStorage demo state)
// ---------------------------------------------------------------------------

export async function createAppointment(input: Omit<Appointment, 'id' | 'serial' | 'status' | 'createdAt'>): Promise<Appointment> {
  await delay(500);
  const all = readAppointments();
  const serial = all.filter((a) => a.doctorId === input.doctorId && a.date === input.date && a.status !== 'cancelled').length + 1;

  const appointment: Appointment = {
    ...input,
    id: `apt-${Math.random().toString(36).slice(2, 10)}`,
    serial,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  writeAppointments([appointment, ...all]);
  return appointment;
}

export async function getMyAppointments(): Promise<Appointment[]> {
  await delay(350);
  const raw = typeof window !== 'undefined' ? window.localStorage.getItem(LS_APPOINTMENTS) : null;
  if (raw) {
    try {
      return JSON.parse(raw) as Appointment[];
    } catch {
      // fall through to reseed
    }
  }
  const seeded = sampleAppointments(todayISO(), addDaysISO);
  writeAppointments(seeded);
  return seeded;
}

export async function cancelAppointment(id: string): Promise<Appointment | null> {
  await delay(300);
  const all = readAppointments();
  const target = all.find((a) => a.id === id);
  if (!target) return null;
  const updated: Appointment = { ...target, status: 'cancelled' };
  writeAppointments(all.map((a) => (a.id === id ? updated : a)));
  return updated;
}

/** Demo-only: simulates the operations team confirming a request. */
export async function confirmAppointment(id: string): Promise<Appointment | null> {
  await delay(300);
  const all = readAppointments();
  const target = all.find((a) => a.id === id);
  if (!target) return null;
  const updated: Appointment = { ...target, status: 'confirmed' };
  writeAppointments(all.map((a) => (a.id === id ? updated : a)));
  return updated;
}

function readAppointments(): Appointment[] {
  if (typeof window === 'undefined') return [];
  const raw = window.localStorage.getItem(LS_APPOINTMENTS);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as Appointment[];
  } catch {
    return [];
  }
}

function writeAppointments(list: Appointment[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LS_APPOINTMENTS, JSON.stringify(list));
}

// ---------------------------------------------------------------------------
// Demo auth (phone + password). Passwords use a trivial demo hash — replace
// with bcrypt (or similar) server-side hashing when the real backend lands.
// ---------------------------------------------------------------------------

const LS_ACCOUNTS = 'pd_accounts';
const DEMO_OTP = '123456';
const PASSWORD_MIN = 6;

export const BD_PHONE_RE = /^01\d{9}$/;

interface DemoAccount {
  phone: string;
  name: string;
  passwordHash: string;
}

/** djb2-style hash, hex-encoded. Demo only — never use for real credentials. */
function hashPassword(password: string): string {
  let hash = 5381;
  for (let i = 0; i < password.length; i += 1) {
    hash = ((hash << 5) + hash + password.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function readAccounts(): DemoAccount[] {
  if (typeof window === 'undefined') return [];
  const raw = window.localStorage.getItem(LS_ACCOUNTS);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as DemoAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: DemoAccount[]): void {
  window.localStorage.setItem(LS_ACCOUNTS, JSON.stringify(accounts));
}

export function passwordIsValid(password: string): boolean {
  return password.length >= PASSWORD_MIN;
}

export async function login(phone: string, password: string): Promise<DemoUser | null> {
  await delay(450);
  if (!BD_PHONE_RE.test(phone)) return null;
  const account = readAccounts().find((a) => a.phone === phone);
  if (!account || account.passwordHash !== hashPassword(password)) return null;
  const user: DemoUser = { phone: account.phone, name: account.name };
  window.localStorage.setItem(LS_USER, JSON.stringify(user));
  return user;
}

export async function register(
  phone: string,
  name: string,
  password: string,
): Promise<{ user: DemoUser } | { error: 'phone_taken' }> {
  await delay(450);
  const accounts = readAccounts();
  if (accounts.some((a) => a.phone === phone)) return { error: 'phone_taken' };
  const account: DemoAccount = { phone, name: name.trim(), passwordHash: hashPassword(password) };
  writeAccounts([...accounts, account]);
  const user: DemoUser = { phone: account.phone, name: account.name };
  window.localStorage.setItem(LS_USER, JSON.stringify(user));
  return { user };
}

/** Demo forgot-password: false when no account exists for the number. */
export async function requestPasswordReset(phone: string): Promise<boolean> {
  await delay(450);
  return readAccounts().some((a) => a.phone === phone);
}

/** Verifies the demo code (123456) and stores the new password hash. */
export async function resetPassword(phone: string, code: string, newPassword: string): Promise<boolean> {
  await delay(450);
  if (code !== DEMO_OTP) return false;
  const accounts = readAccounts();
  const account = accounts.find((a) => a.phone === phone);
  if (!account) return false;
  const updated = accounts.map((a) => (a.phone === phone ? { ...a, passwordHash: hashPassword(newPassword) } : a));
  writeAccounts(updated);
  return true;
}

export async function logout(): Promise<void> {
  await delay(150);
  window.localStorage.removeItem(LS_USER);
}

export async function getCurrentUser(): Promise<DemoUser | null> {
  await delay(150);
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(LS_USER);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DemoUser;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Admin panel (demo accounts — commission data stays behind this wall)
// ---------------------------------------------------------------------------

export async function adminLogin(username: string, password: string): Promise<AdminUser | null> {
  await delay(450);
  const account = ADMIN_ACCOUNTS[username.trim().toLowerCase()];
  if (!account || account.password !== password) return null;
  const user: AdminUser = { username: username.trim().toLowerCase(), role: account.role };
  window.localStorage.setItem(LS_ADMIN, JSON.stringify(user));
  return user;
}

export async function getAdmin(): Promise<AdminUser | null> {
  await delay(100);
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(LS_ADMIN);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

export async function adminLogout(): Promise<void> {
  await delay(100);
  window.localStorage.removeItem(LS_ADMIN);
}

/** Demo-only role switch (admin sees commission + income, staff does not). */
export async function setAdminRole(role: AdminRole): Promise<void> {
  const current = await getAdmin();
  if (!current) return;
  window.localStorage.setItem(LS_ADMIN, JSON.stringify({ ...current, role }));
}

export async function getStaff(): Promise<DemoStaff[]> {
  await delay(200);
  return staffMembers;
}

/** PRIVATE: per-doctor commission % (base rates + admin edits). */
export async function getCommissions(): Promise<Record<string, number>> {
  await delay(150);
  return { ...BASE_COMMISSIONS, ...readOverrides<number>(LS_COMMISSION_OVERRIDES) };
}

export async function setCommission(doctorId: string, percent: number): Promise<void> {
  await delay(150);
  const overrides = readOverrides<number>(LS_COMMISSION_OVERRIDES);
  overrides[doctorId] = percent;
  writeOverrides(LS_COMMISSION_OVERRIDES, overrides);
}

/** Admin: every appointment in the demo store (same store as patients see). */
export async function getAllAppointments(): Promise<Appointment[]> {
  await delay(350);
  const raw = typeof window !== 'undefined' ? window.localStorage.getItem(LS_APPOINTMENTS) : null;
  if (raw) {
    try {
      return JSON.parse(raw) as Appointment[];
    } catch {
      // fall through to seed
    }
  }
  const seeded = sampleAppointments(todayISO(), addDaysISO);
  writeAppointments(seeded);
  return seeded;
}

export async function upsertDoctor(doctor: Doctor): Promise<void> {
  await delay(300);
  const overrides = readOverrides<Doctor>(LS_DOCTOR_OVERRIDES);
  overrides[doctor.id] = doctor;
  writeOverrides(LS_DOCTOR_OVERRIDES, overrides);
}

export async function upsertSpeciality(speciality: Speciality): Promise<void> {
  await delay(300);
  const overrides = readOverrides<Speciality>(LS_SPECIALITY_OVERRIDES);
  overrides[speciality.id] = speciality;
  writeOverrides(LS_SPECIALITY_OVERRIDES, overrides);
}

export async function upsertSymptom(symptom: Symptom): Promise<void> {
  await delay(300);
  const overrides = readOverrides<Symptom>(LS_SYMPTOM_OVERRIDES);
  overrides[symptom.id] = symptom;
  writeOverrides(LS_SYMPTOM_OVERRIDES, overrides);
}

/** Admin-facing aliases for the shared appointment actions. */
export async function adminConfirmAppointment(id: string): Promise<Appointment | null> {
  return confirmAppointment(id);
}

export async function adminCancelAppointment(id: string): Promise<Appointment | null> {
  return cancelAppointment(id);
}

// ---------------------------------------------------------------------------
// Live chat (counselling) — localStorage-backed, cross-tab "live" via the
// window `storage` event plus a same-tab custom event on every write. In the
// demo the patient tab and the admin tab share one browser profile, so admin
// replies appear in the patient view in real time. Swap for WebSockets later.
// ---------------------------------------------------------------------------

const LS_CHAT_SESSIONS = 'pd_chat_sessions';
const LS_CHAT_MESSAGES = 'pd_chat_messages';
const CHATS_CHANGED_EVENT = 'pd-chats-changed';

interface ChatStore {
  sessions: ChatSession[];
  messages: ChatMessage[];
}

function readChats(): ChatStore {
  if (typeof window === 'undefined') return { sessions: [], messages: [] };
  const parse = <T,>(key: string): T[] => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as T[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  return { sessions: parse<ChatSession>(LS_CHAT_SESSIONS), messages: parse<ChatMessage>(LS_CHAT_MESSAGES) };
}

function writeChats(store: ChatStore): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LS_CHAT_SESSIONS, JSON.stringify(store.sessions));
  window.localStorage.setItem(LS_CHAT_MESSAGES, JSON.stringify(store.messages));
  window.dispatchEvent(new CustomEvent(CHATS_CHANGED_EVENT));
}

/** Subscribe to chat changes from any tab (or this one). Returns unsubscribe. */
export function subscribeToChats(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (event: Event): void => {
    if (event instanceof StorageEvent && event.key && event.key !== LS_CHAT_SESSIONS && event.key !== LS_CHAT_MESSAGES) {
      return;
    }
    callback();
  };
  window.addEventListener('storage', handler);
  window.addEventListener(CHATS_CHANGED_EVENT, handler);
  return () => {
    window.removeEventListener('storage', handler);
    window.removeEventListener(CHATS_CHANGED_EVENT, handler);
  };
}

export async function startChatSession(input: {
  patientName: string;
  phone: string;
  specialityId?: string;
  problem: string;
  greetingText: string;
}): Promise<{ session: ChatSession; messages: ChatMessage[] }> {
  await delay(400);
  const store = readChats();
  const now = new Date().toISOString();
  const session: ChatSession = {
    id: `chat-${Math.random().toString(36).slice(2, 10)}`,
    patientName: input.patientName.trim(),
    phone: input.phone.trim(),
    status: 'open',
    specialityId: input.specialityId,
    contextProblem: input.problem.trim(),
    createdAt: now,
    lastMessageAt: now,
    agentUnread: 1,
  };
  const first: ChatMessage = {
    id: `msg-${Math.random().toString(36).slice(2, 10)}`,
    sessionId: session.id,
    from: 'patient',
    text: input.problem.trim(),
    at: now,
  };
  const greeting: ChatMessage = {
    id: `msg-${Math.random().toString(36).slice(2, 10)}`,
    sessionId: session.id,
    from: 'agent',
    text: input.greetingText,
    at: new Date(Date.now() + 900).toISOString(),
  };
  writeChats({ sessions: [session, ...store.sessions], messages: [...store.messages, first, greeting] });
  return { session, messages: [first, greeting] };
}

export async function getChatMessages(sessionId: string): Promise<ChatMessage[]> {
  await delay(150);
  return readChats()
    .messages.filter((m) => m.sessionId === sessionId)
    .sort((a, b) => (a.at < b.at ? -1 : 1));
}

export async function sendChatMessage(
  sessionId: string,
  from: 'patient' | 'agent',
  text: string,
): Promise<ChatMessage> {
  await delay(120);
  const store = readChats();
  const trimmed = text.trim();
  const message: ChatMessage = {
    id: `msg-${Math.random().toString(36).slice(2, 10)}`,
    sessionId,
    from,
    text: trimmed,
    at: new Date().toISOString(),
  };
  const sessions = store.sessions.map((s) =>
    s.id === sessionId
      ? { ...s, lastMessageAt: message.at, agentUnread: from === 'patient' ? s.agentUnread + 1 : s.agentUnread }
      : s,
  );
  writeChats({ sessions, messages: [...store.messages, message] });
  return message;
}

export async function getChatSessions(): Promise<ChatSession[]> {
  await delay(200);
  return readChats().sessions.sort((a, b) => (a.lastMessageAt < b.lastMessageAt ? 1 : -1));
}

export async function getChatSession(id: string): Promise<ChatSession | null> {
  await delay(120);
  return readChats().sessions.find((s) => s.id === id) ?? null;
}

export async function markChatReadByAgent(id: string): Promise<void> {
  const store = readChats();
  const sessions = store.sessions.map((s) => (s.id === id ? { ...s, agentUnread: 0 } : s));
  writeChats({ ...store, sessions });
}

export async function closeChatSession(id: string): Promise<ChatSession | null> {
  await delay(200);
  const store = readChats();
  let updated: ChatSession | null = null;
  const sessions = store.sessions.map((s) => {
    if (s.id !== id) return s;
    updated = { ...s, status: 'closed' as const, agentUnread: 0 };
    return updated;
  });
  writeChats({ ...store, sessions });
  return updated;
}
