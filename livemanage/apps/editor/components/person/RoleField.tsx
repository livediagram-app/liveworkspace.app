'use client';

// What someone does: picked from a list, or typed. It suggests journeys and looks nothing up.
import { JOB_ROLES } from '@livemanage/templates';
import { Quiet } from './bits';
import { Field } from './Form';
import { PickField } from './PickField';

export function RoleField({
  value,
  compact = false,
  onChange,
}: {
  value: string;
  compact?: boolean;
  onChange: (role: string) => void;
}) {
  const typed = value.trim().toLowerCase();
  const found = JOB_ROLES.filter((role) => role.toLowerCase().includes(typed)).map((role) => ({
    key: role,
  }));
  return (
    <Field label="Job Role">
      {(id) => (
        <>
          <PickField
            id={id}
            tall={!compact}
            value={value}
            found={found}
            heading="Job Roles"
            placeholder={compact ? 'Senior Engineer' : 'Pick a role, or type one'}
            maxLength={200}
            onType={onChange}
            onPick={(role) => onChange(role.key)}
          >
            {(role) => (
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                {role.key}
              </span>
            )}
          </PickField>
          {compact ? null : <Quiet>Suggests journeys that suit them.</Quiet>}
        </>
      )}
    </Field>
  );
}
