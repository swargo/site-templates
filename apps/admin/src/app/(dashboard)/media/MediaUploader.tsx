'use client';

import { Alert, Button, Card, Field, Input, Stack, toast } from '@swargo/design-system';
import { uploadPresigned } from '@vercel/blob/client';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { basePath } from '@/base-path';
import { ALLOWED_TYPES_TEXT, IMAGE_TYPES, MAX_IMAGE_BYTES, TOO_BIG } from '@/lib/media-types';
import { saveBlobMedia } from './actions';

/** Reads the image's size in the browser, so pages can reserve its space (no layout shift). */
async function dimensions(file: File): Promise<{ width?: number; height?: number }> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return {};
  }
}

export function MediaUploader({ mode }: { mode: 'blob' | 'local' }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    // Not a form action: React would clear the chosen file and alt text even when upload fails.
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get('file');
    const alt = String(form.get('alt') ?? '').trim();
    setError(undefined);
    if (!(file instanceof File) || file.size === 0) return setError('Choose an image.');
    if (!alt) return setError('Describe the image so people using screen readers know what it shows.');
    if (file.size > MAX_IMAGE_BYTES) return setError(TOO_BIG);

    startTransition(async () => {
      try {
        const { width, height } = await dimensions(file);
        if (mode === 'blob') {
          // A unique folder per upload, so files never overwrite each other.
          const blob = await uploadPresigned(`media/${crypto.randomUUID()}/${file.name}`, file, {
            access: 'public',
            handleUploadUrl: `${basePath}/api/media/upload`,
            multipart: file.size > 5 * 1024 * 1024,
          });
          // The action re-renders the media page itself.
          await saveBlobMedia({ url: blob.url, alt, width, height });
        } else {
          const body = new FormData();
          body.set('file', file);
          body.set('alt', alt);
          if (width && height) {
            body.set('width', String(width));
            body.set('height', String(height));
          }
          const res = await fetch(`${basePath}/api/media/local`, { method: 'POST', body });
          if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? 'Upload failed.');
          router.refresh();
        }
        formRef.current?.reset();
        toast({ title: 'Image uploaded', tone: 'success' });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Upload failed.');
      }
    });
  };

  return (
    <Card variant="outlined" title="Upload an image" headingLevel={2}>
      <form ref={formRef} onSubmit={submit}>
        <Stack gap={5}>
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label="Image" hint={`${ALLOWED_TYPES_TEXT}, up to 10 MB.`} required>
            <Input name="file" type="file" accept={IMAGE_TYPES.join(',')} />
          </Field>
          <Field label="Alt text" hint="Describe what the image shows, for people who can’t see it." required>
            <Input name="alt" />
          </Field>
          <div>
            <Button type="submit" disabled={pending}>
              {pending ? 'Uploading…' : 'Upload'}
            </Button>
          </div>
        </Stack>
      </form>
    </Card>
  );
}
