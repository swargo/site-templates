import { listAdminAuthors } from '@site-templates/blog-cms';
import { Avatar, Stack, Table, Text, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { linkableUsers, onlyOwn, requireBlog } from '@/lib/session';
import { DeleteButton } from '@/components/DeleteButton';
import { deleteAuthorAction } from '../actions';
import { AuthorForm } from './_components/AuthorForm';

export const metadata: Metadata = { title: 'Authors' };

type Row = Awaited<ReturnType<typeof listAdminAuthors>>[number];

export default async function AuthorsPage() {
  const { user, authorId } = await requireBlog();
  const [all, users] = await Promise.all([listAdminAuthors(), linkableUsers(user)]);
  // Staff linked to an author see only that author, to edit their own profile.
  const authors = onlyOwn(all, authorId);

  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (a) => (
        <Stack direction="row" gap={3} align="center">
          <Avatar name={a.name} src={a.avatarUrl ?? undefined} size={32} />
          <Stack gap={0}>
            <Text>{a.name}</Text>
            {a.role && (
              <Text size="sm" tone="muted">
                {a.role}
              </Text>
            )}
          </Stack>
        </Stack>
      ),
    },
    { key: 'login', header: 'Admin login', cell: (a) => a.userName ?? '' },
    { key: 'posts', header: 'Posts', align: 'end', cell: (a) => a.postCount },
    {
      key: 'actions',
      header: <span className="ds-visually-hidden">Actions</span>,
      align: 'end',
      cell: (a) => (
        <Stack direction="row" gap={2} justify="end">
          <AuthorForm
            author={{ id: a.id, name: a.name, slug: a.slug, role: a.role ?? '', bio: a.bio ?? '', avatarMediaId: a.avatarMediaId ?? '', avatarUrl: a.avatarUrl ?? undefined, userId: a.userId ?? '' }}
            users={users}
          />
          {!authorId && (
            <DeleteButton
              name={a.name}
              description="Their author page goes away. Authors with posts can’t be deleted."
              onDelete={deleteAuthorAction.bind(null, a.id)}
            />
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Table
      title="Authors"
      description="Who writes the posts. Each has a page on the blog listing their posts."
      actions={authorId ? undefined : <AuthorForm users={users} />}
      columns={columns}
      rows={authors}
      getRowKey={(a) => a.id}
      empty="No authors yet. Add one, then choose them on posts."
    />
  );
}
