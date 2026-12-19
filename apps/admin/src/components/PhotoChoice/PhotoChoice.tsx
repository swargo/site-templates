'use client';

import { Button, Stack } from '@swargo/design-system';
import { PhotoPicker, type LibraryImage } from '../PhotoPicker';

/** One photo from the media library, with Choose/Change and Remove. The caller shows it. */
export function PhotoChoice({ photo, onChange, title }: { photo?: LibraryImage; onChange: (photo: LibraryImage | undefined) => void; title?: string }) {
  return (
    <Stack direction="row" gap={2} wrap>
      <PhotoPicker
        selected={photo ? [photo.id] : []}
        max={1}
        title={title}
        triggerLabel={photo ? 'Change' : 'Choose photo'}
        // The current photo may be older than the loaded library: keep it if it's still chosen.
        onChange={([id], library) => onChange(library.find((img) => img.id === id) ?? (id === photo?.id ? photo : undefined))}
      />
      {photo && (
        <Button variant="ghost" onClick={() => onChange(undefined)}>
          Remove
        </Button>
      )}
    </Stack>
  );
}
