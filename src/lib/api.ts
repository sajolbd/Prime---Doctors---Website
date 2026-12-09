import { doctors as doctorData } from '@/data/doctors';
import { sampleAppointments } from '@/data/appointments';
import { specialities as specialityData } from '@/data/specialities';
import { symptoms as symptomData } from '@/data/symptoms';
import { addDaysISO, todayISO, weekdayOf } from '@/lib/date';
import type {
  Appointment,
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
const DEMO_OTP = '123456';

function delay(ms = 350): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Reference data (pure, server-safe)
// ---------------------------------------------------------------------------

export async function getSpecialities(): Promise<Speciality[]> {
  await delay(150);
  return specialityData;
}

export async function getSymptoms(): Promise<Symptom[]> {
  await delay(150);
  return symptomData;
}

export function popularSymptoms(): Symptom[] {
  return symptomData.filter((s) => s.popular);
}

/** Division > district > area tree used by the doctors page location filter. */
export async function getLocations(): Promise<LocationNode[]> {
  await delay(150);
  const tree = new Map<string, Map<string, Set<string>>>();
  for (const d of doctorData) {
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
  const fees = doctorData.map((d) => d.fee);
  return { min: Math.min(...fees), max: Math.max(...fees) };
}

// ---------------------------------------------------------------------------
// Suggestion (rule-based keyword triage — guidance, never a diagnosis)
// ---------------------------------------------------------------------------

export async function suggestSpeciality(text: string): Promise<SpecialitySuggestion> {
  await delay(400);
  const q = text.toLowerCase().trim();
  if (!q) return { specialityId: null, emergency: false, matchedKeywords: [] };

  const matches = symptomData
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
  return doctorData.find((d) => d.id === id) ?? null;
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
  let list = doctorData.filter((d) => {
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
  const doctor = doctorData.find((d) => d.id === doctorId);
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
// Demo auth (phone + OTP 123456)
// ---------------------------------------------------------------------------

export async function login(phone: string, otp: string): Promise<DemoUser | null> {
  await delay(450);
  if (otp !== DEMO_OTP) return null;
  if (!/^01\d{9}$/.test(phone)) return null;
  const user: DemoUser = { phone };
  window.localStorage.setItem(LS_USER, JSON.stringify(user));
  return user;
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
