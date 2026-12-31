import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slotsAcross, startTimes, type Range, type SlotRules, type StaffDay } from './availability';
import { toMinutes } from '@site-templates/shared/time';

// One day, written in UTC so times read plainly.
const day = Date.UTC(2030, 0, 7);
const at = (hhmm: string) => day + toMinutes(hhmm) * 60_000;
const range = (from: string, to: string): Range => ({ start: at(from), end: at(to) });
const times = (ts: number[]) => ts.map((t) => new Date(t).toISOString().slice(11, 16));

const nineToFive = [range('09:00', '17:00')];
const staffDay = (patch: Partial<StaffDay> = {}): StaffDay => ({ staffId: 'a', hours: nineToFive, bookings: [], timeOff: [], gapAfterMinutes: 0, ...patch });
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
  const slots = slotsAcross([
    { day: staffDay({ bookings: threePm }), rules: rules() },
    { day: staffDay({ staffId: 'b', hours: [range('13:00', '15:00')] }), rules: rules() },
  ]);
  assert.deepEqual(
    slots.map((s) => `${times([s.start])[0]} ${s.staffIds.join(',')}`),
    ['13:00 b', '13:30 a,b', '14:00 a,b', '16:00 a'],
  );
});

// A staff member who keeps 15 minutes free after each booking. Their stored bookings already
// run to the end of that gap (blocked_until), so noon to 1 PM is held until 1:15.
const noonWithGap = [range('12:00', '13:15')];

test('gap after bookings: no new booking starts in the gap, or runs its own gap into the next', () => {
  assert.deepEqual(times(startTimes(staffDay({ bookings: noonWithGap, gapAfterMinutes: 15 }), rules({ flexible: false }))), [
    '09:00', '09:30', '10:00', '10:30', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00',
  ]);
});

test('gap after bookings: the last appointment can still end at closing time', () => {
  assert.ok(times(startTimes(staffDay({ gapAfterMinutes: 30 }), rules({ flexible: false }))).includes('16:00'));
});

test('gap after bookings: time off can start straight after an appointment', () => {
  const off = [range('10:00', '17:00')];
  assert.deepEqual(times(startTimes(staffDay({ timeOff: off, gapAfterMinutes: 30 }), rules({ flexible: false }))), ['09:00']);
});

test('gap after bookings with flexible scheduling: next to a booking means next to its gap', () => {
  const threePmWithGap = [range('15:00', '16:15')];
  assert.deepEqual(times(startTimes(staffDay({ bookings: threePmWithGap, gapAfterMinutes: 15 }), rules())), ['13:15', '13:30', '13:45']);
});

test('gap after bookings: with no gap, back to back is still allowed', () => {
  assert.ok(times(startTimes(staffDay({ bookings: [range('12:00', '13:00')] }), rules({ flexible: false }))).includes('13:00'));
});

test('across staff: each person’s own start times and notice', () => {
  const morning = [range('09:00', '12:00')];
  const slots = slotsAcross([
    { day: staffDay({ hours: morning }), rules: rules({ intervalMinutes: 60, flexible: false }) },
    { day: staffDay({ staffId: 'b', hours: morning }), rules: rules({ earliest: at('10:00'), flexible: false }) },
  ]);
  assert.deepEqual(
    slots.map((s) => `${times([s.start])[0]} ${s.staffIds.join(',')}`),
    ['09:00 a', '10:00 a,b', '10:30 b', '11:00 a,b'],
  );
});
