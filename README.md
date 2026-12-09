# PrimeDoctors — Website

Online doctor finder + primary counselling + appointment booking frontend for Bangladesh.
Next.js (App Router) + TypeScript + Tailwind CSS v4 + next-intl (EN/BN) + next-themes (dark mode).

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000 (redirects to /en)
npm run build      # production build
npm run typecheck  # tsc --noEmit
```

### Note for this machine (NTFS mount)

The project lives on an NTFS drive that intermittently drops file writes under
parallel I/O, which can corrupt `.next` vendor chunks and manifests during
`next build` / `next start`. Workaround in place:

- `node_modules` is a symlink to `/home/shamim-ahsan/pd-ext4/node_modules`
  (ext4 copy; the original folder is kept at
  `/home/shamim-ahsan/pd-ext4/node_modules-ntfs-bak`). After adding
  dependencies, re-copy or re-run `npm install` into that ext4 location.
- Build with a larger heap, the fast ext4 reads make build workers spikier:
  `NODE_OPTIONS="--max-old-space-size=3072" npm run build`
- `.next` must stay a real directory inside the project (not a symlink) so
  server chunks can resolve modules. If builds fail with random
  `MODULE_NOT_FOUND`, delete `.next` and rebuild.

## Structure

```
src/
  app/[locale]/    # routed pages (en/bn)
  components/
    ui/            # reusable primitives (Button, Card, Input, Modal, ...)
    layout/        # Navbar, Footer, toggles
  i18n/            # next-intl routing + request config
  lib/             # api layer (Phase 2), digits (Bangla numerals), utils
  data/            # mock data (Phase 2)
  hooks/
messages/          # en.json / bn.json — ALL user-visible strings live here
```

## Language & theme

- EN | বাং toggle in the navbar; next-intl persists the choice (NEXT_LOCALE cookie).
- Bangla mode: Hind Siliguri font, 1.7 line-height, Bangla numerals via `src/lib/digits.ts`.
- Dark mode: next-themes (light/dark/system), tokens in `src/app/globals.css`.

## Fonts (self-hosted)

`next/font/local` serves Hind Siliguri (300–700) and Inter Variable from `src/fonts/` —
no Google Fonts network dependency at build or runtime. The `vendor-chunks` +
`next/font` build failures seen on this machine (MODULE_NOT_FOUND / ETIMEDOUT) were
caused by the NTFS mount and an unreachable fonts.googleapis.com; both are resolved
by the self-hosted files. If a build still breaks with random missing modules,
delete `.next` and rebuild.

## Design tokens

Single source: CSS variables in `src/app/globals.css`, exposed to Tailwind via `@theme inline`.
Primary `#0E9F8E`, navy `#12324A`, CTA orange `#F59E0B` (Book Appointment buttons ONLY),
danger red `#D93025` (emergency warnings ONLY). 60/30/10 usage rule.

## Swapping the mock API for a real backend

Every page and component talks **only** to the async functions in `src/lib/api.ts` —
UI code never imports mock data directly. To go live:

1. Replace each mock function body with a real call (axios/fetch). Keep the exact
   function signatures and return types from `src/types/` so no UI change is needed.
2. Point to your backend via `NEXT_PUBLIC_API_BASE_URL` in `.env.local` and build
   request helpers (e.g. a small `apiFetch<T>(path, init)` wrapper that prepends the
   base URL, sends cookies with `credentials: 'include'`, and unwraps JSON).
3. Remove the fake `delay()` calls and all `window.localStorage` persistence from
   `src/lib/api.ts`. Session state (patient OTP login, admin login) then comes from
   real httpOnly-cookie endpoints instead of `pd_user` / `pd_admin` keys.
4. Keep the two **aliases** pointing at your real endpoints:
   `adminConfirmAppointment` / `adminCancelAppointment` currently delegate to the
   patient-facing confirm/cancel — map them to staff-scoped routes when the backend
   adds role checks.

### Function inventory → suggested REST mapping

| Mock function | Suggested endpoint | Notes |
| --- | --- | --- |
| `getSpecialities` | `GET /specialities` | public |
| `getSymptoms`, `popularSymptoms` | `GET /symptoms`, `GET /symptoms/popular` | public triage rules |
| `suggestSpeciality` | `POST /triage` | keyword match server-side, returns specialty + urgency |
| `getLocations`, `getFeeBounds` | `GET /meta/locations`, `GET /meta/fee-bounds` | filter facets |
| `getDoctors` | `GET /doctors?speciality=&area=&page=` | filters map 1:1 to query params |
| `getDoctor` | `GET /doctors/:id` | public profile, no commission fields |
| `nextAvailableDate`, `getSlots` | `GET /doctors/:id/slots?date=` | per (doctor, date, shift) availability |
| `createAppointment` | `POST /appointments` | returns pending appointment + serial note |
| `getMyAppointments` | `GET /appointments/mine` | httpOnly cookie session |
| `confirmAppointment` | `POST /appointments/:id/confirm` | payment success or staff confirm |
| `cancelAppointment` | `POST /appointments/:id/cancel` | free until T-24h |
| `login`, `logout`, `getCurrentUser` | `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/logout`, `GET /auth/me` | phone OTP, httpOnly cookies |
| `getAllAppointments` | `GET /admin/appointments` | staff role required |
| `upsertDoctor`, `upsertSpeciality`, `upsertSymptom` | `POST/PUT /admin/...` | staff role required |
| `getCommissions`, `setCommission` | `GET/PUT /admin/commissions/:doctorId` | **admin role only — never expose to patients or doctors** |
| `getStaff`, `adminLogin`, `getAdmin`, `setAdminRole` | `GET /admin/staff`, `POST /admin/auth/login`, ... | demo role switch disappears with real auth |

### Demo-only behaviour to remove at integration time

- `localStorage` keys: `pd_appointments`, `pd_user`, `pd_admin`,
  `pd_doctor_overrides`, `pd_speciality_overrides`, `pd_symptom_overrides`,
  `pd_commission_overrides`.
- Demo OTP `123456`, demo admin accounts (`admin/admin123`, `staff/staff123`).
- The "simulate confirm" button on My appointments (so the confirmed state with the
  big serial can be seen without a payment gateway).

