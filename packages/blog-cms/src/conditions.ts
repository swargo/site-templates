import { and, eq, gt, lte, schema, sql } from '@site-templates/db';

/*
 * Where a post stands, as query conditions: the one definition the blog's reads and the
 * admin's filters share. (postState in schema.ts is the same rule for a single post.)
 */
const { posts } = schema;
const now = sql`now()`;

/** On the blog: published, with its publish time passed. */
export const live = and(eq(posts.status, 'published'), lte(posts.publishedAt, now))!;
/** Published, with its publish time still ahead. */
export const scheduled = and(eq(posts.status, 'published'), gt(posts.publishedAt, now))!;
