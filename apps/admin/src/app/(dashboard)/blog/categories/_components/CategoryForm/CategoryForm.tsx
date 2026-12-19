'use client';

import { categorySchema, LIMITS, type CategoryInput } from '@site-templates/blog-cms/schema';
import { inputProps, slugify } from '@site-templates/shared/validation';
import { Button, Dialog, DialogClose, Field, Input, Stack, Textarea } from '@swargo/design-system';
import { saveCategoryAction } from '../../../actions';
import { useDialogForm } from '@/hooks/useDialogForm';

const EMPTY: CategoryInput = { name: '', slug: '', description: '' };

/** Add a category (no category) or edit one, in a dialog. */
export function CategoryForm({ category }: { category?: CategoryInput & { id: string } }) {
  const form = useDialogForm(categorySchema, category ?? EMPTY, (values) => saveCategoryAction(values, category?.id), category ? 'Category saved' : 'Category added');
  const { values, set, errors, field } = form;
  return (
    <Dialog
      title={category ? `Edit ${category.name}` : 'Add category'}
      size="md"
      open={form.open}
      onOpenChange={form.onOpenChange}
      trigger={
        <Button variant={category ? 'ghost' : 'primary'} size={category ? 'sm' : 'md'}>
          {category ? 'Edit' : 'Add category'}
        </Button>
      }
    >
      <form onSubmit={form.submit} noValidate>
        <Stack gap={4}>
          <Field label="Name" error={errors.name} required>
            <Input {...field('name')} maxLength={LIMITS.name} onChange={(e) => set({ name: e.target.value, ...(!category && { slug: slugify(e.target.value) }) })} />
          </Field>
          <Field label="URL name" hint={`Its page: /blog/categories/${values.slug || 'url-name'}`} error={errors.slug} required>
            <Input {...field('slug')} {...inputProps.slug} />
          </Field>
          <Field label="Description" hint="Optional. Shown at the top of its page." error={errors.description}>
            <Textarea {...field('description')} rows={2} maxLength={LIMITS.description} />
          </Field>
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
