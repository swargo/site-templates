'use client';

import { validate } from '@site-templates/shared/validation';
import { toast } from '@swargo/design-system';
import { useState, useTransition } from 'react';
import { useFormState, type FormErrors } from '@/components/useFormState';

type Schema = Parameters<typeof validate>[0];
type SaveResult = { ok: true } | { ok: false; errors: FormErrors };

/**
 * A small form in a dialog (an author, a category): its values and errors, and a submit
 * that checks in the browser, saves, and closes with a toast. Reopening starts over from
 * `initial`.
 */
export function useDialogForm<T extends Record<string, unknown>>(schema: Schema, initial: T, save: (values: T) => Promise<SaveResult>, savedMessage: string) {
  const [open, setOpen] = useState(false);
  const form = useFormState(initial);
  const [pending, startTransition] = useTransition();

  const onOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) form.reset();
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const checked = validate(schema, form.values);
    if (!checked.ok) return form.setErrors(checked.errors);
    startTransition(async () => {
      const result = await save(form.values);
      if (!result.ok) return form.setErrors(result.errors);
      toast({ title: savedMessage, tone: 'success' });
      setOpen(false);
    });
  };
  return { ...form, open, onOpenChange, pending, submit };
}
