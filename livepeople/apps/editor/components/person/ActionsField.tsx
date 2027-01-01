'use client';

// The actions agreed in a catchup or a meeting, as they are written.
import { RECORD_LIMITS, type Action, type Drafts } from '@livepeople/people';
import { DateInput, isComposingKey } from '@liveworkspace/ui';
import { useState } from 'react';
import { track } from '@/lib/telemetry';
import { useWhose } from './ActionRows';
import { GlyphButton, Label, LINE_FIELD, Press, TickBox } from './bits';
import { usePersonPage } from './context';
import * as Icon from './icons';

/** Drafted actions as ones of this record. `me` is whoever asked for them. */
export const actionsFrom = (drafted: Drafts['notes']['actions'], me: string): Action[] =>
  drafted.map(({ text, due, mine }) => ({
    id: crypto.randomUUID(),
    text,
    due,
    doneOn: null,
    assignee: mine ? me : null,
  }));

/** What is sent: the lines that say something. */
export const writtenActions = (actions: readonly Action[]): Action[] =>
  actions.filter((a) => a.text.trim());

/** Who an action is for: them, you, or someone else who can open the person. */
export function WhoField({
  id,
  action,
  onChange,
  className = '',
}: {
  id?: string;
  action: Action;
  onChange: (action: Action) => void;
  className?: string;
}) {
  const { person, as, members } = usePersonPage();
  const whose = useWhose();
  const name = action.text.trim() || 'this action';
  const people = [
    { id: '', name: person.name },
    // Nobody signed out is a "you" the action could be given to.
    ...(as.who.id ? [{ id: as.who.id, name: `${as.who.name || 'You'} (you)` }] : []),
    ...members.filter((m) => m.userId !== as.who.id).map((m) => ({ id: m.userId, name: m.name })),
  ];
  if (action.assignee && !people.some((p) => p.id === action.assignee))
    people.push({ id: action.assignee, name: whose(action.assignee).name });
  return (
    <select
      id={id}
      aria-label={`Who ${name} is for`}
      value={action.assignee ?? ''}
      onChange={(e) => {
        track('Action', 'Changed', 'Assigned');
        onChange({ ...action, assignee: e.target.value || null });
      }}
      className={`${LINE_FIELD} cursor-pointer ${className}`}
    >
      {people.map((p) => (
        <option key={p.id} value={p.id ?? ''}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

function ActionLine({
  action,
  onChange,
  onRemove,
  autoFocus,
  onEnter,
}: {
  action: Action;
  onChange: (action: Action) => void;
  onRemove?: () => void;
  autoFocus: boolean;
  onEnter: () => void;
}) {
  const { today } = usePersonPage();
  const name = action.text.trim() || 'this action';
  return (
    <li className="flex items-start gap-3">
      <span className="pt-2.5">
        <TickBox
          done={action.doneOn !== null}
          label={`${action.doneOn ? 'Reopen' : 'Finish'} ${name}`}
          onClick={() => {
            track('Action', 'Changed', action.doneOn ? 'Reopened' : 'Finished');
            onChange({ ...action, doneOn: action.doneOn ? null : today });
          }}
        />
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-2">
        <input
          aria-label="Action"
          placeholder="What will be done"
          value={action.text}
          maxLength={RECORD_LIMITS.actionText}
          // It was asked for by pressing Add Action.
          autoFocus={autoFocus}
          onChange={(e) => onChange({ ...action, text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !isComposingKey(e.nativeEvent)) {
              e.preventDefault();
              onEnter();
            }
          }}
          className={`${LINE_FIELD} min-w-56 flex-[2]`}
        />
        <div className="flex min-w-72 flex-1 gap-2">
          <DateInput
            unstyled
            clearable={false}
            aria-label={`Due day of ${name}`}
            value={action.due ?? undefined}
            onCommit={(due) => onChange({ ...action, due: due ?? null })}
            className={`${LINE_FIELD} min-w-0 flex-1 basis-36`}
          />
          <WhoField action={action} onChange={onChange} className="min-w-0 flex-1" />
        </div>
      </div>
      {onRemove ? (
        <GlyphButton label={`Remove ${name}`} onClick={onRemove}>
          <Icon.Close size={16} />
        </GlyphButton>
      ) : null}
    </li>
  );
}

export function ActionsField({
  actions,
  onChange,
}: {
  actions: readonly Action[];
  onChange: (next: (now: readonly Action[]) => Action[]) => void;
}) {
  const [added, setAdded] = useState<string | null>(null);
  const add = () => {
    const id = crypto.randomUUID();
    setAdded(id);
    onChange((now) => [...now, { id, text: '', due: null, doneOn: null, assignee: null }]);
  };
  return (
    <div className="flex flex-col gap-2.5">
      <Label>Actions</Label>
      {actions.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {actions.map((action) => (
            <ActionLine
              key={action.id}
              action={action}
              autoFocus={action.id === added}
              onEnter={add}
              onChange={(next) => onChange((now) => now.map((a) => (a.id === next.id ? next : a)))}
              onRemove={() => onChange((now) => now.filter((a) => a.id !== action.id))}
            />
          ))}
        </ul>
      ) : null}
      <Press look="text" className="self-start" onClick={add}>
        <Icon.Plus />
        Add Action
      </Press>
    </div>
  );
}
