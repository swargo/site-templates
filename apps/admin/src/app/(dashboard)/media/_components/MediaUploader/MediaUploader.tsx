'use client';

import { Alert, Button, Card, Field, IconButton, Input, Media, Stack, Text, toast } from '@swargo/design-system';
import { XIcon } from '@swargo/design-system/icons/XIcon';
import { uploadPresigned } from '@vercel/blob/client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { basePath } from '@/base-path';
import { inputProps, validate } from '@site-templates/shared/validation';
import { ALLOWED_TYPES_TEXT, altSchema, IMAGE_TYPES, isImageType, MAX_IMAGE_BYTES, TOO_BIG } from '@/lib/media-types';
import { saveBlobMedia } from '../../actions';
import styles from './MediaUploader.module.css';

/** A chosen file waiting to upload, with its own alt text. */
interface Pending {
  key: string;
  file: File;
  alt: string;
  /** Why the file itself can't be uploaded (type or size), found when it's chosen. */
  problem?: string;
  /** Its alt text's error, or why its upload failed. */
  error?: string;
}

/** How many upload at once: enough to be quick, few enough not to swamp a slow connection. */
const AT_ONCE = 3;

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

/** Why a file can't be uploaded, checked before anything is sent. */
function fileProblem(file: File) {
  if (!isImageType(file.type)) return `Only ${ALLOWED_TYPES_TEXT} images can be uploaded.`;
  if (file.size > MAX_IMAGE_BYTES) return TOO_BIG;
}

async function upload(mode: 'blob' | 'local', file: File, alt: string) {
  if (mode === 'blob') {
    // Measured while it uploads. A unique folder per upload, so files never overwrite each other.
    const [{ width, height }, blob] = await Promise.all([
      dimensions(file),
      uploadPresigned(`media/${crypto.randomUUID()}/${file.name}`, file, {
        access: 'public',
        handleUploadUrl: `${basePath}/api/media/upload`,
        multipart: file.size > 5 * 1024 * 1024,
      }),
    ]);
    await saveBlobMedia({ url: blob.url, alt, width, height });
    return;
  }
  const { width, height } = await dimensions(file);
  const body = new FormData();
  body.set('file', file);
  body.set('alt', alt);
  if (width && height) {
    body.set('width', String(width));
    body.set('height', String(height));
  }
  const res = await fetch(`${basePath}/api/media/local`, { method: 'POST', body });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? 'Upload failed.');
}

/** A chosen file's thumbnail, from a temporary browser URL freed when it goes away. */
function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    // Made and freed in one effect, so React's development double-run can't free one still shown.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url ? <Media src={url} alt="" ratio="1:1" rounded /> : null;
}

/** Choose one or more images, describe each, and upload them together. */
export function MediaUploader({ mode }: { mode: 'blob' | 'local' }) {
  const router = useRouter();
  const [files, setFiles] = useState<Pending[]>([]);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const picker = useRef<HTMLInputElement>(null);

  const update = (key: string, change: Partial<Pending>) => setFiles((all) => all.map((f) => (f.key === key ? { ...f, ...change } : f)));
  const remove = (keys: string[]) => setFiles((all) => all.filter((f) => !keys.includes(f.key)));

  const choose = (chosen: FileList | null) => {
    if (!chosen?.length) return;
    setError(undefined);
    const added = Array.from(chosen, (file) => ({ key: crypto.randomUUID(), file, alt: '', problem: fileProblem(file) }));
    setFiles((all) => [...all, ...added]);
    // Cleared, so choosing the same file again still adds it.
    if (picker.current) picker.current.value = '';
  };

  const submit = () => {
    setError(undefined);
    if (!files.length) return setError('Choose at least one image.');
    // Check everything first: nothing uploads until every image can.
    const checked = files.map((f) => {
      const alt = validate(altSchema, { alt: f.alt });
      return alt.ok ? { ...f, alt: alt.data.alt, error: undefined } : { ...f, error: alt.errors.alt };
    });
    setFiles(checked);
    if (checked.some((f) => f.problem || f.error)) return setError('Fix the images marked below, then upload again.');

    startTransition(async () => {
      const done: string[] = [];
      const queue = [...checked];
      const worker = async () => {
        for (let f = queue.shift(); f; f = queue.shift()) {
          try {
            await upload(mode, f.file, f.alt);
            done.push(f.key);
          } catch (e) {
            update(f.key, { error: e instanceof Error ? e.message : 'Upload failed.' });
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(AT_ONCE, checked.length) }, worker));
      remove(done);
      // Once for the whole batch: the save action doesn't refresh the page per image.
      router.refresh();
      const failed = checked.length - done.length;
      if (done.length) toast({ title: done.length === 1 ? 'Image uploaded' : `${done.length} images uploaded`, tone: 'success' });
      if (failed) setError(`${failed === 1 ? '1 image' : `${failed} images`} didn’t upload. They’re still below: try again.`);
    });
  };

  return (
    <Card variant="outlined" title="Upload images" headingLevel={2}>
      <Stack gap={5}>
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Images" hint={`${ALLOWED_TYPES_TEXT}, up to 10 MB each. Choose several at once if you like.`}>
          <Input ref={picker} type="file" multiple accept={IMAGE_TYPES.join(',')} disabled={pending} onChange={(e) => choose(e.target.files)} />
        </Field>
        {files.length > 0 && (
          <ul className={styles.files} aria-label="Images to upload">
            {files.map((f) => (
              <li key={f.key} className={styles.file}>
                <div className={styles.preview}>
                  <Preview file={f.file} />
                </div>
                <Stack gap={2}>
                  <Text size="sm" tone="muted" className={styles.name}>
                    {f.file.name}
                  </Text>
                  <Field
                    label="Alt text"
                    hint="Describe what the image shows, for people who can’t see it."
                    required
                    error={f.problem ?? f.error}
                  >
                    <Input aria-label={`Alt text for ${f.file.name}`} value={f.alt} disabled={pending} onChange={(e) => update(f.key, { alt: e.target.value, error: undefined })} {...inputProps.altText} />
                  </Field>
                </Stack>
                <IconButton icon={XIcon} label={`Remove ${f.file.name}`} variant="ghost" size="sm" disabled={pending} onClick={() => remove([f.key])} />
              </li>
            ))}
          </ul>
        )}
        <div>
          <Button onClick={submit} disabled={pending || !files.length}>
            {pending ? 'Uploading…' : files.length > 1 ? `Upload ${files.length} images` : 'Upload'}
          </Button>
        </div>
      </Stack>
    </Card>
  );
}
