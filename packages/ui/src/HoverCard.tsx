'use client';

import {
  cloneElement,
  isValidElement,
  useId,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import { HintSurface } from './hint/HintSurface';
import { useHint } from './hint/useHint';

export type HoverCardProps = {
  // The control's name. Shown alone where there is nothing more to say, or over the description with `titled`.
  title: ReactNode;
  // What the control does, why it is disabled, what a badge means: the one line shown, and the control's accessible
  // description.
  description?: string | undefined;
  // The one line shown in the description's place, where the description is too long or says too little without the
  // title. The description stays the control's accessible one.
  line?: string | undefined;
  // The bold title over the description, only where one line can't explain the control (spec "One line, one look"):
  // a person and what they are doing, an item and where it is, why an icon with no name on screen is off.
  titled?: boolean | undefined;
  // Render the wrapper as a full-width flex container, so a control in a
  // grid cell or flex parent can still stretch. Default `inline-flex` keeps
  // toolbar controls from reflowing.
  block?: boolean;
  // Merged onto the wrapper after its display class, for a trigger that has
  // to take part in its parent's layout (a flex child, a bar sized by %).
  className?: string;
  style?: CSSProperties;
  // Keeps the card from showing (while the control's own popover is open, which the card would sit over). The
  // wrapper stays, so the control is never re-parented: unwrapping it remounted the button and dropped its focus.
  disabled?: boolean;
  // A touch long press opens the card even though the control shows text (useHint `pressWithText`).
  pressWithText?: boolean;
  // One control under the words, for a card that explains why something is off and offers the way on ("Sync
  // Knowledgebase"). The card stays while the pointer is on it, so the control can be reached and pressed; a card
  // without one lets the pointer through to whatever it covers.
  action?: ReactNode;
  children: ReactNode;
};

// A hover card: one line on what a control does, with a tooltip's look and timing
// (docs/specs/004-interface-design/tooltips-hover-cards-popovers.md). Use it where a control needs explaining; use
// Tooltip where only its name is worth saying.
export function HoverCard({
  title,
  description,
  line,
  titled = false,
  block = false,
  className,
  style,
  disabled = false,
  pressWithText = false,
  action,
  children,
}: HoverCardProps) {
  const { open, attach, anchor, triggerProps, surfaceProps } = useHint('hover-card', {
    pressWithText,
  });
  // The card is drawn only while open, so assistive technology reads its description from a hidden copy the control
  // is described by (its title is the name the control already carries): one control element is described
  // directly; anything else, through the wrapper.
  const describedBy = useId();
  const spoken = description || (line === title ? undefined : line);
  const control =
    spoken && isValidElement(children) && typeof children.type !== 'symbol'
      ? cloneElement(children as ReactElement<{ 'aria-describedby'?: string }>, {
          'aria-describedby': [
            (children.props as { 'aria-describedby'?: string })['aria-describedby'],
            describedBy,
          ]
            .filter(Boolean)
            .join(' '),
        })
      : null;
  return (
    <>
      <span
        ref={attach}
        {...triggerProps}
        className={`${block ? 'flex w-full' : 'inline-flex'}${className ? ` ${className}` : ''}`}
        style={style}
        aria-describedby={spoken && !control ? describedBy : undefined}
      >
        {control ?? children}
        {spoken ? (
          <span id={describedBy} hidden>
            {spoken}
          </span>
        ) : null}
      </span>
      {open && !disabled ? (
        <HintSurface
          kind="hover-card"
          anchor={anchor}
          surfaceProps={surfaceProps}
          // Words alone let the pointer through, as a tooltip does: the card can sit over a neighbouring control
          // (the footer's Settings card over the zoom cluster) and must never take its click. A card with an action
          // stays hoverable, so its control can be reached.
          passThrough={!action}
        >
          {titled && description ? (
            <>
              <p className="font-semibold text-slate-900 dark:text-slate-100">{title}</p>
              <p className="mt-0.5 font-normal text-slate-600 dark:text-slate-300">{description}</p>
            </>
          ) : (
            (line ?? (description || title))
          )}
          {action ? <div className="mt-2 flex">{action}</div> : null}
        </HintSurface>
      ) : null}
    </>
  );
}
