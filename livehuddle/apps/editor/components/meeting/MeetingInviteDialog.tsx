'use client';

// Invite to a Meeting (docs/specs/012-collaboration/meetings.md "Side meetings"): the people on your tab who are not
// in a Meeting already, each with their bust, name and a check; Send Invites, greyed until one is ticked.
import { useId, useState } from 'react';
import { Button, DialogFooter } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { meetingHeroArt } from '@liveworkspace/ui/dialog-hero-art/meeting';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import type { MeetingPerson } from '@/lib/meeting/meeting-roster';
import { INVITE_TO_MEETING } from '@/lib/meeting/meeting-words';
import { MeetingBust } from './MeetingTile';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';

export const NOBODY_TO_INVITE =
  'Everyone here is already in a meeting, or nobody else is here yet.';

export function MeetingInviteDialog({
  people,
  onSend,
  onClose,
}: {
  // Who may be invited: on your tab, not you, not already in a Meeting.
  people: readonly MeetingPerson[];
  onSend: (ids: string[]) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };
  // Those picked and still there to ask: someone may join another meeting, or leave, while the picker is open.
  const chosen = people.filter((p) => picked.has(p.id)).map((p) => p.id);
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="sm" phoneSheet>
      <HeroDialogHeader
        art={meetingHeroArt}
        titleId={titleId}
        title={INVITE_TO_MEETING}
        subtitle="They join a meeting of just you and them. The Space keeps going around you."
        help={<HelpArticleLink article="meetings" variant="header" />}
        onClose={onClose}
      />
      <div className="max-h-80 overflow-y-auto px-4 py-3">
        {people.length === 0 ? (
          <p className="px-2 py-3 text-sm text-slate-600 dark:text-slate-400">{NOBODY_TO_INVITE}</p>
        ) : (
          <ul aria-label="People" className="flex flex-col gap-0.5">
            {people.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                  <input
                    type="checkbox"
                    checked={picked.has(p.id)}
                    onChange={() => toggle(p.id)}
                    className="size-4 accent-brand-700"
                  />
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  >
                    <MeetingBust config={p.config} color={p.color} className="mt-1 size-7" />
                  </span>
                  <span className="min-w-0 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {p.name}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={chosen.length === 0} onClick={() => onSend(chosen)}>
          Send Invites
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
