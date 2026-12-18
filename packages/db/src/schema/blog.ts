import { relations, sql } from 'drizzle-orm';
import { check, index, integer, pgSchema, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { media } from './media';

/*
 * The blog's tables, in their own Postgres schema: blog.posts, blog.authors, blog.categories.
 *
 * Conventions:
 * - Times are timestamptz.
 * - A post is live when it's published and its publish time has passed: a future time
 *   schedules it, with nothing to run at that moment.
 * - Authors, categories and images in use can't be deleted (restrict): the admin says
 *   what uses them instead of a post silently losing its author or cover.
 */
export const blog = pgSchema('blog');

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

/** Who wrote a post: a public profile, optionally linked to an admin login. */
export const authors = blog.table(
  'authors',
  {
    id: id(),
    /** In the URL: /blog/authors/<slug>. */
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    role: text('role'),
    bio: text('bio'),
    avatarMediaId: uuid('avatar_media_id').references(() => media.id, { onDelete: 'restrict' }),
    /** The admin login this author writes as, if any (guest writers have none). */
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('authors_slug_unique').on(t.slug), uniqueIndex('authors_user_unique').on(t.userId)],
);

export const categories = blog.table(
  'categories',
  {
    id: id(),
    /** In the URL: /blog/categories/<slug>. */
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('categories_slug_unique').on(t.slug)],
);

/** draft: only in the admin. published: live from publishedAt (scheduled while that's ahead). */
export const postStatus = blog.enum('post_status', ['draft', 'published']);

export const posts = blog.table(
  'posts',
  {
    id: id(),
    /** In the URL: /blog/posts/<slug>. */
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    /** Shown on post cards and as the search description by default. */
    excerpt: text('excerpt'),
    /** The body as HTML, cleaned to the tags the editor makes before it's saved. */
    body: text('body').notNull().default(''),
    status: postStatus('status').notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    authorId: uuid('author_id').references(() => authors.id, { onDelete: 'restrict' }),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'restrict' }),
    coverMediaId: uuid('cover_media_id').references(() => media.id, { onDelete: 'restrict' }),
    /** Minutes, worked out from the body when it's saved. */
    readingTime: integer('reading_time').notNull().default(1),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('posts_slug_unique').on(t.slug),
    // The blog's lists: live posts, newest first.
    index('posts_live_idx').on(t.status, t.publishedAt),
    index('posts_author_idx').on(t.authorId),
    index('posts_category_idx').on(t.categoryId),
    check('posts_published_has_date', sql`${t.status} = 'draft' or ${t.publishedAt} is not null`),
  ],
);

export const authorsRelations = relations(authors, ({ one }) => ({
  avatar: one(media, { fields: [authors.avatarMediaId], references: [media.id] }),
}));
export const postsRelations = relations(posts, ({ one }) => ({
  author: one(authors, { fields: [posts.authorId], references: [authors.id] }),
  category: one(categories, { fields: [posts.categoryId], references: [categories.id] }),
  cover: one(media, { fields: [posts.coverMediaId], references: [media.id] }),
}));
