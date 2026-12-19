/**
 * Loads sample services, staff, hours and a few bookings into the local development
 * database, so booking has something to show. Only runs while there are no services, and
 * never on a live database.
 *   npm run db:seed
 */
import { loadRootEnv } from '@site-templates/db/load-env';

loadRootEnv();
const { getDb, schema } = await import('@site-templates/db');
const { databaseUrl, LOCAL_DATABASE_URL } = await import('@site-templates/db/env');
const { getSettings } = await import('../src/bookings');
const { addDays, todayIn, weekday, zonedIso } = await import('../src/time');

if (databaseUrl() !== LOCAL_DATABASE_URL) {
  console.error('Not seeding: DATABASE_URL points at a database other than the local one.');
  process.exit(1);
}

const db = getDb();
if ((await db.select({ id: schema.services.id }).from(schema.services).limit(1)).length) {
  console.log('Booking already has services: not seeding.');
  process.exit(0);
}

const { timeZone } = await getSettings();
const hour = (h: number) => h * 60;

await db.transaction(async (tx) => {
  const [consultation, session, extended] = await tx
    .insert(schema.services)
    .values([
      { name: 'Free consultation', description: 'A short call to talk through what you need.', durationMinutes: 30, price: 0, position: 1 },
      { name: 'Standard session', description: 'A full one-on-one session.', durationMinutes: 60, price: 12000, position: 2 },
      { name: 'Extended session', description: 'A longer session for in-depth work.', durationMinutes: 90, price: 17000, position: 3 },
    ])
    .returning();
  const [morgan, riley] = await tx
    .insert(schema.staff)
    .values([
      { name: 'Morgan Ellis', bio: 'Founder. Ten years of one-on-one sessions.', position: 1 },
      { name: 'Riley Chen', bio: 'Specializes in first visits and consultations.', position: 2 },
    ])
    .returning();
  await tx.insert(schema.staffServices).values([
    { staffId: morgan!.id, serviceId: consultation!.id },
    { staffId: morgan!.id, serviceId: session!.id },
    { staffId: morgan!.id, serviceId: extended!.id },
    { staffId: riley!.id, serviceId: consultation!.id },
    { staffId: riley!.id, serviceId: session!.id },
  ]);
  // Morgan: Monday–Friday, 9–5 with a lunch break. Riley: Tuesday–Saturday, 10–6.
  await tx.insert(schema.staffHours).values([
    ...[1, 2, 3, 4, 5].flatMap((weekday) => [
      { staffId: morgan!.id, weekday, startMinute: hour(9), endMinute: hour(12) },
      { staffId: morgan!.id, weekday, startMinute: hour(13), endMinute: hour(17) },
    ]),
    ...[2, 3, 4, 5, 6].map((weekday) => ({ staffId: riley!.id, weekday, startMinute: hour(10), endMinute: hour(18) })),
  ]);

  // A few bookings on Morgan's next working days.
  const samples = [
    { name: 'Avery Brooks', time: '10:00', service: session! },
    { name: 'Jordan Patel', time: '14:00', service: consultation! },
    { name: 'Casey Morgan', time: '09:00', service: extended! },
    { name: 'Taylor Nguyen', time: '15:00', service: session! },
  ];
  let date = todayIn(timeZone);
  for (const [i, s] of samples.entries()) {
    do date = addDays(date, 1);
    while (weekday(date) === 0 || weekday(date) === 6);
    const startsAt = new Date(zonedIso(date, s.time, timeZone));
    await tx.insert(schema.bookings).values({
      staffId: i % 2 ? riley!.id : morgan!.id,
      serviceId: s.service.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + s.service.durationMinutes * 60_000),
      price: s.service.price,
      customerName: s.name,
      customerEmail: `${s.name.split(' ')[0]!.toLowerCase()}@example.com`,
    });
  }
});
console.log('Added 3 services, 2 staff members with hours, and 4 bookings.');
process.exit(0);
