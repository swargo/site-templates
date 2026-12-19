import { siteOrigin } from '@site-templates/site-kit/request';
import type { MetadataRoute } from 'next';
import { basePath } from '@/base-path';
import { cms } from '@/lib/cms';

/**
 * /blog/sitemap.xml: every live post, category and author, so search engines find them.
 * Built on request from the database (cached for a minute, like the pages).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, posts, categories, authors] = await Promise.all([siteOrigin(), cms.listPostLinks(), cms.listCategories(), cms.listAuthors()]);
  const url = (path: string) => `${origin}${basePath}${path}`;
  return [
    { url: url(''), lastModified: posts[0]?.updatedAt },
    ...posts.map((p) => ({ url: url(`/posts/${p.slug}`), lastModified: p.updatedAt })),
    ...categories.map((c) => ({ url: url(`/categories/${c.slug}`) })),
    { url: url('/authors') },
    ...authors.map((a) => ({ url: url(`/authors/${a.slug}`) })),
  ];
}
