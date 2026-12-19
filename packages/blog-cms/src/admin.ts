import {
  and,
  containsPattern,
  count,
  desc,
  eq,
  getDb,
  ilike,
  isNotNull,
  isStillReferenced,
  or,
  pageCount,
  pageOffset,
  schema,
  sql,
  uniqueViolation,
  type SQL,
} from '@site-templates/db';
import { validate, type DeleteResult, type SaveResult as Result } from '@site-templates/shared/validation';
import { live, scheduled } from './conditions';
import { cleanBody, readingTime } from './html';
import { authorSchema, categorySchema, postSchema, type AuthorInput, type CategoryInput, type PostInput } from './schema';

/* The admin's blog pages: list, edit and delete posts, authors and categories. */

const { posts, authors, categories, media, user } = schema;
const PAGE_SIZE = 25;

// ── Posts ─────────────────────────────────────────────────────────────────────────

/** The post list's filters, by where a post stands. */
const POST_FILTERS = {
  all: undefined,
  draft: eq(posts.status, 'draft'),
  scheduled,
  published: live,
} satisfies Record<string, SQL | undefined>;
export type PostFilter = keyof typeof POST_FILTERS;

/** A page of posts for the admin, most recently edited first. With `authorId`, only that author's. */
export async function listAdminPosts({ q = '', filter = 'all', page = 1, authorId }: { q?: string; filter?: PostFilter; page?: number; authorId?: string }) {
  const db = getDb();
  const term = q.trim() && containsPattern(q.trim());
  const where = and(
    POST_FILTERS[filter],
    term ? or(ilike(posts.title, term), ilike(posts.slug, term)) : undefined,
    authorId ? eq(posts.authorId, authorId) : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: posts.id,
        title: posts.title,
        slug: posts.slug,
        status: posts.status,
        publishedAt: posts.publishedAt,
        updatedAt: posts.updatedAt,
        author: authors.name,
        category: categories.name,
      })
      .from(posts)
      .leftJoin(authors, eq(authors.id, posts.authorId))
      .leftJoin(categories, eq(categories.id, posts.categoryId))
      .where(where)
      .orderBy(desc(posts.updatedAt))
      .limit(PAGE_SIZE)
      .offset(pageOffset(page, PAGE_SIZE)),
    db.select({ n: count() }).from(posts).where(where),
  ]);
  const n = total?.n ?? 0;
  return { rows, total: n, pageCount: pageCount(n, PAGE_SIZE) };
}

/** A post as the editor's form values, with its cover photo for the preview. */
export async function getPostForEdit(id: string) {
  const row = await getDb().query.posts.findFirst({ where: eq(posts.id, id), with: { cover: true } });
  if (!row) return undefined;
  const values: PostInput = {
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt ?? '',
    body: row.body,
    status: row.status,
    publishedAt: row.publishedAt?.toISOString() ?? '',
    authorId: row.authorId ?? '',
    categoryId: row.categoryId ?? '',
    coverMediaId: row.coverMediaId ?? '',
    seoTitle: row.seoTitle ?? '',
    seoDescription: row.seoDescription ?? '',
  };
  const cover = row.cover ? { id: row.cover.id, url: row.cover.url, alt: row.cover.alt } : undefined;
  return { values, cover, updatedAt: row.updatedAt };
}

/** Which admin logins are linked to which authors, for the Users page. */
export function listAuthorLogins() {
  return getDb().select({ userId: authors.userId, name: authors.name }).from(authors).where(isNotNull(authors.userId));
}

/** The author profile linked to an admin login, to default new posts to. */
export async function getAuthorIdForUser(userId: string) {
  const [row] = await getDb().select({ id: authors.id }).from(authors).where(eq(authors.userId, userId)).limit(1);
  return row?.id;
}

export type SavePostResult = Result<typeof postSchema>;

/** Creates or updates a post. Publishing without a time publishes now. */
export async function savePost(input: unknown, { id }: { id?: string } = {}): Promise<SavePostResult> {
  const checked = validate(postSchema, (input ?? {}) as Record<string, unknown>);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const data = checked.data;
  const body = cleanBody(data.body);
  const publishedAt = data.publishedAt ? new Date(data.publishedAt) : data.status === 'published' ? new Date() : null;
  const fields = {
    title: data.title,
    slug: data.slug,
    excerpt: data.excerpt ?? null,
    body,
    readingTime: readingTime(body),
    status: data.status,
    publishedAt,
    authorId: data.authorId ?? null,
    categoryId: data.categoryId ?? null,
    coverMediaId: data.coverMediaId ?? null,
    seoTitle: data.seoTitle ?? null,
    seoDescription: data.seoDescription ?? null,
  };
  try {
    const [row] = id
      ? await getDb().update(posts).set(fields).where(eq(posts.id, id)).returning({ id: posts.id })
      : await getDb().insert(posts).values(fields).returning({ id: posts.id });
    if (!row) throw new Error('That post no longer exists.');
    return { ok: true, id: row.id };
  } catch (error) {
    if (uniqueViolation(error) === 'posts_slug_unique') return { ok: false, errors: { slug: 'Another post already uses this URL name.' } };
    throw error;
  }
}

export async function deletePost(id: string) {
  await getDb().delete(posts).where(eq(posts.id, id));
}

/** Who wrote a post: its author's id (null if none), or undefined if there's no such post. */
export async function getPostAuthorId(id: string) {
  const [row] = await getDb().select({ authorId: posts.authorId }).from(posts).where(eq(posts.id, id)).limit(1);
  return row && row.authorId;
}

/** A post's URL name, for opening its preview. */
export async function getPostSlug(id: string) {
  const [row] = await getDb().select({ slug: posts.slug }).from(posts).where(eq(posts.id, id)).limit(1);
  return row?.slug;
}

/** Authors and categories by name, A–Z, for the post editor's dropdowns. */
export function listAuthorOptions() {
  return getDb().select({ id: authors.id, name: authors.name }).from(authors).orderBy(authors.name);
}
export function listCategoryOptions() {
  return getDb().select({ id: categories.id, name: categories.name }).from(categories).orderBy(categories.name);
}

// ── Authors ───────────────────────────────────────────────────────────────────────

/** Every author, A–Z, with how many posts they have and the admin login they're linked to. */
export function listAdminAuthors() {
  return getDb()
    .select({
      id: authors.id,
      name: authors.name,
      slug: authors.slug,
      role: authors.role,
      bio: authors.bio,
      avatarMediaId: authors.avatarMediaId,
      avatarUrl: media.url,
      userId: authors.userId,
      userName: user.name,
      // ${authors}.id, not ${authors.id}: inside the subquery a bare "id" would be the post's.
      postCount: sql<number>`(select count(*) from ${posts} where ${posts.authorId} = ${authors}.id)`.mapWith(Number),
    })
    .from(authors)
    .leftJoin(media, eq(media.id, authors.avatarMediaId))
    .leftJoin(user, eq(user.id, authors.userId))
    .orderBy(authors.name);
}

export type SaveAuthorResult = Result<typeof authorSchema>;

/** Creates or updates an author. `linkLogin: false` leaves the linked admin login as it is (only admins change it). */
export async function saveAuthor(input: AuthorInput, { id, linkLogin = true }: { id?: string; linkLogin?: boolean } = {}): Promise<SaveAuthorResult> {
  const checked = validate(authorSchema, input as Record<string, unknown>);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const { name, slug, role, bio, avatarMediaId, userId } = checked.data;
  const fields = { name, slug, role: role ?? null, bio: bio || null, avatarMediaId: avatarMediaId ?? null, ...(linkLogin && { userId: userId ?? null }) };
  try {
    const [row] = id
      ? await getDb().update(authors).set(fields).where(eq(authors.id, id)).returning({ id: authors.id })
      : await getDb().insert(authors).values(fields).returning({ id: authors.id });
    if (!row) throw new Error('That author no longer exists.');
    return { ok: true, id: row.id };
  } catch (error) {
    const constraint = uniqueViolation(error);
    if (constraint === 'authors_slug_unique') return { ok: false, errors: { slug: 'Another author already uses this URL name.' } };
    if (constraint === 'authors_user_unique') return { ok: false, errors: { userId: 'That login is already linked to another author.' } };
    throw error;
  }
}

export async function deleteAuthor(id: string): Promise<DeleteResult> {
  try {
    await getDb().delete(authors).where(eq(authors.id, id));
    return { ok: true };
  } catch (error) {
    if (isStillReferenced(error)) return { ok: false, error: 'This author has posts. Choose another author for them first.' };
    throw error;
  }
}

// ── Categories ────────────────────────────────────────────────────────────────────

/** Every category, A–Z, with how many posts are in it. */
export function listAdminCategories() {
  return getDb()
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      postCount: sql<number>`(select count(*) from ${posts} where ${posts.categoryId} = ${categories}.id)`.mapWith(Number),
    })
    .from(categories)
    .orderBy(categories.name);
}

export type SaveCategoryResult = Result<typeof categorySchema>;

export async function saveCategory(input: CategoryInput, { id }: { id?: string } = {}): Promise<SaveCategoryResult> {
  const checked = validate(categorySchema, input as Record<string, unknown>);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const { name, slug, description } = checked.data;
  const fields = { name, slug, description: description ?? null };
  try {
    const [row] = id
      ? await getDb().update(categories).set(fields).where(eq(categories.id, id)).returning({ id: categories.id })
      : await getDb().insert(categories).values(fields).returning({ id: categories.id });
    if (!row) throw new Error('That category no longer exists.');
    return { ok: true, id: row.id };
  } catch (error) {
    if (uniqueViolation(error) === 'categories_slug_unique') return { ok: false, errors: { slug: 'Another category already uses this URL name.' } };
    throw error;
  }
}

export async function deleteCategory(id: string): Promise<DeleteResult> {
  try {
    await getDb().delete(categories).where(eq(categories.id, id));
    return { ok: true };
  } catch (error) {
    if (isStillReferenced(error)) return { ok: false, error: 'This category has posts. Move them to another category first.' };
    throw error;
  }
}
