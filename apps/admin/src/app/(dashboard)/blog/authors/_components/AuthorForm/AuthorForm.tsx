'use client';

import { authorSchema, LIMITS, type AuthorInput } from '@site-templates/blog-cms/schema';
import { inputProps, slugify } from '@site-templates/shared/validation';
import { Avatar, Button, Dialog, DialogClose, Field, Input, NativeSelect, Stack, Textarea } from '@swargo/design-system';
import { useState } from 'react';
import { PhotoChoice } from '@/components/PhotoChoice';
import type { LibraryImage } from '@/components/PhotoPicker';
import { saveAuthorAction } from '../../../actions';
import { useDialogForm } from '@/hooks/useDialogForm';

export interface AuthorValues extends AuthorInput {
  id: string;
  avatarUrl?: string;
}

const EMPTY: AuthorInput = { name: '', slug: '', role: '', bio: '', avatarMediaId: '', userId: '' };

/** Add an author (no author) or edit one, in a dialog. Without `users` (for staff), the linked login isn't shown. */
export function AuthorForm({ author, users }: { author?: AuthorValues; users?: { id: string; name: string; email: string }[] }) {
  const form = useDialogForm(authorSchema, author ?? EMPTY, (values) => saveAuthorAction(values, author?.id), author ? 'Author saved' : 'Author added');
  const initialPhoto: LibraryImage | undefined = author?.avatarMediaId ? { id: author.avatarMediaId, url: author.avatarUrl ?? '', alt: '' } : undefined;
  const [photo, setPhoto] = useState(initialPhoto);
  const { values, set, errors, field } = form;

  return (
    <Dialog
      title={author ? `Edit ${author.name}` : 'Add author'}
      size="md"
      open={form.open}
      onOpenChange={(open) => {
        form.onOpenChange(open);
        if (open) setPhoto(initialPhoto);
      }}
      trigger={
        <Button variant={author ? 'ghost' : 'primary'} size={author ? 'sm' : 'md'}>
          {author ? 'Edit' : 'Add author'}
        </Button>
      }
    >
      <form onSubmit={form.submit} noValidate>
        <Stack gap={4}>
          <Field label="Name" error={errors.name} required>
            <Input
              {...field('name')}
              maxLength={LIMITS.name}
              // New authors get a URL name from their name until it's edited.
              onChange={(e) => set({ name: e.target.value, ...(!author && { slug: slugify(e.target.value) }) })}
            />
          </Field>
          <Field label="URL name" hint={`Their page: /blog/authors/${values.slug || 'url-name'}`} error={errors.slug} required>
            <Input {...field('slug')} {...inputProps.slug} />
          </Field>
          <Field label="Role" hint="Optional, like Editor." error={errors.role}>
            <Input {...field('role')} maxLength={LIMITS.role} />
          </Field>
          <Field label="Bio" hint="Shown on their posts and author page." error={errors.bio}>
            <Textarea {...field('bio')} rows={3} maxLength={LIMITS.bio} />
          </Field>
          <Field label="Photo">
            <Stack direction="row" gap={3} align="center">
              <Avatar name={values.name || 'Author'} src={photo?.url} size={48} />
              <PhotoChoice
                photo={photo}
                onChange={(picked) => {
                  setPhoto(picked);
                  set({ avatarMediaId: picked?.id ?? '' });
                }}
              />
            </Stack>
          </Field>
          {users && (
            <Field label="Admin login" hint="Optional. Their new posts start with this author. Staff linked here work on this author’s posts only." error={errors.userId}>
              <NativeSelect
                name="userId"
                value={values.userId ?? ''}
                options={[{ value: '', label: 'None (a guest writer)' }, ...users.map((u) => ({ value: u.id, label: `${u.name} (${u.email})` }))]}
                onChange={(e) => set({ userId: e.target.value })}
              />
            </Field>
          )}
          <Stack direction="row" gap={3} justify="end">
            <DialogClose>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={form.pending}>
              {form.pending ? 'Saving…' : 'Save'}
            </Button>
          </Stack>
        </Stack>
      </form>
    </Dialog>
  );
}
