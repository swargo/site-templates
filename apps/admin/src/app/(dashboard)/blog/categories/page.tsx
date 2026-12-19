import { listAdminCategories } from '@site-templates/blog-cms';
import { Stack, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { requireWholeBlog } from '@/lib/session';
import { DeleteButton } from '@/components/DeleteButton';
import { deleteCategoryAction } from '../actions';
import { CategoryForm } from './_components/CategoryForm';

export const metadata: Metadata = { title: 'Categories' };

type Row = Awaited<ReturnType<typeof listAdminCategories>>[number];

export default async function CategoriesPage() {
  await requireWholeBlog();
  const categories = await listAdminCategories();

  const columns: TableColumn<Row>[] = [
    { key: 'name', header: 'Name', cell: (c) => c.name },
    { key: 'description', header: 'Description', cell: (c) => c.description ?? '' },
    { key: 'posts', header: 'Posts', align: 'end', cell: (c) => c.postCount },
    {
      key: 'actions',
      header: <span className="ds-visually-hidden">Actions</span>,
      align: 'end',
      cell: (c) => (
        <Stack direction="row" gap={2} justify="end">
          <CategoryForm category={{ id: c.id, name: c.name, slug: c.slug, description: c.description ?? '' }} />
          <DeleteButton
            name={c.name}
            description="Its page on the blog goes away. Categories with posts can’t be deleted."
            onDelete={deleteCategoryAction.bind(null, c.id)}
          />
        </Stack>
      ),
    },
  ];

  return (
    <Table
      title="Categories"
      description="Group posts by topic. Each post has one category, and each category has a page on the blog."
      actions={<CategoryForm />}
      columns={columns}
      rows={categories}
      getRowKey={(c) => c.id}
      empty="No categories yet. Add one, then choose it on posts."
    />
  );
}
