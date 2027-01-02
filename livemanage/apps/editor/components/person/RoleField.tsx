'use client';

// What someone does: picked from a list, or typed. It suggests journeys and looks nothing up.
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { suggest, unlessSaid } from '@/lib/person/suggest';
import { useJobRoles } from '@/lib/person/useJobRoles';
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
  const { accountUserId } = useAccountBootstrap();
  const { used, common, all } = useJobRoles(accountUserId ?? null);
  const found = suggest([used, value.trim() ? all : common], value);
  return (
    <Field label="Job Role">
      {(id) => (
        <>
          <PickField
            id={id}
            tall={!compact}
            value={value}
            found={unlessSaid(found, value)}
            offers={all.length + used.length > 0}
            heading="Job Roles"
            placeholder={compact ? 'Pick or type a role' : 'Pick a role, or type one'}
            maxLength={200}
            onType={onChange}
            onPick={(role) => onChange(role.name)}
          >
            {(role) => (
              <>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                  {role.name}
                </span>
                {role.used ? (
                  <span className="shrink-0 text-[13px] text-muted">Used Before</span>
                ) : null}
              </>
            )}
          </PickField>
          {compact ? null : <Quiet>Suggests journeys that suit them.</Quiet>}
        </>
      )}
    </Field>
  );
}
