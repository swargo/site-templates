'use client';

import { inputProps } from '@site-templates/shared/validation';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { Button, Card, Field, Input, Media, Stack, Text, toast } from '@swargo/design-system';
import Image from 'next/image';
import { useState, useTransition } from 'react';
import { altSchema } from '@/lib/media-types';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { deleteMedia, updateAlt } from '../../actions';

interface MediaItemProps {
  item: { id: string; url: string; alt: string; size: number; width: number | null; height: number | null };
}

const kb = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString('en-US')} KB`;

export function MediaItem({ item }: MediaItemProps) {
  const [alt, setAlt] = useState(item.alt);
  const [pending, startTransition] = useTransition();
  const { errors, formProps } = useFormValidation(altSchema);

  return (
    <Card variant="outlined">
      <Stack gap={4}>
        <Media src={item.url} alt={item.alt} ratio="1:1" sizes="(width >= 768px) 240px, 50vw" imageAs={Image} rounded />
        <Text size="sm" tone="muted">
          {item.width && item.height ? `${item.width} × ${item.height} · ` : ''}
          {kb(item.size)}
        </Text>
        <form
          action={() =>
            startTransition(async () => {
              await updateAlt(item.id, alt);
              toast({ title: 'Alt text saved', tone: 'success' });
            })
          }
          {...formProps}
        >
          <Stack gap={3}>
            <Field label="Alt text" error={errors.alt}>
              <Input name="alt" value={alt} onChange={(e) => setAlt(e.target.value)} size="sm" {...inputProps.altText} />
            </Field>
            <Stack direction="row" gap={2} wrap>
              <Button type="submit" size="sm" variant="secondary" disabled={pending || alt === item.alt}>
                Save
              </Button>
              <ConfirmDialog
                title="Delete this image?"
                description="The file is deleted too. Pages using it will lose it."
                confirmLabel="Delete"
                onConfirm={async () => {
                  const { error } = await deleteMedia(item.id);
                  if (error) return error;
                  toast({ title: 'Image deleted' });
                }}
                trigger={
                  <Button type="button" size="sm" variant="danger" disabled={pending}>
                    Delete
                  </Button>
                }
              />
            </Stack>
          </Stack>
        </form>
      </Stack>
    </Card>
  );
}
