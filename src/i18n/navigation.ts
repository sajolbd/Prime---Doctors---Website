import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

/**
 * Locale-aware navigation primitives. `Link`, `useRouter` and `usePathname`
 * from here keep the active locale on every internal navigation, so users
 * never get bounced back to the default language by the middleware.
 */
export const { Link, useRouter, usePathname } = createNavigation(routing);
