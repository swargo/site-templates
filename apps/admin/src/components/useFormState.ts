'use client';

import { useState } from 'react';

export type FormErrors = Partial<Record<string, string>>;

/**
 * A controlled form's values and errors. Changing a field clears its error; `field(name)`
 * gives a text input or textarea its name, value, invalid state and change handler.
 */
export function useFormState<T extends Record<string, unknown>>(initial: T) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FormErrors>({});

  const set = (patch: Partial<T>) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors((e) => {
      const stale = Object.keys(patch).filter((key) => key in e);
      if (!stale.length) return e;
      const next = { ...e };
      for (const key of stale) delete next[key];
      return next;
    });
  };
  const reset = () => {
    setValues(initial);
    setErrors({});
  };
  const field = <K extends keyof T & string>(name: K) => ({
    name,
    value: (values[name] as string | undefined) ?? '',
    invalid: Boolean(errors[name]),
    onChange: (e: { target: { value: string } }) => set({ [name]: e.target.value } as Partial<T>),
  });
  return { values, set, errors, setErrors, reset, field };
}
