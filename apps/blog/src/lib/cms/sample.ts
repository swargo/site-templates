import type { Author, Category, CmsAdapter, Post } from './types';

/** Built-in sample content, so the template runs before a CMS is connected. */

const author: Author = { name: 'Sam Rivera', role: 'Editor', bio: 'Writes about design, craft and small businesses.' };
const categories: Category[] = [
  { slug: 'guides', name: 'Guides' },
  { slug: 'news', name: 'News' },
  { slug: 'stories', name: 'Stories' },
];
const [guides, news, stories] = categories as [Category, Category, Category];

const paragraphs = (topic: string) =>
  `<p>This is sample content about ${topic}. Connect a CMS in <code>src/lib/cms</code> to replace it.</p>
<h2>Getting started</h2>
<p>Every post body is HTML styled by the design system's <code>Prose</code> component: headings, lists, quotes, code, images and tables all follow the brand.</p>
<ul><li>Short paragraphs read better on phones.</li><li>Use headings so readers can skim.</li><li>Link to related posts.</li></ul>
<h2>Going further</h2>
<blockquote><p>Good writing is clear thinking made visible.</p></blockquote>
<h3>A smaller section</h3>
<p>Second- and third-level headings appear in the "On this page" list automatically.</p>`;

const posts: Post[] = [
  ['welcome', 'Welcome to the journal', 'What to expect here, and how often.', news, '2026-12-01'],
  ['writing-guide', 'A practical guide to writing for the web', 'Structure, length and tone that work on screens.', guides, '2026-11-20'],
  ['behind-the-scenes', 'Behind the scenes', 'How a small team ships every week.', stories, '2026-11-08'],
  ['seo-basics', 'SEO basics without the jargon', 'Titles, descriptions and links: the parts that matter.', guides, '2026-10-30'],
  ['launch-day', 'Launch day', 'Notes from the day we went live.', stories, '2026-10-12'],
  ['year-in-review', 'The year in review', 'Highlights and lessons from the past twelve months.', news, '2026-09-28'],
].map(([slug, title, excerpt, category, publishedAt]) => ({
  slug: slug as string,
  title: title as string,
  excerpt: excerpt as string,
  category: category as Category,
  publishedAt: publishedAt as string,
  author,
  readingTime: 4,
  html: paragraphs((title as string).toLowerCase()),
}));

export const sampleAdapter: CmsAdapter = {
  async listPosts({ page, perPage, category }) {
    const filtered = category ? posts.filter((p) => p.category?.slug === category) : posts;
    const start = (page - 1) * perPage;
    const summaries = filtered.slice(start, start + perPage).map((post) => {
      const summary: Partial<Post> = { ...post };
      delete summary.html;
      return summary as Omit<Post, 'html'>;
    });
    return { posts: summaries, total: filtered.length };
  },
  async getPost(slug) {
    return posts.find((p) => p.slug === slug);
  },
  async listCategories() {
    return categories;
  },
};
