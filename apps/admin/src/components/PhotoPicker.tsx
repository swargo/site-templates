'use client';

import { Button, Dialog, DialogClose, Media, Stack } from '@swargo/design-system';
import { useState } from 'react';
import { listLibraryAction } from '@/lib/library';
import styles from './PhotoPicker.module.css';

export interface LibraryImage {
  id: string;
  url: string;
  alt: string;
}

interface Props {
  /** The ids chosen now, in order. */
  selected: string[];
  /** How many can be chosen: 1 makes a click replace the choice. */
  max: number;
  /** The new choice, and the library images loaded (to show the ones just picked). */
  onChange: (ids: string[], library: LibraryImage[]) => void;
  /** The button that opens it. */
  triggerLabel: string;
  title?: string;
}

/** Choose photos from the media library, loaded when the picker opens. */
export function PhotoPicker({ selected, max, onChange, triggerLabel, title = max === 1 ? 'Choose a photo' : 'Choose photos' }: Props) {
  const [library, setLibrary] = useState<LibraryImage[]>();
  const [picked, setPicked] = useState(selected);
  const toggle = (id: string) =>
    setPicked((p) => (max === 1 ? (p.includes(id) ? [] : [id]) : p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const open = async () => {
    setPicked(selected);
    // Loaded once: photos are uploaded on the Media page, and going there reloads this one.
    if (!library) setLibrary(await listLibraryAction());
  };
  const description = !library
    ? 'Loading photos…'
    : !library.length
      ? 'Upload photos on the Media page first.'
      : max === 1
        ? 'Pick one.'
        : `Pick up to ${max}, in the order they should show.`;
  return (
    <Dialog
      title={title}
      description={description}
      size="lg"
      onOpenChange={(isOpen) => isOpen && open()}
      trigger={<Button variant="secondary">{triggerLabel}</Button>}
      footer={
        <Stack direction="row" gap={3} justify="end">
          <DialogClose>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <DialogClose>
            {/* Photos already chosen stay chosen even if they're older than the loaded library. */}
            <Button disabled={!library} onClick={() => onChange(picked.slice(0, max), library ?? [])}>
              {max === 1 ? 'Use photo' : `Use ${picked.length === 1 ? '1 photo' : `${picked.length} photos`}`}
            </Button>
          </DialogClose>
        </Stack>
      }
    >
      <ul className={styles.photos}>
        {library?.map((img) => (
          <li key={img.id}>
            <button type="button" className={styles.pick} aria-pressed={picked.includes(img.id)} aria-label={img.alt || 'Untitled photo'} onClick={() => toggle(img.id)}>
              <Media src={img.url} alt="" ratio="1:1" rounded />
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
