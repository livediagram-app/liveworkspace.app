import { lucideGlyph } from '@liveknowledge/ui';
import { lucideCalendar } from '@liveworkspace/icons/lucide';
import type { ReactNode } from 'react';
import type { CourseSummary } from '@liveknowledge/api-schema';

export const DueIcon = lucideGlyph(lucideCalendar, 13);

export type CoursePanel = 'learners' | 'results';

export type CourseListActions = {
  onStudy: (id: string) => void;
  onEdit: (id: string, panel?: CoursePanel) => void;
  onCreate: () => void;
  onRetry: () => void;
  /** Open to Learners or back to Draft, from a card. */
  onSetState: (course: CourseSummary, state: 'open' | 'draft') => void;
  /** Asks first (the caller's confirm), then deletes. */
  onDelete: (course: CourseSummary) => void;
  onCopyLink: (course: CourseSummary) => void;
  /** A Draft copy, opened in Build. */
  onDuplicate: (course: CourseSummary) => void;
  /** Study as a learner sees it, nothing kept. */
  onPreview: (id: string) => void;
};

// A Draft is nobody's to take yet, so it is never assigned to me.
export const isMine = (c: CourseSummary) =>
  c.state === 'open' && (c.mine.assigned || !!c.mine.started);
export const isOverdue = (c: CourseSummary, now: number) =>
  c.state === 'open' && !!c.dueAt && c.dueAt < now && !c.mine.passed && isMine(c);

export type Filter = 'all' | 'mine' | 'open' | 'draft' | 'overdue' | 'todo' | 'passed';

export function Legend({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`size-1.5 rounded-full ${className}`} />
      {children}
    </span>
  );
}
