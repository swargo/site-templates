import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slotsAcross, startTimes, type Range, type SlotRules, type StaffDay } from './availability';
import { toMinutes } from './time';

// One day, written in UTC so times read plainly.
const day = Date.UTC(2030, 0, 7);
const at = (hhmm: string) => day + toMinutes(hhmm) * 60_000;
const range = (from: string, to: string): Range => ({ start: at(from), end: at(to) });
const times = (ts: number[]) => ts.map((t) => new Date(t).toISOString().slice(11, 16));

const nineToFive = [range('09:00', '17:00')];
const staffDay = (patch: Partial<StaffDay> = {}): StaffDay => ({ staffId: 'a', hours: nineToFive, bookings: [], timeOff: [], ...patch });
const rules = (patch: Partial<SlotRules> = {}): SlotRules => ({ durationMinutes: 60, intervalMinutes: 30, earliest: 0, flexible: true, gapMinutes: 30, ...patch });
const threePm = [range('15:00', '16:00')];

test('a day with no bookings is fully open, even with flexible scheduling', () => {
  assert.deepEqual(times(startTimes(staffDay(), rules())), [
    '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00',
  ]);
});

test('flexible: a 3 PM booking leaves only times next to it, within the gap', () => {
  assert.deepEqual(times(startTimes(staffDay({ bookings: threePm }), rules())), ['13:30', '14:00', '16:00']);
});

test('flexible: a longer service starts earlier, so it still ends by the booking', () => {
  assert.deepEqual(times(startTimes(staffDay({ bookings: threePm }), rules({ durationMinutes: 120 }))), ['12:30', '13:00']);
});

test('flexible with no gap: only back to back', () => {
  assert.deepEqual(times(startTimes(staffDay({ bookings: threePm }), rules({ gapMinutes: 0 }))), ['14:00', '16:00']);
});

test('flexible: times right next to an off-grid booking are offered', () => {
  assert.deepEqual(times(startTimes(staffDay({ bookings: [range('10:15', '11:00')] }), rules())), ['09:00', '09:15', '11:00', '11:30']);
});

test('without flexible scheduling, every free time is offered', () => {
  assert.deepEqual(times(startTimes(staffDay({ bookings: threePm }), rules({ flexible: false }))), [
    '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '16:00',
  ]);
});

test('a break between stretches of hours is never booked over', () => {
  const hours = [range('09:00', '12:00'), range('13:00', '15:00')];
  assert.deepEqual(times(startTimes(staffDay({ hours }), rules({ flexible: false }))), ['09:00', '09:30', '10:00', '10:30', '11:00', '13:00', '13:30', '14:00']);
});

test('time off blocks the hours it covers', () => {
  assert.deepEqual(times(startTimes(staffDay({ timeOff: [range('08:00', '13:00')] }), rules({ flexible: false }))), ['13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00']);
});

test('nothing starts before the minimum notice', () => {
  assert.deepEqual(times(startTimes(staffDay(), rules({ earliest: at('14:10') }))), ['14:30', '15:00', '15:30', '16:00']);
});

test('a booking never runs past closing', () => {
  assert.deepEqual(times(startTimes(staffDay({ bookings: threePm }), rules({ intervalMinutes: 15, durationMinutes: 90 }))), ['13:00', '13:15', '13:30']);
});

test('across staff: each time lists who is free', () => {
  const slots = slotsAcross([staffDay({ bookings: threePm }), staffDay({ staffId: 'b', hours: [range('13:00', '15:00')] })], rules());
  assert.deepEqual(
    slots.map((s) => `${times([s.start])[0]} ${s.staffIds.join(',')}`),
    ['13:00 b', '13:30 a,b', '14:00 a,b', '16:00 a'],
  );
});
