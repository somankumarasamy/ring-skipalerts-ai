import { DemoClip } from '../types';

// Hackathon demo clips (30–60s videos) used by the Simulator panel.
export const DEMO_CLIPS: DemoClip[] = [
  // --- TRASH USE CASE (5 Videos) ---
  {
    id: 'trash_missed',
    category: 'Trash',
    title: 'Missed: Trash Day',
    description: 'Friday 8 AM. Bins absent. Alert expected.',
    filename: 'trash_missed.mp4',
    context: { isActive: true, dayOfWeek: 'Friday', timeOfDay: '08:00' }
  },
  {
    id: 'trash_success_1',
    category: 'Trash',
    title: 'Success: Week 1',
    description: 'Thursday Night. Bins present.',
    filename: 'trash_success_1.mp4',
    context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '20:00' }
  },
  {
    id: 'trash_success_2',
    category: 'Trash',
    title: 'Success: Week 2',
    description: 'Thursday Night. Bins present.',
    filename: 'trash_success_2.mp4',
    context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '20:15' }
  },
  {
    id: 'trash_success_3',
    category: 'Trash',
    title: 'Success: Week 3',
    description: 'Thursday Night. Bins present.',
    filename: 'trash_success_3.mp4',
    context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '19:45' }
  },
  {
    id: 'trash_success_4',
    category: 'Trash',
    title: 'Success: Week 4',
    description: 'Thursday Night. Bins present.',
    filename: 'trash_success_4.mp4',
    context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '21:00' }
  },

  // --- MAIL USE CASE (5 Videos) ---
  {
    id: 'mail_missed',
    category: 'Mail',
    title: 'Missed: Mail Overflow',
    description: 'Mailbox full. Not checked for 3 days.',
    filename: 'mail_missed.mp4',
    context: { isActive: true, dayOfWeek: 'Wednesday', timeOfDay: '17:00', simulatedDuration: '3 days' }
  },
  {
    id: 'mail_success_1',
    category: 'Mail',
    title: 'Success: Week 1',
    description: 'Mail retrieval detected.',
    filename: 'mail_success_1.mp4',
    context: { isActive: true, dayOfWeek: 'Monday', timeOfDay: '14:30' }
  },
  {
    id: 'mail_success_2',
    category: 'Mail',
    title: 'Success: Week 2',
    description: 'Mail retrieval detected.',
    filename: 'mail_success_2.mp4',
    context: { isActive: true, dayOfWeek: 'Tuesday', timeOfDay: '15:00' }
  },
  {
    id: 'mail_success_3',
    category: 'Mail',
    title: 'Success: Week 3',
    description: 'Mail retrieval detected.',
    filename: 'mail_success_3.mp4',
    context: { isActive: true, dayOfWeek: 'Wednesday', timeOfDay: '13:45' }
  },
  {
    id: 'mail_success_4',
    category: 'Mail',
    title: 'Success: Week 4',
    description: 'Mail retrieval detected.',
    filename: 'mail_success_4.mp4',
    context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '16:15' }
  },

  // --- GARAGE / CAR USE CASE (5 Videos) ---
  {
    id: 'garage_night_open',
    category: 'Garage',
    title: 'Open at Night (Alert)',
    description: '11 PM. Garage door left open.',
    filename: 'garage_open_night.mp4',
    context: { isActive: true, dayOfWeek: 'Monday', timeOfDay: '23:00' }
  },
  {
    id: 'garage_routine_tue',
    category: 'Garage',
    title: 'Routine: Tuesday',
    description: 'Car leaves, door closes.',
    filename: 'garage_routine_tue.mp4',
    context: { isActive: true, dayOfWeek: 'Tuesday', timeOfDay: '08:00' }
  },
  {
    id: 'garage_routine_wed',
    category: 'Garage',
    title: 'Routine: Wednesday',
    description: 'Car arrives, door closes.',
    filename: 'garage_routine_wed.mp4',
    context: { isActive: true, dayOfWeek: 'Wednesday', timeOfDay: '18:30' }
  },
  {
    id: 'car_stagnant',
    category: 'Garage',
    title: 'Stagnant Car (Fri)',
    description: 'Car has not moved in 4 days.',
    filename: 'car_stagnant.mp4',
    context: { isActive: true, dayOfWeek: 'Friday', timeOfDay: '12:00', simulatedDuration: '4 days' }
  },
  {
    id: 'garage_routine_sat',
    category: 'Garage',
    title: 'Routine: Saturday',
    description: 'Garage active during day.',
    filename: 'garage_routine_sat.mp4',
    context: { isActive: true, dayOfWeek: 'Saturday', timeOfDay: '14:00' }
  },
  // NEW: User Provided Test Case
  {
    id: 'user_garage_test',
    category: 'Garage',
    title: 'User: Door Not Closed',
    description: 'Custom test: Garage door left open at night.',
    filename: 'garage_door_not_closed.mp4',
    context: { isActive: true, dayOfWeek: 'Sunday', timeOfDay: '22:30' }
  },

  // --- FUTURE / OTHER ---
  {
    id: 'kids_arrival',
    category: 'Kids',
    title: 'Kids Arrival (Future)',
    description: 'Kids getting off school bus.',
    filename: 'kids_arrival.mp4',
    context: { isActive: true, dayOfWeek: 'Monday', timeOfDay: '15:30' }
  },
  {
    id: 'lawn_mow',
    category: 'Other',
    title: 'Lawn Mowing',
    description: 'Lawn maintenance detection.',
    filename: 'lawn_mow.mp4',
    context: { isActive: true, dayOfWeek: 'Saturday', timeOfDay: '10:00' }
  }
];
