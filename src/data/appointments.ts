import type { Appointment } from '@/types';

/**
 * Seed shown the first time "My appointments" opens in the demo.
 * Dates are computed relative to "today" when the seed is written.
 */
export function sampleAppointments(today: string, addDays: (date: string, n: number) => string): Appointment[] {
  return [
    {
      id: 'apt-demo-1',
      doctorId: 'd-01',
      date: addDays(today, 1),
      slot: '17:00-21:00',
      serial: 3,
      patientName: 'Demo User',
      phone: '01712345678',
      problem: 'Chest discomfort while walking',
      mode: 'physical',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'apt-demo-2',
      doctorId: 'd-03',
      date: addDays(today, -4),
      slot: '17:00-20:00',
      serial: 5,
      patientName: 'Demo User',
      phone: '01712345678',
      problem: 'Itching on both arms',
      mode: 'physical',
      status: 'completed',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'apt-demo-3',
      doctorId: 'd-17',
      date: addDays(today, 3),
      slot: '17:00-20:00',
      serial: 2,
      patientName: 'Demo User',
      phone: '01712345678',
      problem: 'Fever for 3 days',
      mode: 'physical',
      status: 'pending',
      createdAt: new Date().toISOString(),
    },
  ];
}
