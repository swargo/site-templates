import { and, count, desc, eq, exists, getDb, inArray, pageOffset, schema, type SQL } from '@site-templates/db';
import { live } from './conditions';
import type { Author, Category, Post, PostSummary } from './types';

/*
 * The blog's reads: only live posts (published, with their publish time passed), except
 * in preview, where a signed-in admin sees a draft or scheduled post as it will look.
 */

const { posts, authors, categories } = schema;

const withRelations = { author: { with: { avatar: true } }, category: true, cover: true } as const;
type Row = Awaited<ReturnType<typeof findPosts>>[number];

/** Posts with their author, category and cover. Lists leave out the body (only a post page needs it). */
function findPosts(where: SQL | undefined, { limit, offset = 0, withBody = false }: { limit: number; offset?: number; withBody?: boolean }) {
  return getDb().query.posts.findMany({
    where,
    columns: withBody ? undefined : { body: false, seoTitle: false, seoDescription: false },
    with: withRelations,
    orderBy: [desc(posts.publishedAt), desc(posts.createdAt)],
    limit,
    offset,
  });
}

const toAuthor = (a: NonNullable<Row['author']>): Author => ({
  slug: a.slug,
  name: a.name,
  role: a.role ?? undefined,
  bio: a.bio ?? undefined,
  avatar: a.avatar?.url,
});

const toCategory = (c: NonNullable<Row['category']>): Category => ({ slug: c.slug, name: c.name, description: c.description ?? undefined });

function toSummary(row: Row): PostSummary {
  return {
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt ?? undefined,
    // Drafts in preview have no publish time yet: show today's date.
    publishedAt: (row.publishedAt ?? new Date()).toISOString(),
    cover: row.cover ? { src: row.cover.url, alt: row.cover.alt } : undefined,
    category: row.category ? toCategory(row.category) : undefined,
    author: row.author ? toAuthor(row.author) : undefined,
    readingTime: row.readingTime,
  };
}

/** A page of live posts, newest first, optionally in one category or by one author (slugs). */
export async function listPosts({ page, perPage, category, author }: { page: number; perPage: number; category?: string; author?: string }) {
  const db = getDb();
  // Slug to id with subqueries that don't mention posts (the post query renames its tables,
  // so a subquery can't refer to them).
  const where = and(
    live,
    category ? inArray(posts.categoryId, db.select({ id: categories.id }).from(categories).where(eq(categories.slug, category))) : undefined,
    author ? inArray(posts.authorId, db.select({ id: authors.id }).from(authors).where(eq(authors.slug, author))) : undefined,
  );
  const [rows, [total]] = await Promise.all([
    findPosts(where, { limit: perPage, offset: pageOffset(page, perPage) }),
    db.select({ n: count() }).from(posts).where(where),
  ]);
  return { posts: rows.map(toSummary), total: total?.n ?? 0 };
}

/** Every live post's URL name and last change, newest first: for the sitemap. */
export async function listPostLinks() {
  return getDb().select({ slug: posts.slug, updatedAt: posts.updatedAt }).from(posts).where(live).orderBy(desc(posts.publishedAt));
}

/**
 * A live post by its URL name. With `previewId` (from a valid preview link), that one post
 * even if it's a draft or scheduled: never any other unpublished post.
 */
export async function getPost(slug: string, { previewId }: { previewId?: string } = {}): Promise<Post | undefined> {
  const [row] = await findPosts(and(eq(posts.slug, slug), previewId ? eq(posts.id, previewId) : live), { limit: 1, withBody: true });
  if (!row) return undefined;
  return { ...toSummary(row), html: row.body!, seoTitle: row.seoTitle ?? undefined, seoDescription: row.seoDescription ?? undefined };
}

/** Is any live post in this category, or by this author? */
const hasLivePosts = (column: typeof posts.categoryId | typeof posts.authorId, id: typeof categories.id | typeof authors.id) =>
  exists(getDb().select().from(posts).where(and(live, eq(column, id))));

/** Categories with at least one live post, A–Z. */
export async function listCategories(): Promise<Category[]> {
  const rows = await getDb().select().from(categories).where(hasLivePosts(posts.categoryId, categories.id)).orderBy(categories.name);
  return rows.map(toCategory);
}

/** A category by its URL name (shown even before it has posts). */
export async function getCategory(slug: string): Promise<Category | undefined> {
  const [row] = await getDb().select().from(categories).where(eq(categories.slug, slug)).limit(1);
  return row ? toCategory(row) : undefined;
}

/** Authors with at least one live post, A–Z. */
export async function listAuthors(): Promise<Author[]> {
  const rows = await getDb()
    .select({ author: authors, avatar: schema.media })
    .from(authors)
    .leftJoin(schema.media, eq(schema.media.id, authors.avatarMediaId))
    .where(hasLivePosts(posts.authorId, authors.id))
    .orderBy(authors.name);
  return rows.map((r) => toAuthor({ ...r.author, avatar: r.avatar }));
}

/** An author by their URL name. */
export async function getAuthor(slug: string): Promise<Author | undefined> {
  const row = await getDb().query.authors.findFirst({ where: eq(authors.slug, slug), with: { avatar: true } });
  return row ? toAuthor(row) : undefined;
}
