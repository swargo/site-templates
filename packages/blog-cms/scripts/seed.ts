/**
 * Loads sample authors, categories and posts into the local development database, so the
 * blog has something to show. Only runs on an empty blog, and never on a live database.
 *   npm run db:seed
 */
import { loadRootEnv } from '@site-templates/db/load-env';

loadRootEnv();
const { getDb, schema } = await import('@site-templates/db');
const { databaseUrl, LOCAL_DATABASE_URL } = await import('@site-templates/db/env');
const { cleanBody, readingTime } = await import('../src/html');

if (databaseUrl() !== LOCAL_DATABASE_URL) {
  console.error('Not seeding: DATABASE_URL points at a database other than the local one.');
  process.exit(1);
}

const db = getDb();
if ((await db.select({ id: schema.posts.id }).from(schema.posts).limit(1)).length) {
  console.log('Blog already has posts: not seeding.');
  process.exit(0);
}

const body = (topic: string) =>
  cleanBody(`<p>This is sample content about ${topic}. Edit or delete it in the admin, under Blog.</p>
<h2>Getting started</h2>
<p>Every post body is styled by the design system's <code>Prose</code> component: headings, lists, quotes, code, images and tables all follow the brand.</p>
<ul><li>Short paragraphs read better on phones.</li><li>Use headings so readers can skim.</li><li>Link to related posts.</li></ul>
<h2>Going further</h2>
<blockquote><p>Good writing is clear thinking made visible.</p></blockquote>
<h3>A smaller section</h3>
<p>Second- and third-level headings appear in the "On this page" list automatically.</p>`);

const day = 24 * 60 * 60 * 1000;
const daysFromNow = (n: number) => new Date(Date.now() + n * day);

await db.transaction(async (tx) => {
  const [sam, priya] = await tx
    .insert(schema.authors)
    .values([
      { slug: 'sam-rivera', name: 'Sam Rivera', role: 'Editor', bio: 'Writes about design, craft and small businesses.' },
      { slug: 'priya-shah', name: 'Priya Shah', role: 'Contributor', bio: 'Covers marketing, search and growing an audience.' },
    ])
    .returning();
  const [guides, news, stories] = await tx
    .insert(schema.categories)
    .values([
      { slug: 'guides', name: 'Guides', description: 'How-tos and practical advice.' },
      { slug: 'news', name: 'News' },
      { slug: 'stories', name: 'Stories' },
    ])
    .returning();

  const samples = [
    ['welcome', 'Welcome to the journal', 'What to expect here, and how often.', news, sam, -17],
    ['writing-guide', 'A practical guide to writing for the web', 'Structure, length and tone that work on screens.', guides, sam, -28],
    ['behind-the-scenes', 'Behind the scenes', 'How a small team ships every week.', stories, sam, -40],
    ['seo-basics', 'SEO basics without the jargon', 'Titles, descriptions and links: the parts that matter.', guides, priya, -49],
    ['launch-day', 'Launch day', 'Notes from the day we went live.', stories, priya, -67],
    ['year-in-review', 'The year in review', 'Highlights and lessons from the past twelve months.', news, sam, -81],
    // Shows how the admin lists the other states: not on the blog.
    ['coming-soon', 'Something new is coming', 'A scheduled post: it goes live next week.', news, sam, 7],
    ['notes-draft', 'Notes for a future post', 'A draft: only visible in the admin.', guides, priya, null],
  ] as const;
  await tx.insert(schema.posts).values(
    samples.map(([slug, title, excerpt, category, author, days]) => {
      const html = body(title.toLowerCase());
      return {
        slug,
        title,
        excerpt,
        body: html,
        readingTime: readingTime(html),
        status: days === null ? ('draft' as const) : ('published' as const),
        publishedAt: days === null ? null : daysFromNow(days),
        categoryId: category!.id,
        authorId: author!.id,
      };
    }),
  );
});

console.log('Seeded the blog: 2 authors, 3 categories, 8 posts (1 scheduled, 1 draft).');
process.exit(0);
