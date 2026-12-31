import { relations, sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgSchema, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { createdAt, id, updatedAt } from './columns';
import { media } from './media';

/*
 * Booking (the scheduler), in its own Postgres schema: booking.services, booking.bookings, …
 *
 * Conventions:
 * - Money is whole cents (integer), like the shop.
 * - Moments are timestamptz. Weekly hours are minutes after midnight (540 = 9:00), in the
 *   business's time zone (`timeZone` in client.config.ts).
 * - The booking rules (start times, notice, how far ahead, flexible scheduling, the gap
 *   after bookings, the change cut-off) are each staff member's (migration 0008).
 * - Two confirmed bookings for one staff member can't overlap, counting the gap they keep
 *   after each (starts_at to blocked_until): the database refuses it (an exclusion
 *   constraint added by hand in migrations 0004 and 0007), so two customers can't take the
 *   same time even at the same moment.
 */
export const booking = pgSchema('booking');

/**
 * Business-wide booking settings: a single row (id is always 1). The booking rules (start
 * times, notice, flexible scheduling…) are each staff member's own, on `staff`.
 */
export const bookingSettings = booking.table(
  'settings',
  {
    id: integer('id').primaryKey().default(1),
    /**
     * No longer read: the time zone is `timeZone` in client.config.ts. Kept until every deployed
     * copy has stopped selecting it (see TODO.md); `npm run check` warns if it differs from the config.
     */
    timeZone: text('time_zone').notNull().default('America/Denver'),
    /** Where new bookings and cancellations are reported (besides the staff member). */
    notifyEmail: text('notify_email'),
    updatedAt: updatedAt(),
  },
  (t) => [check('settings_single_row', sql`${t.id} = 1`)],
);

/** What customers can book. Hidden (inactive) instead of deleted once booked. */
export const services = booking.table(
  'services',
  {
    id: id(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    durationMinutes: integer('duration_minutes').notNull(),
    /** Cents. 0 is free. */
    price: integer('price').notNull().default(0),
    active: boolean('active').notNull().default(true),
    /** Order on the booking page, lowest first. */
    position: integer('position').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check('services_duration_check', sql`${t.durationMinutes} > 0`), check('services_price_check', sql`${t.price} >= 0`)],
);

/** The people customers book with. A one-person business has one. */
export const staff = booking.table(
  'staff',
  {
    id: id(),
    name: text('name').notNull(),
    bio: text('bio').notNull().default(''),
    photoMediaId: uuid('photo_media_id').references(() => media.id, { onDelete: 'restrict' }),
    /** Where their booking notices go. Optional. */
    email: text('email'),
    /**
     * Their login: needed to take bookings. Empty only for someone removed, or whose login was
     * deleted, and their upcoming bookings then need an admin to move them.
     */
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    active: boolean('active').notNull().default(true),
    /** When they were removed. They're kept (with no login) only for the bookings they had. */
    removedAt: timestamp('removed_at', { withTimezone: true }),
    position: integer('position').notNull().default(0),
    // Their booking rules. The defaults are repeated in packages/booking/src/schema.ts
    // (DEFAULT_BOOKING_RULES, for the new staff form): change both.
    /** Minutes kept free after each of their bookings (to clean up, travel…) before the next. */
    gapAfterMinutes: integer('gap_after_minutes').notNull().default(0),
    /** Minutes between the start times offered (15, 30, 60…). */
    slotInterval: integer('slot_interval').notNull().default(30),
    /** How far ahead customers can book them, in days. */
    bookingWindowDays: integer('booking_window_days').notNull().default(60),
    /** The least notice a customer can book them with, in hours. */
    minNoticeHours: integer('min_notice_hours').notNull().default(12),
    /** Flexible scheduling: once a day has bookings, only offer times next to them. */
    flexible: boolean('flexible').notNull().default(false),
    /** With flexible scheduling: the most minutes allowed between appointments. */
    flexibleGapMinutes: integer('flexible_gap_minutes').notNull().default(30),
    /** Customers can cancel or reschedule online until this many hours before. */
    cancelCutoffHours: integer('cancel_cutoff_hours').notNull().default(24),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('staff_user_unique').on(t.userId),
    // 240: MAX_GAP_MINUTES in packages/booking/src/schema.ts (which this package can't import).
    check('staff_gap_check', sql`${t.gapAfterMinutes} between 0 and 240`),
    check(
      'staff_rules_check',
      sql`${t.slotInterval} > 0 and ${t.bookingWindowDays} > 0 and ${t.minNoticeHours} >= 0 and ${t.flexibleGapMinutes} >= 0 and ${t.cancelCutoffHours} >= 0`,
    ),
  ],
);

/** Which services each staff member offers. */
export const staffServices = booking.table(
  'staff_services',
  {
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staff.id, { onDelete: 'cascade' }),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.staffId, t.serviceId] }), index('staff_services_service_idx').on(t.serviceId)],
);

/** Weekly working hours: one row per stretch, so a day can have a break (9–12, 13–17). */
export const staffHours = booking.table(
  'staff_hours',
  {
    id: id(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staff.id, { onDelete: 'cascade' }),
    /** 0 = Sunday … 6 = Saturday. */
    weekday: smallint('weekday').notNull(),
    /** Minutes after midnight, business time. */
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute').notNull(),
  },
  (t) => [
    index('staff_hours_staff_idx').on(t.staffId),
    check('staff_hours_weekday_check', sql`${t.weekday} between 0 and 6`),
    check('staff_hours_range_check', sql`${t.startMinute} >= 0 and ${t.startMinute} < ${t.endMinute} and ${t.endMinute} <= 1440`),
  ],
);

/** Days or hours a staff member isn't available (holidays, appointments). */
export const timeOff = booking.table(
  'time_off',
  {
    id: id(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staff.id, { onDelete: 'cascade' }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    note: text('note').notNull().default(''),
    createdAt: createdAt(),
  },
  (t) => [index('time_off_staff_idx').on(t.staffId, t.endsAt), check('time_off_range_check', sql`${t.startsAt} < ${t.endsAt}`)],
);

/** Times the whole business is closed (public holidays): nobody can be booked. */
export const closures = booking.table(
  'closures',
  {
    id: id(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    note: text('note').notNull().default(''),
    createdAt: createdAt(),
  },
  (t) => [index('closures_ends_idx').on(t.endsAt), check('closures_range_check', sql`${t.startsAt} < ${t.endsAt}`)],
);

export const bookingStatus = booking.enum('booking_status', ['confirmed', 'cancelled']);

export const bookings = booking.table(
  'bookings',
  {
    id: id(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staff.id, { onDelete: 'restrict' }),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    /**
     * When the staff member is free again: the end plus their gap after bookings, as it was
     * when booked. The no-overlap rule covers start to here, so the gap is never booked over.
     */
    blockedUntil: timestamp('blocked_until', { withTimezone: true }).notNull(),
    /**
     * The customer can change or cancel online until this many hours before: the staff
     * member's cut-off when booked (or last moved), as their email says.
     */
    cancelCutoffHours: integer('cancel_cutoff_hours').notNull(),
    status: bookingStatus('status').notNull().default('confirmed'),
    /** The service's price when booked, in cents. */
    price: integer('price').notNull().default(0),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone'),
    notes: text('notes'),
    /** Made on the booking page, or by the business in the admin. */
    source: text('source', { enum: ['online', 'admin'] })
      .notNull()
      .default('online'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelledBy: text('cancelled_by', { enum: ['customer', 'business'] }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('bookings_starts_idx').on(t.startsAt),
    index('bookings_staff_starts_idx').on(t.staffId, t.startsAt),
    index('bookings_service_starts_idx').on(t.serviceId, t.startsAt),
    check('bookings_range_check', sql`${t.startsAt} < ${t.endsAt}`),
    check('bookings_blocked_check', sql`${t.blockedUntil} >= ${t.endsAt}`),
    check('bookings_cutoff_check', sql`${t.cancelCutoffHours} >= 0`),
  ],
);

export const staffRelations = relations(staff, ({ one, many }) => ({
  photo: one(media, { fields: [staff.photoMediaId], references: [media.id] }),
  services: many(staffServices),
  hours: many(staffHours),
}));
export const staffServicesRelations = relations(staffServices, ({ one }) => ({
  staff: one(staff, { fields: [staffServices.staffId], references: [staff.id] }),
  service: one(services, { fields: [staffServices.serviceId], references: [services.id] }),
}));
export const staffHoursRelations = relations(staffHours, ({ one }) => ({
  staff: one(staff, { fields: [staffHours.staffId], references: [staff.id] }),
}));
export const bookingsRelations = relations(bookings, ({ one }) => ({
  staff: one(staff, { fields: [bookings.staffId], references: [staff.id] }),
  service: one(services, { fields: [bookings.serviceId], references: [services.id] }),
}));
