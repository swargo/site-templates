'use client';

import { useRef, useState, type FocusEvent, type FormEvent } from 'react';
import type { z } from 'zod';
import { validate, type FieldErrors } from './validate';

interface Options<S extends z.ZodObject> {
  /** Errors the server action returned, shown until the person edits that field. */
  serverErrors?: FieldErrors<S>;
  /** Fields to rewrite in their tidy form when the person leaves them, e.g. ['phone']. */
  format?: (keyof z.input<S> & string)[];
}

type Control = HTMLInputElement | HTMLTextAreaElement;

/**
 * Checks a form in the browser with the same schema the server action uses:
 * - a field is checked when the person leaves it, once they've typed in it;
 * - an error clears as soon as the field is fixed;
 * - submitting checks everything, stops the submit if anything is wrong, and moves
 *   focus to the first problem.
 * The browser's own popup messages are turned off so errors show in each <Field>.
 *
 *   const { errors, formProps } = useFormValidation(schema, { serverErrors: state.errors });
 *   <form action={action} {...formProps}>
 *     <Field label="Email" error={errors.email}>…
 *
 * A form that sends its data itself (no server action) uses handleSubmit instead:
 *   <form {...formProps} onSubmit={handleSubmit((data) => upload(data))}>
 */
export function useFormValidation<S extends z.ZodObject>(schema: S, { serverErrors, format = [] }: Options<S> = {}) {
  const [errors, setErrors] = useState<Partial<Record<string, string>>>(serverErrors ?? {});
  // New server errors replace what's shown (React's "adjust state when a prop changes" pattern).
  const [shownServerErrors, setShownServerErrors] = useState(serverErrors);
  if (serverErrors !== shownServerErrors) {
    setShownServerErrors(serverErrors);
    setErrors(serverErrors ?? {});
  }
  const edited = useRef(new Set<string>());

  const shape = schema.shape as Record<string, z.ZodType>;
  const setError = (name: string, message: string | undefined) =>
    setErrors((prev) => {
      if (prev[name] === message) return prev;
      const { [name]: _, ...rest } = prev;
      return message ? { ...rest, [name]: message } : rest;
    });
  /** Checks one field and shows or clears its error. Returns the result. */
  const checkField = (control: Control) => {
    const result = shape[control.name]?.safeParse(control.value);
    if (result) setError(control.name, result.success ? undefined : result.error.issues[0]?.message);
    return result;
  };

  /** Checks the whole form: shows every error and focuses the first. Returns the result. */
  const checkForm = (form: HTMLFormElement) => {
    const result = validate(schema, new FormData(form));
    setErrors(result.ok ? {} : result.errors);
    if (!result.ok) {
      const first = Object.keys(shape).find((name) => name in result.errors);
      const control = first ? form.elements.namedItem(first) : null;
      if (control instanceof HTMLElement) control.focus();
    }
    return result;
  };

  const formProps = {
    noValidate: true,

    onSubmit(event: FormEvent<HTMLFormElement>) {
      if (!checkForm(event.currentTarget).ok) event.preventDefault();
    },

    onChange(event: FormEvent<HTMLFormElement>) {
      const control = event.target as Control;
      if (!(control.name in shape)) return;
      edited.current.add(control.name);
      // Clear (or update) an error as soon as it's fixed, without waiting for blur.
      if (errors[control.name]) checkField(control);
    },

    onBlur(event: FocusEvent<HTMLFormElement>) {
      const control = event.target;
      if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)) return;
      if (!edited.current.has(control.name)) return;
      const result = checkField(control);
      if (result?.success && format.some((name) => name === control.name) && typeof result.data === 'string') {
        control.value = result.data;
      }
    },
  };

  /** For forms that send their data themselves: always cancels the browser submit, calls onValid with the checked data. */
  const handleSubmit = (onValid: (data: z.output<S>, form: HTMLFormElement) => void) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = checkForm(event.currentTarget);
    if (result.ok) onValid(result.data, event.currentTarget);
  };

  /** Forget what was typed, e.g. after a successful submit resets the form. */
  const reset = () => {
    edited.current.clear();
    setErrors({});
  };

  return { errors: errors as FieldErrors<S>, formProps, handleSubmit, reset };
}
