'use client';

import { LIMITS, postSchema, postState, type PostInput } from '@site-templates/blog-cms/schema';
import { inputProps, slugify, validate } from '@site-templates/shared/validation';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Media,
  NativeSelect,
  Stack,
  Textarea,
  toast,
} from '@swargo/design-system';
import { useRouter } from 'next/navigation';
import { useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EditorLayout } from '@/components/EditorLayout';
import { PhotoChoice } from '@/components/PhotoChoice';
import type { LibraryImage } from '@/components/PhotoPicker';
import { useFormState } from '@/hooks/useFormState';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { deletePostAction, previewUrlAction, savePostAction } from '../../actions';
import { RichTextEditor, type RichTextHandle } from '../RichTextEditor';
import { STATE_BADGE } from '../../state';

/** True in the browser after hydrating; false while rendering on the server. */
const useInBrowser = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

/** An ISO time as a datetime-local value, in the browser's time zone ("2026-12-18T09:30"). */
function toLocalInput(iso: string | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface Props {
  id?: string;
  initial: PostInput;
  cover?: LibraryImage;
  authors: { id: string; name: string }[];
  categories: { id: string; name: string }[];
}

/** Write or edit a post: title, body, cover, author, category, publishing and search listing. */
export function PostEditor({ id, initial, cover: initialCover, authors, categories }: Props) {
  const router = useRouter();
  const { values: post, set, errors, setErrors, field } = useFormState(initial);
  // The publish date input shows local time, which only the browser knows (the server's
  // time zone isn't the editor's): it's empty in the server's HTML and filled in after.
  const inBrowser = useInBrowser();
  const body = useRef<RichTextHandle>(null);
  const [cover, setCover] = useState(initialCover);
  const [slugEdited, setSlugEdited] = useState(Boolean(id));
  const [pending, startTransition] = useTransition();

  const values = (): PostInput => ({ ...post, body: body.current?.getHTML() ?? post.body });
  // The editor writes the HTML its own way, so the body counts as changed once it's typed in
  // (not by comparing HTML).
  const bodyEdited = useRef(false);
  useUnsavedChanges(() => ({ ...post, body: bodyEdited.current }));
  const state = postState(post.status, post.publishedAt || null);

  /** Saves; resolves to the post's id, or undefined if there were errors. */
  const save = async (): Promise<string | undefined> => {
    const input = values();
    const checked = validate(postSchema, input);
    if (!checked.ok) {
      setErrors(checked.errors);
      return undefined;
    }
    setErrors({});
    const result = await savePostAction(input, id);
    if (!result.ok) {
      setErrors(result.errors);
      return undefined;
    }
    return result.id;
  };

  const onSave = () =>
    startTransition(async () => {
      const savedId = await save();
      if (!savedId) return;
      toast({ title: id ? 'Post saved' : 'Post added', tone: 'success' });
      // A new post goes back to the list, where it now shows; edits stay open.
      if (id) router.refresh();
      else router.push('/blog/posts');
    });

  // Saves first, so the preview shows what's on screen. The tab opens right away (a popup
  // opened after waiting would be blocked) and loads the preview once it's ready.
  const onPreview = () => {
    const tab = window.open('', '_blank');
    startTransition(async () => {
      const savedId = await save();
      if (!savedId) return tab?.close();
      const url = await previewUrlAction(savedId);
      if (tab) tab.location.href = url;
      // Still writing: a new post opens as saved, so saving again updates it rather than adding another.
      if (!id) router.push(`/blog/posts/${savedId}`);
      else router.refresh();
    });
  };

  const errorCount = Object.keys(errors).length;
  const options = (items: { id: string; name: string }[], none: string) => [{ value: '', label: none }, ...items.map((i) => ({ value: i.id, label: i.name }))];

  const sidebar = (
    <Stack gap={6}>
      <Card title="Publishing" headingLevel={2}>
        <Stack gap={4}>
          <div>
            <Badge tone={STATE_BADGE[state].tone}>{STATE_BADGE[state].label}</Badge>
          </div>
          <Field label="Status" hint="Drafts are only seen here and in previews.">
            <NativeSelect
              name="status"
              value={post.status}
              options={[
                { value: 'draft', label: 'Draft' },
                { value: 'published', label: 'Published' },
              ]}
              onChange={(e) => set({ status: e.target.value as PostInput['status'] })}
            />
          </Field>
          <Field
            label="Publish date"
            hint={post.status === 'published' ? 'Leave empty to publish now. A future time schedules it.' : 'Optional: when it should go live.'}
            error={errors.publishedAt}
          >
            <Input
              type="datetime-local"
              name="publishedAt"
              value={inBrowser ? toLocalInput(post.publishedAt) : ''}
              invalid={Boolean(errors.publishedAt)}
              onChange={(e) => set({ publishedAt: e.target.value ? new Date(e.target.value).toISOString() : '' })}
            />
          </Field>
        </Stack>
      </Card>

      <Card title="Details" headingLevel={2}>
        <Stack gap={4}>
          <Field label="Author" hint={authors.length ? undefined : 'Add authors under Blog → Authors.'}>
            <NativeSelect name="authorId" value={post.authorId ?? ''} options={options(authors, 'No author')} onChange={(e) => set({ authorId: e.target.value })} />
          </Field>
          <Field label="Category" hint={categories.length ? undefined : 'Add categories under Blog → Categories.'}>
            <NativeSelect
              name="categoryId"
              value={post.categoryId ?? ''}
              options={options(categories, 'No category')}
              onChange={(e) => set({ categoryId: e.target.value })}
            />
          </Field>
        </Stack>
      </Card>

      <Card title="Cover photo" description="Shown on the post and its card. Upload photos on the Media page." headingLevel={2}>
        <Stack gap={3}>
          {cover && <Media src={cover.url} alt={cover.alt} ratio="16:9" rounded />}
          <PhotoChoice
            photo={cover}
            title="Choose a cover photo"
            onChange={(picked) => {
              setCover(picked);
              set({ coverMediaId: picked?.id ?? '' });
            }}
          />
        </Stack>
      </Card>
    </Stack>
  );

  return (
    <Stack gap={6}>
      {errorCount > 0 && <Alert tone="danger">Fix the highlighted fields, then save again.</Alert>}
      <EditorLayout sidebarLabel="Post settings" sidebar={sidebar}>
        <Stack gap={6}>
          <Field label="Title" error={errors.title} required>
            <Input
              {...field('title')}
              maxLength={LIMITS.title}
              onChange={(e) => set({ title: e.target.value, ...(!slugEdited && { slug: slugify(e.target.value) }) })}
            />
          </Field>
          <Field label="URL name" hint={`The post's address: /blog/posts/${post.slug || 'url-name'}`} error={errors.slug} required>
            <Input
              {...field('slug')}
              {...inputProps.slug}
              onChange={(e) => {
                setSlugEdited(true);
                set({ slug: e.target.value });
              }}
            />
          </Field>
          <Field label="Body" error={errors.body}>
            {/* Field labels its input; the editor names itself with the same text. */}
            <RichTextEditor
              label="Body"
              ref={body}
              initialHtml={initial.body}
              invalid={Boolean(errors.body)}
              // Clear the body's error on typing; the HTML itself is read when saving.
              onInput={() => {
                bodyEdited.current = true;
                setErrors((e) => {
                  if (!('body' in e)) return e;
                  const next = { ...e };
                  delete next.body;
                  return next;
                });
              }}
            />
          </Field>
          <Field label="Excerpt" hint="A sentence or two for post cards and search results." error={errors.excerpt}>
            <Textarea {...field('excerpt')} rows={2} autoGrow maxLength={LIMITS.excerpt} />
          </Field>
          <Card title="Search listing" description="How the post appears in Google. Leave empty to use the title and excerpt." headingLevel={2}>
            <Stack gap={4}>
              <Field label="Search title" error={errors.seoTitle}>
                <Input {...field('seoTitle')} maxLength={LIMITS.seoTitle} />
              </Field>
              <Field label="Search description" error={errors.seoDescription}>
                <Textarea {...field('seoDescription')} rows={2} maxLength={LIMITS.seoDescription} />
              </Field>
            </Stack>
          </Card>
          <Stack direction="row" gap={3} justify="between" wrap>
            <Stack direction="row" gap={3} wrap>
              <Button disabled={pending} onClick={onSave}>
                {pending ? 'Saving…' : id ? 'Save changes' : 'Add post'}
              </Button>
              <Button variant="secondary" disabled={pending} onClick={onPreview}>
                Preview
              </Button>
            </Stack>
            {id && (
              <ConfirmDialog
                title="Delete this post?"
                description="This can’t be undone. To take it off the blog but keep it, set it back to Draft."
                confirmLabel="Delete"
                trigger={<Button variant="danger">Delete post</Button>}
                onConfirm={() => deletePostAction(id)}
              />
            )}
          </Stack>
        </Stack>
      </EditorLayout>
    </Stack>
  );
}
