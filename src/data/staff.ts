import type { DemoStaff } from '@/types';

/** Demo operations staff shown in the admin Staff section (read-only). */
export const staffMembers: DemoStaff[] = [
  { id: 'st-01', name: 'Rahim Uddin', role: 'admin', phone: '01711000001', active: true },
  { id: 'st-02', name: 'Nusrat Jahan', role: 'staff', phone: '01711000002', active: true },
  { id: 'st-03', name: 'Kamal Hossain', role: 'staff', phone: '01711000003', active: true },
  { id: 'st-04', name: 'Sadia Islam', role: 'staff', phone: '01711000004', active: false },
];
