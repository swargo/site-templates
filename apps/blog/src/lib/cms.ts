import 'server-only';
import { getAuthor, getCategory, getPost, listAuthors, listCategories, listPostLinks, listPosts, readPreviewToken } from '@site-templates/blog-cms';
import { unstable_cache } from 'next/cache';
import { connection } from 'next/server';

/*
 * Posts written in the admin, from the database, cached for a minute so pages don't query
 * on every visit. Edits, and scheduled posts reaching their time, show up within that minute.
 *
 * Pages using these render on request (connection()), never at build time: a deploy's
 * database changes are applied by the admin's build, which may finish after this app's,
 * so the blog's build must not depend on the database.
 */
const options = { revalidate: 60, tags: ['blog'] };

/** A cached read that renders the page on request. */
function read<A extends unknown[], R>(fn: (...args: A) => Promise<R>, key: string) {
  const cached = unstable_cache(fn, [`blog:${key}`], options);
  return async (...args: A) => {
    await connection();
    return cached(...args);
  };
}

const getLivePost = read((slug: string) => getPost(slug), 'get-post');

export const cms = {
  listPosts: read(listPosts, 'list-posts'),
  listPostLinks: read(listPostLinks, 'list-post-links'),
  listCategories: read(listCategories, 'list-categories'),
  getCategory: read(getCategory, 'get-category'),
  listAuthors: read(listAuthors, 'list-authors'),
  getAuthor: read(getAuthor, 'get-author'),
  /**
   * A live post. With a preview token from the admin (signed for this post, unexpired), the
   * post even if it's a draft or scheduled, read fresh. `preview` says which was shown.
   */
  async getPost(slug: string, previewToken?: string) {
    const previewId = previewToken ? readPreviewToken(previewToken) : undefined;
    if (!previewId) return { post: await getLivePost(slug), preview: false };
    await connection();
    const post = await getPost(slug, { previewId });
    // A token for some other post previews nothing here: show the live post, if any.
    return post ? { post, preview: true } : { post: await getLivePost(slug), preview: false };
  },
};
