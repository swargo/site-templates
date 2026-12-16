export interface Service {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  serviceId: string;
  /** ISO instants with offset, e.g. "2026-12-16T09:30:00-07:00". */
  start: string;
  end: string;
  client: { name: string; email: string; phone?: string };
  notes?: string;
  status: BookingStatus;
  createdAt: string;
}
