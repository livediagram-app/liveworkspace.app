import type { Period } from '@livemanage/people';
import { DateInput } from '@liveworkspace/ui';
import { LINE_FIELD } from './bits';
import { Field } from './Form';

/** The first and last day of a period. The other end moves with one where they would cross. */
export const PeriodDays = ({
  period: { start, end },
  locked = false,
  onChange,
}: {
  period: Period;
  locked?: boolean;
  onChange: (next: Period, changed: keyof Period) => void;
}) => (
  <div className="grid grid-cols-2 gap-2.5">
    {(['start', 'end'] as const).map((key) => (
      <Field key={key} label={key === 'start' ? 'From' : 'To'}>
        {(id) => (
          <DateInput
            id={id}
            unstyled
            clearable={false}
            disabled={locked}
            value={key === 'start' ? start : end}
            onCommit={(day) => {
              if (!day) return;
              onChange(
                key === 'start'
                  ? { start: day, end: day > end ? day : end }
                  : { start: day < start ? day : start, end: day },
                key,
              );
            }}
            className={`${LINE_FIELD} !px-2.5 sm:!text-sm`}
          />
        )}
      </Field>
    ))}
  </div>
);
