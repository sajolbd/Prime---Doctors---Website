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

## Design tokens

Single source: CSS variables in `src/app/globals.css`, exposed to Tailwind via `@theme inline`.
Primary `#0E9F8E`, navy `#12324A`, CTA orange `#F59E0B` (Book Appointment buttons ONLY),
danger red `#D93025` (emergency warnings ONLY). 60/30/10 usage rule.

## Swapping the mock API for a real backend (Phase 2+)

All pages talk only to functions in `src/lib/api.ts`. To go live later:

1. Replace each mock function body with a real call (axios/fetch) — keep the same
   function signatures and return types (`src/types/`).
2. Point to your backend base URL via `NEXT_PUBLIC_API_BASE_URL` in `.env.local`.
3. Remove the fake delay + localStorage persistence inside `src/lib/api.ts`.
No page or component changes are needed — UI code never imports mock data directly.
