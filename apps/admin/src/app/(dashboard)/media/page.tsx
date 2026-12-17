import { desc, getDb, schema } from '@site-templates/db';
import { CardGrid, Container, EmptyState, Heading, Stack, Text } from '@swargo/design-system';
import { ImageIcon } from '@swargo/design-system/icons/ImageIcon';
import type { Metadata } from 'next';
import { storageMode } from '@/lib/media';
import { requireUser } from '@/lib/session';
import { MediaItem } from './MediaItem';
import { MediaUploader } from './MediaUploader';

export const metadata: Metadata = { title: 'Media' };

export default async function MediaPage() {
  await requireUser();
  const { id, url, alt, size, width, height, createdAt } = schema.media;
  const items = await getDb().select({ id, url, alt, size, width, height }).from(schema.media).orderBy(desc(createdAt));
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
        {items.length === 0 ? (
          <EmptyState icon={ImageIcon} title="No images yet" description="Upload one above to get started." bordered />
        ) : (
          <CardGrid size="sm" label="Images">
            {items.map((item) => (
              <MediaItem key={item.id} item={item} />
            ))}
          </CardGrid>
        )}
      </Stack>
    </Container>
  );
}
