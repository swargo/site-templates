import assert from 'node:assert/strict';
import { test } from 'node:test';
import { icsFile } from './ics';

const base = {
  uid: 'b1@example.com',
  start: new Date('2026-12-23T17:30:00Z'),
  end: new Date('2026-12-23T18:30:00Z'),
  title: 'Standard session with Morgan Ellis',
  organizer: 'Acme Studio',
  now: new Date('2026-12-18T12:00:00Z'),
};

test('an event in UTC, with CRLF line ends', () => {
  const file = icsFile(base);
  assert.ok(file.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.match(file, /\r\nDTSTART:20261223T173000Z\r\nDTEND:20261223T183000Z\r\n/);
  assert.match(file, /\r\nDTSTAMP:20261218T120000Z\r\n/);
  assert.ok(file.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
});

test('text is escaped and optional lines left out', () => {
  const file = icsFile({ ...base, title: 'Cut, colour; style', description: 'Line one\nLine two' });
  assert.match(file, /SUMMARY:Cut\\, colour\\; style\r\n/);
  assert.match(file, /DESCRIPTION:Line one\\nLine two\r\n/);
  assert.doesNotMatch(icsFile(base), /DESCRIPTION|URL/);
});

test('long lines fold at 75 characters', () => {
  const file = icsFile({ ...base, description: 'x'.repeat(200) });
  for (const line of file.split('\r\n')) assert.ok(line.length <= 75, `${line.length}: ${line}`);
  assert.match(file, /\r\n x/);
});

test('a sequence number, 0 unless given, so a rescheduled copy replaces the old one', () => {
  assert.match(icsFile(base), /\r\nSEQUENCE:0\r\n/);
  assert.match(icsFile({ ...base, sequence: 3600 }), /\r\nSEQUENCE:3600\r\n/);
});
