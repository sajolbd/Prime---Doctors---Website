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
 * BACKEND API LAYER — the only module pages/components are allowed to call for
 * data. All functions talk to the Express + MongoDB backend (see
 * "Prime Doctors - Backend"). Signatures match the previous mock layer, so the
 * UI did not have to change.
 */

// NEXT_PUBLIC_API_URL overrides the backend origin (set locally in .env.local).
// On Vercel (including client bundles where process.env.VERCEL is undefined),
// fall back to the deployed backend whenever not running on localhost.
const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? 'https://prime-doctors-backend.vercel.app'
    : process.env.VERCEL === '1'
      ? 'https://prime-doctors-backend.vercel.app'
      : 'http://localhost:4000')
).replace(/\/+$/, '');

export const AUTH_CHANGE_EVENT = 'pd-auth-change';

function notifyAuthChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

/**
 * Auth is dual-mode: the backend sets a cookie AND returns the JWT in the
 * login/register response body. Tokens are kept in localStorage and sent as
 * an Authorization: Bearer header, so sign-in survives browsers that block
 * the cross-site cookie (Safari ITP, Brave shields, strict Chrome settings).
 * Separate keys for the patient and website-admin sessions, mirroring the
 * backend's two cookie names.
 */
const USER_TOKEN_KEY = 'pd_user_token';
const ADMIN_TOKEN_KEY = 'pd_admin_token';

function readStoredToken(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage unavailable
  }
}

function storeToken(key: string, token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) window.localStorage.setItem(key, token);
    else window.localStorage.removeItem(key);
  } catch {
    // storage unavailable — cookie auth still works
  }
}

function tokenKeyForPath(path: string): string {
  return path.startsWith('/api/admin') ? ADMIN_TOKEN_KEY : USER_TOKEN_KEY;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(`API ${status}: ${code}`);
    this.status = status;
    this.code = code;
  }
}

type QueryValue = string | number | boolean | undefined;

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = `${API_URL}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '' && value !== 'any') params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; query?: Record<string, QueryValue> } = {},
): Promise<T> {
  const { method = 'GET', body, query } = options;
  const headers: Record<string, string> = {};
  const token = readStoredToken(tokenKeyForPath(path));
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(buildUrl(path, query), {
    method,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });

  if (!response.ok) {
    let code = 'http_error';
    try {
      const parsed = (await response.json()) as { error?: string };
      if (parsed?.error) code = parsed.error;
    } catch {
      // non-JSON error body
    }
    throw new ApiError(response.status, code);
  }

  return (await response.json()) as T;
}

/** Swallows expected failures (404, 401, offline) into a fallback value. */
async function softRequest<T>(fallback: T, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404)) {
      return fallback;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) return fallback;
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------

export async function getSpecialities(): Promise<Speciality[]> {
  return softRequest<Speciality[]>([], async () => {
    const data = await request<{ items: Speciality[] }>('/api/specialities');
    return data.items;
  });
}

export async function getSymptoms(): Promise<Symptom[]> {
  return softRequest<Symptom[]>([], async () => {
    const data = await request<{ items: Symptom[] }>('/api/symptoms');
    return data.items;
  });
}

export async function popularSymptoms(): Promise<Symptom[]> {
  const all = await getSymptoms();
  return all.filter((s) => s.popular);
}

/** Division > district > area tree used by the doctors page location filter. */
export async function getLocations(): Promise<LocationNode[]> {
  return softRequest<LocationNode[]>([], async () => {
    const data = await request<{ items: LocationNode[] }>('/api/meta/locations');
    return data.items;
  });
}

/** Smallest and largest consultation fee across all doctors (slider bounds). */
export async function getFeeBounds(): Promise<FeeBounds> {
  return softRequest<FeeBounds>({ min: 0, max: 5000 }, () => request<FeeBounds>('/api/meta/fee-bounds'));
}

// ---------------------------------------------------------------------------
// Suggestion (rule-based keyword triage — guidance, never a diagnosis)
// ---------------------------------------------------------------------------

export async function suggestSpeciality(text: string): Promise<SpecialitySuggestion> {
  return request<SpecialitySuggestion>('/api/meta/suggest', { query: { q: text } });
}

// ---------------------------------------------------------------------------
// Doctors + slots
// ---------------------------------------------------------------------------

export async function getDoctor(id: string): Promise<Doctor | null> {
  return softRequest<Doctor | null>(null, () => request<Doctor>(`/api/doctors/${id}`));
}

export async function getDoctors(filters: DoctorFilters = {}): Promise<PagedDoctors> {
  return request<PagedDoctors>('/api/doctors', {
    query: {
      specialityId: filters.specialityId,
      mode: filters.mode,
      division: filters.division,
      district: filters.district,
      area: filters.area,
      maxFee: filters.maxFee,
      minExperience: filters.minExperience,
      gender: filters.gender,
      language: filters.language,
      availability: filters.availability,
      query: filters.query,
      sort: filters.sort,
      page: filters.page,
      pageSize: filters.pageSize,
    },
  });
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

export async function getSlots(doctorId: string, date: string): Promise<Slot[]> {
  return softRequest<Slot[]>([], async () => {
    const data = await request<{ items: Slot[] }>(`/api/doctors/${doctorId}/slots`, { query: { date } });
    return data.items;
  });
}

// ---------------------------------------------------------------------------
// Appointments
// ---------------------------------------------------------------------------

export async function createAppointment(
  input: Omit<Appointment, 'id' | 'serial' | 'status' | 'createdAt'>,
): Promise<Appointment> {
  return request<Appointment>('/api/appointments', { method: 'POST', body: input });
}

export async function getMyAppointments(): Promise<Appointment[]> {
  return softRequest<Appointment[]>([], async () => {
    const data = await request<{ items: Appointment[] }>('/api/appointments/mine');
    return data.items;
  });
}

export async function cancelAppointment(id: string): Promise<Appointment | null> {
  return softRequest<Appointment | null>(null, () =>
    request<Appointment>(`/api/appointments/${id}/cancel`, { method: 'PATCH' }),
  );
}

/** Operations confirm — demo parity: the appointment owner may confirm. */
export async function confirmAppointment(id: string): Promise<Appointment | null> {
  return softRequest<Appointment | null>(null, () =>
    request<Appointment>(`/api/appointments/${id}/confirm`, { method: 'PATCH' }),
  );
}

// ---------------------------------------------------------------------------
// Auth (patients) — phone + password, JWT in an httpOnly cookie
// ---------------------------------------------------------------------------

export const BD_PHONE_RE = /^01\d{9}$/;

const BN_TO_EN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/** Normalizes Bangla digits, spaces/dashes, and +880/880 prefixes into 01XXXXXXXXX. */
export function normalizeBdPhone(input: string): string {
  const ascii = input.replace(/[০-৯]/g, (d) => BN_TO_EN_DIGITS[d] ?? d);
  const cleaned = ascii.replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+880')) return cleaned.slice(3);
  if (cleaned.startsWith('880') && cleaned.length === 13) return cleaned.slice(2);
  return cleaned;
}

export function passwordIsValid(password: string): boolean {
  return password.length >= 6;
}

export async function login(phone: string, password: string): Promise<DemoUser | null> {
  return softRequest<DemoUser | null>(null, async () => {
    const data = await request<{ user: DemoUser; token?: string }>('/api/auth/login', {
      method: 'POST',
      body: { phone: normalizeBdPhone(phone), password },
    });
    if (data.token) storeToken(USER_TOKEN_KEY, data.token);
    notifyAuthChange();
    return data.user;
  });
}

export type RegisterErrorCode =
  | 'phone_taken'
  | 'invalid_phone'
  | 'invalid_name'
  | 'invalid_password'
  | 'unknown_error';

export async function register(
  phone: string,
  name: string,
  password: string,
): Promise<{ user: DemoUser } | { error: RegisterErrorCode }> {
  try {
    const data = await request<{ user: DemoUser; token?: string }>('/api/auth/register', {
      method: 'POST',
      body: { phone: normalizeBdPhone(phone), name: name.trim(), password },
    });
    if (data.token) storeToken(USER_TOKEN_KEY, data.token);
    notifyAuthChange();
    return { user: data.user };
  } catch (error) {
    if (error instanceof ApiError) {
      if (
        error.code === 'phone_taken' ||
        error.code === 'invalid_phone' ||
        error.code === 'invalid_name' ||
        error.code === 'invalid_password'
      ) {
        return { error: error.code };
      }
    }
    return { error: 'unknown_error' };
  }
}

/** Demo forgot-password: false when no account exists for the number. */
export async function requestPasswordReset(phone: string): Promise<boolean> {
  try {
    const data = await request<{ exists: boolean }>('/api/auth/forgot', {
      method: 'POST',
      body: { phone: normalizeBdPhone(phone) },
    });
    return data.exists;
  } catch {
    return false;
  }
}

/** Verifies the demo code and stores the new password. */
export async function resetPassword(phone: string, code: string, newPassword: string): Promise<boolean> {
  try {
    await request('/api/auth/reset', {
      method: 'POST',
      body: { phone: normalizeBdPhone(phone), code, newPassword },
    });
    return true;
  } catch {
    return false;
  }
}

export async function logout(): Promise<void> {
  storeToken(USER_TOKEN_KEY, null);
  notifyAuthChange();
  await request('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
}

export async function getCurrentUser(): Promise<DemoUser | null> {
  const user = await softRequest<DemoUser | null>(null, async () => {
    const data = await request<{ user: DemoUser | null }>('/api/auth/me');
    return data.user;
  });
  if (!user && readStoredToken(USER_TOKEN_KEY)) {
    storeToken(USER_TOKEN_KEY, null); // stale token — drop it
  }
  return user;
}

// ---------------------------------------------------------------------------
// Admin panel (staff accounts; commissions stay behind this wall)
// ---------------------------------------------------------------------------

export async function adminLogin(username: string, password: string): Promise<AdminUser | null> {
  return softRequest<AdminUser | null>(null, async () => {
    const data = await request<{ user: AdminUser; token?: string }>('/api/admin/login', {
      method: 'POST',
      body: { username, password },
    });
    if (data.token) storeToken(ADMIN_TOKEN_KEY, data.token);
    return data.user;
  });
}

export async function getAdmin(): Promise<AdminUser | null> {
  const user = await softRequest<AdminUser | null>(null, async () => {
    const data = await request<{ user: AdminUser | null }>('/api/admin/me');
    return data.user;
  });
  if (!user && readStoredToken(ADMIN_TOKEN_KEY)) {
    storeToken(ADMIN_TOKEN_KEY, null); // stale token — drop it
  }
  if (!user) return null;
  if (typeof window !== 'undefined') {
    const demoRole = window.sessionStorage.getItem('pd_admin_role_demo');
    if (demoRole === 'admin' || demoRole === 'staff') return { ...user, role: demoRole };
  }
  return user;
}

export async function adminLogout(): Promise<void> {
  storeToken(ADMIN_TOKEN_KEY, null);
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem('pd_admin_role_demo');
    } catch {
      // ignore
    }
  }
  await request('/api/admin/logout', { method: 'POST' }).catch(() => undefined);
}

/**
 * Demo-only role switcher for the panel UI (admin sees commission + income,
 * staff does not). The backend still enforces real permissions per account.
 */
export async function setAdminRole(role: AdminRole): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem('pd_admin_role_demo', role);
  } catch {
    // private mode — ignore
  }
}

export async function getStaff(): Promise<DemoStaff[]> {
  return softRequest<DemoStaff[]>([], async () => {
    const data = await request<{ items: DemoStaff[] }>('/api/staff');
    return data.items;
  });
}

export async function createStaff(
  input: { name: string; role: AdminRole; phone: string; active: boolean; username: string; password: string },
): Promise<DemoStaff | null> {
  return request<DemoStaff>('/api/staff', { method: 'POST', body: input });
}

export async function updateStaff(
  id: string,
  input: { name: string; role: AdminRole; phone: string; active: boolean; password?: string },
): Promise<DemoStaff | null> {
  return request<DemoStaff>(`/api/staff/${id}`, { method: 'PUT', body: input });
}

export async function deleteStaff(id: string): Promise<boolean> {
  try {
    await request(`/api/staff/${id}`, { method: 'DELETE' });
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'last_admin') return false;
    throw error;
  }
}

/** PRIVATE: per-doctor commission % (admin edits). */
export async function getCommissions(): Promise<Record<string, number>> {
  return softRequest<Record<string, number>>({}, () => request<Record<string, number>>('/api/commissions'));
}

export async function setCommission(doctorId: string, percent: number): Promise<void> {
  await request(`/api/commissions/${doctorId}`, { method: 'PUT', body: { percent } });
}

/** Admin: every appointment in the system. */
export async function getAllAppointments(): Promise<Appointment[]> {
  return softRequest<Appointment[]>([], async () => {
    const data = await request<{ items: Appointment[] }>('/api/appointments');
    return data.items;
  });
}

// ---------------------------------------------------------------------------
// CRUD upserts + deletes (admin)
// ---------------------------------------------------------------------------

export async function upsertDoctor(doctor: Doctor): Promise<Doctor | null> {
  const isUpdate = Boolean(doctor.id);
  return request<Doctor>(isUpdate ? `/api/doctors/${doctor.id}` : '/api/doctors', {
    method: isUpdate ? 'PUT' : 'POST',
    body: doctor,
  });
}

export async function deleteDoctor(id: string): Promise<boolean> {
  try {
    await request(`/api/doctors/${id}`, { method: 'DELETE' });
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'has_appointments') return false;
    throw error;
  }
}

export async function upsertSpeciality(speciality: Speciality): Promise<Speciality | null> {
  const isUpdate = Boolean(speciality.id);
  return request<Speciality>(isUpdate ? `/api/specialities/${speciality.id}` : '/api/specialities', {
    method: isUpdate ? 'PUT' : 'POST',
    body: speciality,
  });
}

export async function deleteSpeciality(id: string): Promise<boolean> {
  try {
    await request(`/api/specialities/${id}`, { method: 'DELETE' });
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'in_use') return false;
    throw error;
  }
}

export async function upsertSymptom(symptom: Symptom): Promise<Symptom | null> {
  const isUpdate = Boolean(symptom.id);
  return request<Symptom>(isUpdate ? `/api/symptoms/${symptom.id}` : '/api/symptoms', {
    method: isUpdate ? 'PUT' : 'POST',
    body: symptom,
  });
}

export async function deleteSymptom(id: string): Promise<boolean> {
  await request(`/api/symptoms/${id}`, { method: 'DELETE' });
  return true;
}

/** Admin-facing aliases for the shared appointment actions. */
export async function adminConfirmAppointment(id: string): Promise<Appointment | null> {
  return request<Appointment>(`/api/appointments/${id}/status`, {
    method: 'PATCH',
    body: { status: 'confirmed' },
  }).catch(() => null);
}

export async function adminCancelAppointment(id: string): Promise<Appointment | null> {
  return request<Appointment>(`/api/appointments/${id}/status`, {
    method: 'PATCH',
    body: { status: 'cancelled' },
  }).catch(() => null);
}

// ---------------------------------------------------------------------------
// Live chat (counselling) — server-backed with client polling for "live" feel.
// ---------------------------------------------------------------------------

const CHAT_POLL_MS = 3000;

/** Poll the backend so patient and agent views stay near-real-time. */
export function subscribeToChats(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const timer = window.setInterval(() => callback(), CHAT_POLL_MS);
  return () => window.clearInterval(timer);
}

export async function startChatSession(input: {
  patientName: string;
  phone: string;
  specialityId?: string;
  problem: string;
  greetingText: string;
}): Promise<{ session: ChatSession; messages: ChatMessage[] }> {
  return request<{ session: ChatSession; messages: ChatMessage[] }>('/api/chats', { method: 'POST', body: input });
}

export async function getChatMessages(sessionId: string): Promise<ChatMessage[]> {
  return softRequest<ChatMessage[]>([], async () => {
    const data = await request<{ items: ChatMessage[] }>(`/api/chats/${sessionId}/messages`);
    return data.items;
  });
}

export async function sendChatMessage(
  sessionId: string,
  from: 'patient' | 'agent',
  text: string,
): Promise<ChatMessage> {
  const path = from === 'agent' ? `/api/chats/${sessionId}/reply` : `/api/chats/${sessionId}/messages`;
  return request<ChatMessage>(path, { method: 'POST', body: { text } });
}

export async function getChatSessions(): Promise<ChatSession[]> {
  return softRequest<ChatSession[]>([], async () => {
    const data = await request<{ items: ChatSession[] }>('/api/chats');
    return data.items;
  });
}

export async function getChatSession(id: string): Promise<ChatSession | null> {
  return softRequest<ChatSession | null>(null, () => request<ChatSession>(`/api/chats/${id}`));
}

export async function markChatReadByAgent(id: string): Promise<void> {
  await request(`/api/chats/${id}/read`, { method: 'PATCH' }).catch(() => undefined);
}

export async function closeChatSession(id: string): Promise<ChatSession | null> {
  return softRequest<ChatSession | null>(null, () =>
    request<ChatSession>(`/api/chats/${id}/close`, { method: 'PATCH' }),
  );
}

// ---------------------------------------------------------------------------
// CMS — site content sections (hero, banner, contact) editable from the panel
// ---------------------------------------------------------------------------

export type CmsContent = Record<string, Record<string, string>>;

export async function getCmsContent(): Promise<CmsContent> {
  return softRequest<CmsContent>({}, () => request<CmsContent>('/api/cms'));
}

export async function updateCmsSection(
  key: string,
  values: Record<string, string>,
): Promise<CmsContent[string] | null> {
  return request<{ key: string; values: Record<string, string> }>(`/api/cms/${key}`, {
    method: 'PUT',
    body: { values },
  }).then((r) => r.values);
}
