import { listAuthorOptions, listCategoryOptions } from '@site-templates/blog-cms';
import { Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/PageHeader';
import { onlyOwn, requireBlog } from '@/lib/session';
import { PostEditor } from '../_components/PostEditor';

export const metadata: Metadata = { title: 'Write a post' };

export default async function NewPostPage() {
  const { myAuthorId, authorId } = await requireBlog();
  const [allAuthors, categories] = await Promise.all([listAuthorOptions(), listCategoryOptions()]);
  // Staff linked to an author write as that author only.
  const authors = onlyOwn(allAuthors, authorId);
  return (
    <Stack gap={6}>
      <PageHeader parent={{ label: 'Posts', href: '/blog/posts' }} current="Write a post" title="Write a post" />
      <PostEditor
        // New posts are drafts, by the author linked to whoever is signed in.
        initial={{ title: '', slug: '', excerpt: '', body: '', status: 'draft', publishedAt: '', authorId: myAuthorId ?? '', categoryId: '', coverMediaId: '', seoTitle: '', seoDescription: '' }}
        authors={authors}
        categories={categories}
      />
    </Stack>
  );
}
