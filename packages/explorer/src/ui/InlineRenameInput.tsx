'use client';

import { stemOf } from '@liveworkspace/files';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TITLE_MAX } from '@liveworkspace/index-client';
import { isComposingKey } from '@liveworkspace/ui';
import { onceGone } from '@liveworkspace/ui/once-gone';
import { FOCUSABLE, focusLost } from './useFocusAfterRemoval';
import { useLatest } from './useLatest';

// Where the keyboard goes when the field it ended leaves: the nearest thing still there that takes focus (its row's
// link, a sidebar row), never the page's body. Only when nothing else has taken it.
export function focusNearby(field: HTMLElement): void {
  const around: HTMLElement[] = [];
  for (let el = field.parentElement; el && el !== document.body; el = el.parentElement)
    around.push(el);
  onceGone(field, () => {
    if (!focusLost()) return;
    for (const el of around) {
      if (!el.isConnected) continue;
      const to = el.hasAttribute('tabindex') ? el : el.querySelector<HTMLElement>(FOCUSABLE);
      if (to) return to.focus();
    }
  });
}

// liveplanner's InlineRenameInput: type a new name, Enter or a press outside commits, Escape cancels. It
// ends on a mousedown outside rather than on blur, because the rename usually starts from a menu that is
// unmounting and would otherwise blur the new field at once.
export function InlineRenameInput({
  initial,
  onCommit,
  onCancel,
  ariaLabel,
  className,
  file = false,
}: {
  initial: string;
  onCommit: (name: string) => void;
  onCancel: () => void;
  ariaLabel: string;
  className?: string;
  /** A file's name: its extension is left out of what is selected, since it keeps it. */
  file?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(initial);
  const draftRef = useLatest(draft);
  const commitRef = useLatest(onCommit);

  useLayoutEffect(() => {
    ref.current?.focus();
    if (file) ref.current?.setSelectionRange(0, stemOf(initial).length);
    else ref.current?.select();
    // oxlint-disable-next-line react/exhaustive-deps -- once, as it opens
  }, []);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      const node = ref.current;
      if (node && e.target instanceof Node && !node.contains(e.target)) {
        commitRef.current(draftRef.current);
      }
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [commitRef, draftRef]);

  return (
    <input
      ref={ref}
      value={draft}
      maxLength={TITLE_MAX}
      aria-label={ariaLabel}
      onChange={(e) => setDraft(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        // Enter and Escape confirm or drop an input method's word first (design-principles.md).
        if (isComposingKey(e)) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          focusNearby(e.currentTarget);
          onCommit(draft);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          focusNearby(e.currentTarget);
          onCancel();
        }
      }}
      className={`outline-none focus:border-brand-500 ${className ?? ''}`}
    />
  );
}
