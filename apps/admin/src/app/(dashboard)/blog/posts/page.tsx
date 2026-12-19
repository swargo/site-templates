import { listAdminPosts, type PostFilter } from '@site-templates/blog-cms';
import { postState } from '@site-templates/blog-cms/schema';
import { ButtonLink, TextLink } from '@site-templates/site-kit/links';
import { Badge, Pagination, Stack, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ListFilters } from '@/components/ListFilters';
import { formatDate } from '@/lib/format';
import { listHref } from '@/lib/list-href';
import { requireBlog } from '@/lib/session';
import { STATE_BADGE } from './state';

export const metadata: Metadata = { title: 'Posts' };

type Row = Awaited<ReturnType<typeof listAdminPosts>>['rows'][number];
const FILTERS: { value: PostFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'draft', label: 'Drafts' },
];

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; page?: string }> }) {
  const { authorId } = await requireBlog();
  const params = await searchParams;
  const q = params.q ?? '';
  const filter = FILTERS.find((f) => f.value === params.filter)?.value ?? 'all';
  const page = Math.max(1, Number(params.page) || 1);
  const { rows, total, pageCount } = await listAdminPosts({ q, filter, page, authorId });

  const pageHref = (p: number) => listHref('/blog/posts', { q, filter: filter === 'all' ? undefined : filter, page: p > 1 ? p : undefined });

  const columns: TableColumn<Row>[] = [
    { key: 'title', header: 'Title', cell: (p) => <TextLink href={`/blog/posts/${p.id}`}>{p.title}</TextLink> },
    {
      key: 'state',
      header: 'Status',
      cell: (p) => {
        const state = STATE_BADGE[postState(p.status, p.publishedAt)];
        return <Badge tone={state.tone}>{state.label}</Badge>;
      },
    },
    { key: 'date', header: 'Publish date', cell: (p) => (p.publishedAt ? formatDate(p.publishedAt) : '') },
    { key: 'author', header: 'Author', cell: (p) => p.author ?? '' },
    { key: 'category', header: 'Category', cell: (p) => p.category ?? '' },
    { key: 'updated', header: 'Edited', cell: (p) => formatDate(p.updatedAt) },
  ];

  return (
    <Stack gap={6}>
      <ListFilters path="/blog/posts" q={q} filters={FILTERS} filter={filter} defaultFilter="all" placeholder="Title or URL name" searchLabel="Search posts" />
      <Table
        title="Posts"
        description={`${total.toLocaleString('en-US')} ${total === 1 ? 'post' : 'posts'}`}
        actions={<ButtonLink href="/blog/posts/new">Write a post</ButtonLink>}
        columns={columns}
        rows={rows}
        getRowKey={(p) => p.id}
        empty={q || filter !== 'all' ? 'No posts match.' : 'No posts yet. Write your first one.'}
      />
      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} getHref={pageHref} linkAs={Link} label="Post pages" />}
    </Stack>
  );
}
