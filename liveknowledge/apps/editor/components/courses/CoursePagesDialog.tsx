'use client';

// A course's pages, chosen in one place (courses.md "Making a course"): Build's Add Page opens New Course's own page
// step with the course's pages already ticked, in their order. Tick more to add them, untick to take them out, and
// reorder in Reading Order; Save Pages applies it all. At least one page stays. A page leaving with questions says so
// first, under the lists, before anything is saved.
import { useId, useState } from 'react';
import { Button, DialogFooter } from '@liveknowledge/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { pagePickerHeroArt } from '@/components/ask/PagePickerHeroArt';
import { CoursePagesStep } from './CoursePagesStep';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';

export function CoursePagesDialog({
  initial,
  questionsOn,
  titleOf,
  busy,
  onSave,
  onClose,
}: {
  /** The course's pages (tab ids), in order. */
  initial: string[];
  /** How many questions a page in the course has, by tab id. */
  questionsOn: (tab: string) => number;
  titleOf: (tab: string) => string;
  busy: boolean;
  onSave: (tabs: string[]) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const [picked, setPicked] = useState<string[]>(initial);
  const leaving = initial.filter((t) => !picked.includes(t));
  const losing = leaving.filter((t) => questionsOn(t) > 0);
  const changed = picked.length !== initial.length || picked.some((t, i) => t !== initial[i]);

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg" phoneSheet>
      <HeroDialogHeader
        art={pagePickerHeroArt}
        titleId={titleId}
        title="Course Pages"
        subtitle="Tick pages to add them, untick to take them out, and set the reading order."
        help={<HelpArticleLink article="buildingACourse" variant="header" />}
        onClose={onClose}
      />
      <CoursePagesStep picked={picked} onChange={setPicked} />
      {losing.length ? (
        <p
          role="status"
          className="mx-6 -mt-1 mb-1 rounded-lg bg-amber-50 px-3 py-2 text-[12.5px] leading-snug text-amber-900 dark:bg-amber-400/10 dark:text-amber-100"
        >
          {losing.map(titleOf).join(', ')} {losing.length === 1 ? 'leaves' : 'leave'} with{' '}
          {losing.reduce((n, t) => n + questionsOn(t), 0) === 1
            ? 'its question'
            : `${losing.reduce((n, t) => n + questionsOn(t), 0)} questions`}{' '}
          and everyone’s answers to them.
        </p>
      ) : null}
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          disabled={picked.length === 0 || !changed}
          busy={busy}
          onClick={() => onSave(picked)}
        >
          Save Pages
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
