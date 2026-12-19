import { listAuthorLogins } from '@site-templates/blog-cms';
import { listStaffLogins } from '@site-templates/booking';
import { asc, getDb, schema } from '@site-templates/db';
import { clientConfig } from '@site-templates/site-kit/config';
import { FEATURES } from '@site-templates/site-kit/features';
import { Badge, Container, Stack, Table, Text, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { formatDate } from '@/lib/format';
import { accessLabel, requireAdmin } from '@/lib/session';
import type { AreaOption } from './_components/AccessFields';
import { AddUserForm } from './_components/AddUserForm';
import { EditAccessButton } from './_components/EditAccessButton';
import { RemoveUserButton } from './_components/RemoveUserButton';

export const metadata: Metadata = { title: 'Users' };

const AREAS: AreaOption[] = clientConfig.features.map((f) => ({ value: f, label: FEATURES[f].label }));

export default async function UsersPage() {
  const me = await requireAdmin();
  const { user } = schema;
  const has = (f: (typeof AREAS)[number]['value']) => clientConfig.features.includes(f);
  const [rows, authorLinks, staffLinks] = await Promise.all([
    getDb()
      .select({ id: user.id, name: user.name, email: user.email, role: user.role, areas: user.areas, createdAt: user.createdAt })
      .from(user)
      .orderBy(asc(user.createdAt)),
    has('blog') ? listAuthorLogins() : [],
    has('scheduling') ? listStaffLogins() : [],
  ]);
  // Only the site's areas, in its order.
  const users = rows.map((u) => ({ ...u, areas: AREAS.map((a) => a.value).filter((a) => u.areas.includes(a)) }));
  type Row = (typeof users)[number];

  /** What a staff user can use, and the profiles that limit them to their own work. */
  const access = (u: Row) => {
    if (u.role === 'admin') return <Badge tone="primary">Admin</Badge>;
    const author = authorLinks.find((l) => l.userId === u.id);
    const member = staffLinks.find((l) => l.userId === u.id);
    const own = [author && `posts by ${author.name}`, member && `bookings with ${member.name}`].filter(Boolean);
    return (
      <Stack gap={0}>
        <Text>{accessLabel(u)}</Text>
        {own.length > 0 && (
          <Text size="sm" tone="muted">
            Only {own.join(' and ')}
          </Text>
        )}
      </Stack>
    );
  };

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
    { key: 'access', header: 'Access', cell: access },
    { key: 'joined', header: 'Added', cell: (u) => formatDate(u.createdAt) },
    {
      key: 'actions',
      header: <span className="ds-visually-hidden">Actions</span>,
      align: 'end',
      cell: (u) => (
        <Stack direction="row" gap={2} justify="end">
          <EditAccessButton id={u.id} name={u.name} access={{ role: u.role, areas: u.areas }} areas={AREAS} isYou={u.id === me.id} />
          {u.id !== me.id && <RemoveUserButton id={u.id} name={u.name} />}
        </Stack>
      ),
    },
  ];

  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Table
        title="Users"
        description="Everyone who can sign in to this admin. Admins can use everything; staff only the areas chosen for them. Everyone changes their own password under Account."
        actions={<AddUserForm areas={AREAS} />}
        columns={columns}
        rows={users}
        getRowKey={(u) => u.id}
      />
    </Container>
  );
}
