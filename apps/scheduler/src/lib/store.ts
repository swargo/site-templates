import 'server-only';
import { schedule } from '@/schedule.config';
import { getService } from './services';
import { addDays, addMinutes, todayIn, weekday, zonedIso } from './time';
import type { Booking } from './types';

/**
 * Where bookings live. This template keeps them in memory, so they reset when the
 * server restarts and aren't shared between serverless instances. For a real client,
 * implement BookingStore against a database (Postgres, Supabase, Firebase…) and
 * export it as `bookings` below; nothing else needs to change.
 */
export interface BookingStore {
  list(range?: { from: string; to: string }): Promise<Booking[]>;
  get(id: string): Promise<Booking | undefined>;
  create(booking: Omit<Booking, 'id' | 'createdAt' | 'status'>): Promise<Booking>;
  cancel(id: string): Promise<Booking | undefined>;
}

function createMemoryStore(seed: Booking[]): BookingStore {
  const data = new Map(seed.map((b) => [b.id, b]));
  return {
    async list(range) {
      const all = [...data.values()].sort((a, b) => a.start.localeCompare(b.start));
      if (!range) return all;
      return all.filter((b) => b.start >= range.from && b.start < range.to);
    },
    async get(id) {
      return data.get(id);
    },
    async create(input) {
      const booking: Booking = { ...input, id: crypto.randomUUID(), status: 'confirmed', createdAt: new Date().toISOString() };
      data.set(booking.id, booking);
      return booking;
    },
    async cancel(id) {
      const booking = data.get(id);
      if (!booking) return undefined;
      const cancelled = { ...booking, status: 'cancelled' as const };
      data.set(id, cancelled);
      return cancelled;
    },
  };
}

/** A few bookings over the next week, so the admin calendar isn't empty in a demo. */
function demoBookings(): Booking[] {
  const names = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Katherine Johnson', 'Edsger Dijkstra'];
  const times = ['10:00', '13:30', '09:00', '15:00', '11:00'];
  const serviceIds = ['session', 'consultation', 'extended', 'session', 'consultation'];
  const result: Booking[] = [];
  let date = todayIn(schedule.timeZone);
  for (let i = 0; result.length < names.length && i < 14; i++) {
    date = addDays(date, 1);
    if (!schedule.hours[weekday(date)]) continue;
    const n = result.length;
    const service = getService(serviceIds[n]!)!;
    const start = zonedIso(date, times[n]!, schedule.timeZone);
    result.push({
      id: `demo-${n + 1}`,
      serviceId: service.id,
      start,
      end: addMinutes(start, service.durationMinutes),
      client: { name: names[n]!, email: `${names[n]!.split(' ')[0]!.toLowerCase()}@example.com` },
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    });
  }
  return result;
}

// Kept on globalThis so dev-server reloads don't wipe it.
const globalStore = globalThis as unknown as { __bookings?: BookingStore };
export const bookings: BookingStore = (globalStore.__bookings ??= createMemoryStore(demoBookings()));
