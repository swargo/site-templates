import { field, optional, requiredText, z } from '@site-templates/shared/validation';

/*
 * Form rules for the admin's blog pages. No server code, so the browser checks with
 * exactly what the server actions check.
 */

export const POST_STATUSES = ['draft', 'published'] as const;
/** Text lengths, shared with the editor's inputs (maxLength). */
export const LIMITS = {
  title: 150,
  excerpt: 300,
  name: 80,
  role: 80,
  bio: 600,
  description: 300,
  seoTitle: 70,
  seoDescription: 300,
};
/** The body's HTML, in characters: far more than any post needs. */
export const BODY_MAX = 300_000;

const id = optional(z.uuid());
const text = (message: string, max: number) => optional(requiredText(message, max));

export const postSchema = z.object({
  title: requiredText('Enter a title.', LIMITS.title),
  slug: field.slug,
  excerpt: text('Enter an excerpt.', LIMITS.excerpt),
  body: z.string().max(BODY_MAX, 'This post is too long to save. Split it into two posts.'),
  status: z.enum(POST_STATUSES),
  /** When it goes live (ISO). Publishing without one publishes now. */
  publishedAt: optional(z.iso.datetime({ offset: true, message: 'Choose a date and time.' })),
  authorId: id,
  categoryId: id,
  coverMediaId: id,
  seoTitle: text('Enter a search title.', LIMITS.seoTitle),
  seoDescription: text('Enter a search description.', LIMITS.seoDescription),
});
/** The post form's values, as text (optional fields may be empty). */
export type PostInput = {
  title: string;
  slug: string;
  excerpt?: string;
  body: string;
  status: (typeof POST_STATUSES)[number];
  /** ISO, or empty. */
  publishedAt?: string;
  authorId?: string;
  categoryId?: string;
  coverMediaId?: string;
  seoTitle?: string;
  seoDescription?: string;
};

export const authorSchema = z.object({
  name: requiredText('Enter a name.', LIMITS.name),
  slug: field.slug,
  role: text('Enter a role.', LIMITS.role),
  bio: optional(z.string().trim().max(LIMITS.bio, `Use ${LIMITS.bio} characters or fewer.`)),
  avatarMediaId: id,
  /** The admin login this author writes as. */
  userId: optional(z.string()),
});
export type AuthorInput = { name: string; slug: string; role?: string; bio?: string; avatarMediaId?: string; userId?: string };

export const categorySchema = z.object({
  name: requiredText('Enter a name.', LIMITS.name),
  slug: field.slug,
  description: text('Enter a description.', LIMITS.description),
});
export type CategoryInput = { name: string; slug: string; description?: string };

/** Where a post stands: scheduled is published with a publish time still ahead. */
export type PostState = 'draft' | 'scheduled' | 'published';
export function postState(status: (typeof POST_STATUSES)[number], publishedAt: Date | string | null | undefined, now = new Date()): PostState {
  if (status === 'draft') return 'draft';
  return publishedAt && new Date(publishedAt) > now ? 'scheduled' : 'published';
}
