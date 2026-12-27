'use client';

// What hangs under the AI button (docs/specs/007-editor/ai-text-actions.md "The menu", "The suggestion"): the menu
// until an action is chosen, then the card for its suggestion, sized for each. Escape (in the capture phase, before
// the editor's own) discards whatever is under way and closes it, the words as they were. The host frames it: a
// popover under the page toolbar, an inline drop under the label toolbar or a note card's bar. Going away with a
// suggestion under way (the frame closed, the words left) is a Discard. It is a control menu to the canvas (menus.md):
// a key pressed in it never reaches the page or the element behind.
import { useLayoutEffect, useRef } from 'react';
import { MENU_SURFACE_ATTR, useEscape } from '@liveworkspace/ui';
import { useEditorAiScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { AiTextCard } from './AiTextCard';
import { AiTextMenu } from './AiTextMenu';
import type { AiTextSurface } from './ai-text-surface';
import { useAiTextAction } from './useAiTextAction';

/** The width the panel takes: the menu's, a card's (wide enough for its four buttons on one line). */
export const AI_TEXT_MENU_WIDTH = 264;
export const AI_TEXT_CARD_WIDTH = 360;

export function AiTextPanel<P>({
  surface,
  blocked,
  onClose,
  escape = true,
  fluid = false,
}: {
  surface: AiTextSurface<P>;
  // Why the words cannot be changed: said in the menu, its rows off.
  blocked?: string | null;
  onClose: () => void;
  // Escape is the panel's own (false where its frame already takes it, and calls onClose).
  escape?: boolean;
  // As wide as its frame (inside a note card), not its own width.
  fluid?: boolean;
}) {
  const { signedIn } = useEditorAiScope();
  const ai = useAiTextAction(surface, onClose);
  useEscape(ai.discard, { capture: true, stopPropagation: true, enabled: escape });
  // Choosing a row, sending the prompt or Try Again takes away the control that had the focus: the card takes it while
  // it works or says why it failed (a ready one focuses Accept), so the next key is never the page's.
  const card = useRef<HTMLDivElement>(null);
  const { phase } = ai.state;
  useLayoutEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body;
    if (phase !== 'idle' && lost) card.current?.focus({ preventScroll: true });
  }, [phase]);
  if (ai.state.phase === 'idle')
    return (
      <div
        {...{ [MENU_SURFACE_ATTR]: 'control' }}
        style={{ width: fluid ? '100%' : AI_TEXT_MENU_WIDTH }}
      >
        <AiTextMenu signedIn={signedIn} blocked={blocked} onChoose={ai.ask} />
      </div>
    );
  return (
    <div
      ref={card}
      tabIndex={-1}
      {...{ [MENU_SURFACE_ATTR]: 'control' }}
      className="outline-none"
      style={{
        width: fluid ? '100%' : AI_TEXT_CARD_WIDTH,
        maxWidth: 'calc(100vw - 16px)',
      }}
    >
      <AiTextCard
        state={ai.state}
        inPlace={surface.inPlace}
        onAccept={ai.accept}
        onDiscard={ai.discard}
        onTryAgain={ai.tryAgain}
        onToggleOriginal={ai.toggleOriginal}
      />
    </div>
  );
}
