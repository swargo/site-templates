import { asc, getDb, schema } from '@site-templates/db';
import { Badge, Container, Stack, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { formatDate } from '@/lib/format';
import { requireUser } from '@/lib/session';
import { AddUserForm } from './AddUserForm';
import { ChangePasswordForm } from './ChangePasswordForm';
import { RemoveUserButton } from './RemoveUserButton';

export const metadata: Metadata = { title: 'Users' };

type Row = { id: string; name: string; email: string; createdAt: Date };

export default async function UsersPage() {
  const me = await requireUser();
  const users = await getDb()
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, createdAt: schema.user.createdAt })
    .from(schema.user)
    .orderBy(asc(schema.user.createdAt));

  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (u) =>
        u.id === me.id ? (
          <>
            {u.name} <Badge>You</Badge>
          </>
        ) : (
          u.name
        ),
    },
    { key: 'email', header: 'Email', cell: (u) => u.email },
    { key: 'joined', header: 'Added', cell: (u) => formatDate(u.createdAt) },
    { key: 'actions', header: <span className="ds-visually-hidden">Actions</span>, align: 'end', cell: (u) => (u.id === me.id ? null : <RemoveUserButton id={u.id} name={u.name} />) },
  ];

  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <Table title="Users" description="Everyone who can sign in to this admin." columns={columns} rows={users} getRowKey={(u) => u.id} />
        <AddUserForm />
        <ChangePasswordForm />
      </Stack>
    </Container>
  );
}
