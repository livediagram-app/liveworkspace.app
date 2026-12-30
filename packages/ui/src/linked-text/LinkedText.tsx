'use client';

// Text someone wrote, with its web addresses as links (liveworkspace/docs/specs/022-interface-design/linked-text.md):
// every app's comments, the Inbox's and a form's words. The words are other people's, so they are only ever drawn as
// text, and only what linkedTextParts reads as a safe web address is a link. Inside a button or a link, draw the text
// itself: a link can't sit in either.
import { Fragment, type KeyboardEvent, type ReactNode, type SyntheticEvent } from 'react';
import { linkedTextParts } from '@liveworkspace/model-core/web-links';

// A link's look wherever it sits: underlined, so it never rests on colour alone, broken anywhere, so a long address
// never widens what holds it, and an outline in its own colour while the keyboard is on it.
const LINK =
  'pointer-events-auto cursor-pointer rounded-sm underline underline-offset-2 [overflow-wrap:anywhere] hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current';

/** The colour of a link in the app's own chrome; on a coloured bubble a place passes `text-inherit`. */
const LINK_COLOUR = 'text-brand-700 dark:text-brand-300';

const stop = (e: SyntheticEvent) => e.stopPropagation();

// Following a link is only that: the press never reaches what holds it (a canvas element it would select or drag, a
// card or comment it would open or edit), and a right-click opens the browser's own menu, which can copy the address.
const ONLY_THE_LINK = {
  onClick: stop,
  onDoubleClick: stop,
  onPointerDown: stop,
  onContextMenu: stop,
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key === 'Enter') e.stopPropagation();
  },
};

export function LinkedText({
  text,
  linkClassName = LINK_COLOUR,
  rel = 'noopener noreferrer',
  plain,
}: {
  text: string;
  linkClassName?: string;
  rel?: string;
  /** How the words between links are drawn (a comment's mention chips); as they are when absent. */
  plain?: (text: string) => ReactNode;
}) {
  return (
    <>
      {linkedTextParts(text).map((part, i) =>
        part.href ? (
          <a
            key={i}
            href={part.href}
            target="_blank"
            rel={rel}
            className={`${LINK} ${linkClassName}`}
            {...ONLY_THE_LINK}
          >
            {part.text}
          </a>
        ) : (
          <Fragment key={i}>{plain ? plain(part.text) : part.text}</Fragment>
        ),
      )}
    </>
  );
}
