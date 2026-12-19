import { count, desc, getDb, pageCount, pageOffset, schema } from '@site-templates/db';
import { CardGrid, Container, EmptyState, Heading, Pagination, Stack, Text } from '@swargo/design-system';
import { ImageIcon } from '@swargo/design-system/icons/ImageIcon';
import type { Metadata } from 'next';
import Link from 'next/link';
import { listHref } from '@/lib/list-href';
import { storageMode } from '@/lib/media';
import { requireUser } from '@/lib/session';
import { MediaItem } from './_components/MediaItem';
import { MediaUploader } from './_components/MediaUploader';

export const metadata: Metadata = { title: 'Media' };

/** Images per page: a few rows of the grid. */
const PAGE_SIZE = 48;

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireUser();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { id, url, alt, size, width, height, createdAt } = schema.media;
  const db = getDb();
  const [items, [total]] = await Promise.all([
    db.select({ id, url, alt, size, width, height }).from(schema.media).orderBy(desc(createdAt), desc(id)).limit(PAGE_SIZE).offset(pageOffset(page, PAGE_SIZE)),
    db.select({ n: count() }).from(schema.media),
  ]);
  const pages = pageCount(total?.n ?? 0, PAGE_SIZE);
  const mode = storageMode();

  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <Stack gap={2}>
          <Heading level={1} size="4xl">
            Media
          </Heading>
          <Text tone="muted">
            Images for posts and products.
            {mode === 'local' && ' Development mode: files are saved in .data/uploads on this computer.'}
          </Text>
        </Stack>
        <MediaUploader mode={mode} />
        {items.length === 0 && page === 1 ? (
          <EmptyState icon={ImageIcon} title="No images yet" description="Upload one above to get started." bordered />
        ) : (
          <CardGrid size="sm" label="Images">
            {items.map((item) => (
              <MediaItem key={item.id} item={item} />
            ))}
          </CardGrid>
        )}
        {pages > 1 && <Pagination page={page} pageCount={pages} getHref={(p) => listHref('/media', { page: p > 1 ? p : undefined })} linkAs={Link} label="Media pages" />}
      </Stack>
    </Container>
  );
}
