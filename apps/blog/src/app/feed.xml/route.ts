import { siteOrigin } from '@site-templates/site-kit/request';
import { basePath } from '@/base-path';
import { cms } from '@/lib/cms';
import { site } from '@/site.config';

/** How many of the newest posts the feed carries. */
const ITEMS = 20;

const xml = (text: string) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

/** /blog/feed.xml: the newest posts as RSS 2.0, for feed readers. */
export async function GET() {
  const [origin, { posts }] = await Promise.all([siteOrigin(), cms.listPosts({ page: 1, perPage: ITEMS })]);
  const home = `${origin}${basePath}`;
  const items = posts.map((post) => {
    const link = `${home}/posts/${post.slug}`;
    return [
      '<item>',
      `<title>${xml(post.title)}</title>`,
      `<link>${xml(link)}</link>`,
      `<guid isPermaLink="true">${xml(link)}</guid>`,
      `<pubDate>${new Date(post.publishedAt).toUTCString()}</pubDate>`,
      post.excerpt && `<description>${xml(post.excerpt)}</description>`,
      post.author && `<dc:creator>${xml(post.author.name)}</dc:creator>`,
      post.category && `<category>${xml(post.category.name)}</category>`,
      '</item>',
    ]
      .filter(Boolean)
      .join('');
  });
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${xml(site.name)}</title>
<link>${xml(home)}</link>
<description>${xml(site.description)}</description>
<language>en-us</language>
<atom:link href="${xml(`${home}/feed.xml`)}" rel="self" type="application/rss+xml"/>
${items.join('\n')}
</channel>
</rss>`;
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
