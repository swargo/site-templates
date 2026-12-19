'use client';

import type { UserAccess } from '@site-templates/auth/schema';
import { RadioGroup } from '@swargo/design-system';
import { CheckboxGroup } from '@/components/CheckboxGroup';

export interface AreaOption {
  value: UserAccess['areas'][number];
  label: string;
}

interface Props {
  value: UserAccess;
  onChange: (value: UserAccess) => void;
  /** The site's areas (its features). */
  areas: AreaOption[];
  errors?: Partial<Record<'role' | 'areas', string>>;
  /** For your own account: you can't change your own role, so there's always an admin. */
  lockRole?: boolean;
}

/** A user's role, and the areas a staff user can use. Also submits as `role` and `areas`. */
export function AccessFields({ value, onChange, areas, errors, lockRole }: Props) {
  return (
    <>
      <RadioGroup
        legend="Role"
        name="role"
        value={value.role}
        onChange={(e) => onChange({ ...value, role: e.target.value as UserAccess['role'] })}
        disabled={lockRole}
        hint={lockRole ? 'You can’t change your own role.' : undefined}
        error={errors?.role}
        options={[
          { value: 'admin', label: 'Admin', description: 'Everything, including users and settings.' },
          { value: 'staff', label: 'Staff', description: 'Only the areas ticked, plus the media library.' },
        ]}
      />
      {value.role === 'staff' && (
        <CheckboxGroup
          legend="Areas"
          name="areas"
          options={areas}
          value={value.areas}
          onChange={(checked) => onChange({ ...value, areas: checked as UserAccess['areas'] })}
        />
      )}
    </>
  );
}
