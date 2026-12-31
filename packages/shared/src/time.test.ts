import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, dateIn, dayBounds, fromMinutes, toMinutes, wallClock, weekday, zonedIso } from './time';

const zone = 'America/Denver';

test('zonedIso uses the offset in force on that date', () => {
  assert.equal(zonedIso('2026-01-15', '09:30', zone), '2026-01-15T09:30:00-07:00');
  assert.equal(zonedIso('2026-07-15', '09:30', zone), '2026-07-15T09:30:00-06:00');
});

test('dayBounds spans 23 hours on the spring-forward day', () => {
  const { start, end } = dayBounds('2026-03-08', zone);
  assert.equal(end.getTime() - start.getTime(), 23 * 60 * 60 * 1000);
});

test('wallClock and dateIn read an instant in the zone', () => {
  const instant = new Date('2026-12-31T06:30:00Z');
  assert.equal(dateIn(instant, zone), '2026-12-30');
  assert.deepEqual(wallClock(instant, zone), { date: '2026-12-30', minutes: 23 * 60 + 30 });
});

test('date and minute helpers', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(weekday('2026-12-31'), 4);
  assert.equal(toMinutes('07:45'), 465);
  assert.equal(fromMinutes(465), '07:45');
});
