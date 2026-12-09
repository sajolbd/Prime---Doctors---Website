/**
 * PRIVATE — per-doctor commission rates (percent of the consultation fee).
 * This data must never reach any public/patient-facing surface. It is only
 * read by the admin panel (/admin) through getCommissions().
 */
export const BASE_COMMISSIONS: Record<string, number> = {
  'd-01': 20,
  'd-02': 15,
  'd-03': 18,
  'd-04': 22,
  'd-05': 15,
  'd-06': 20,
  'd-07': 25,
  'd-08': 15,
  'd-09': 18,
  'd-10': 20,
  'd-11': 15,
  'd-12': 22,
  'd-13': 18,
  'd-14': 20,
  'd-15': 15,
  'd-16': 25,
  'd-17': 18,
  'd-18': 20,
  'd-19': 15,
  'd-20': 22,
};

/** Demo admin accounts (username/password shown on the admin login card). */
export const ADMIN_ACCOUNTS: Record<string, { password: string; role: 'admin' | 'staff' }> = {
  admin: { password: 'admin123', role: 'admin' },
  staff: { password: 'staff123', role: 'staff' },
};
