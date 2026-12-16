import type { Service } from './types';

/** The bookable services. Replace with your client's offering (or load them from a CMS/DB). */
export const services: Service[] = [
  {
    id: 'consultation',
    name: 'Free consultation',
    description: 'A short call to talk through what you need.',
    durationMinutes: 30,
    price: 0,
  },
  {
    id: 'session',
    name: 'Standard session',
    description: 'A full one-on-one session.',
    durationMinutes: 60,
    price: 120,
  },
  {
    id: 'extended',
    name: 'Extended session',
    description: 'Longer session for in-depth work.',
    durationMinutes: 90,
    price: 170,
  },
];

export function getService(id: string) {
  return services.find((service) => service.id === id);
}
