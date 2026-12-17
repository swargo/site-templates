import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';

/** Images uploaded in the admin (blog covers, post images, product photos). */
export const media = pgTable('media', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Public URL the sites load the image from. */
  url: text('url').notNull(),
  /** Where it's stored (Vercel Blob pathname, or the local file name in development). */
  pathname: text('pathname').notNull(),
  /** Describes the image for screen readers. Required when it's used on a page. */
  alt: text('alt').notNull().default(''),
  contentType: text('content_type').notNull(),
  size: integer('size').notNull(),
  width: integer('width'),
  height: integer('height'),
  uploadedBy: text('uploaded_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type Media = typeof media.$inferSelect;
