import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type {
  MentionCandidate,
  MentionScope,
} from '@liveworkspace/workbench/hooks/ui/useMentionAutocomplete';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Mentioning someone in an editor's own comment box (each product's docs/specs/012-collaboration/comment-mentions.md
// "Writing a mention"; liveworkspace/docs/specs/011-workbench/mention-picking.md), over the one hook every box binds.

const priya: MentionCandidate = {
  userId: 'u-priya',
  memberId: 'm-priya',
  name: 'Priya Kaur',
  handle: 'priya-kaur',
  pending: false,
};
const sam: MentionCandidate = {
  userId: null,
  memberId: 'm-sam',
  name: 'Sam Lee',
  handle: 'sam-lee',
  pending: true,
};
const PRIYA = { userId: 'u-priya', memberId: 'm-priya', name: 'Priya Kaur', handle: 'priya-kaur' };
const SAM = { userId: null, memberId: 'm-sam', name: 'Sam Lee', handle: 'sam-lee' };

type Field = HTMLInputElement | HTMLTextAreaElement;
type Submit = (text: string, mentions: unknown[]) => void;

export function describeMentionBox(bindings: {
  /** The box under test, in the product's words. */
  name: string;
  /** The box with these people to mention, calling `onSubmit` as it sends. */
  box: (scope: MentionScope, onSubmit: Submit) => ReactElement;
  /** The field's accessible name. */
  label: string;
  /** What is held with Enter to send. A one-line box sends with Enter alone. */
  sendWith: { metaKey?: true; ctrlKey?: true };
  /** The product's hint where nobody can be mentioned. */
  hint: string;
}): void {
  const { name, box, label, sendWith, hint } = bindings;

  describe(`mentions in ${name}`, () => {
    afterEach(cleanup);

    const setup = (available = true) => {
      const onSubmit = vi.fn<Submit>();
      render(box({ candidates: [priya, sam], available }, onSubmit));
      const field = screen.getByLabelText<Field>(label);
      const change = (value: string, caret: number) =>
        fireEvent.change(field, {
          target: { value, selectionStart: caret, selectionEnd: caret },
        });
      return {
        field,
        onSubmit,
        send: () => fireEvent.keyDown(field, { key: 'Enter', ...sendWith }),
        /** The words in the box, the caret at the end of them, or where `|` is. */
        type: (words: string) => {
          const caret = words.indexOf('|');
          change(
            caret < 0 ? words : words.slice(0, caret) + words.slice(caret + 1),
            caret < 0 ? words.length : caret,
          );
        },
        /** A key pressed now, with no frame between: the browser puts it at the caret. */
        press: (key: string) => {
          const at = field.selectionStart!;
          change(
            field.value.slice(0, at) + key + field.value.slice(field.selectionEnd!),
            at + key.length,
          );
        },
      };
    };
    const enter = (field: Field) => fireEvent.keyDown(field, { key: 'Enter' });
    const option = (person: RegExp) => screen.getByRole('option', { name: person });

    it('suggests teammates, picks with Enter, and sends the mention', () => {
      const { field, type, send, onSubmit } = setup();
      type('can you check @pri');
      expect(option(/Priya Kaur/)).toBeTruthy();
      enter(field);
      expect(field.value).toBe('can you check @priya-kaur ');
      expect(onSubmit).not.toHaveBeenCalled();
      send();
      expect(onSubmit).toHaveBeenCalledWith('can you check @priya-kaur', [PRIYA]);
    });

    it.each([
      ['Enter', (field: Field) => void enter(field)],
      ['a click', () => void fireEvent.click(option(/Priya Kaur/))],
    ])('leaves one space after a pick by %s, and types on right after it', (_how, pick) => {
      for (const [before, after, typed] of [
        ['ask @pri|', 'ask @priya-kaur ', 'ask @priya-kaur now'],
        ['ask @pri| to look', 'ask @priya-kaur to look', 'ask @priya-kaur nowto look'],
        ['ask @pri|, please', 'ask @priya-kaur, please', 'ask @priya-kaurnow, please'],
      ] as const) {
        const { field, type, press } = setup();
        type(before);
        pick(field);
        expect(field.value).toBe(after);
        expect(document.activeElement).toBe(field);
        for (const key of 'now') press(key);
        expect(field.value).toBe(typed);
        cleanup();
      }
    });

    // docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's".
    it('leaves Enter and Escape to an input method that is composing a word, list open or not', () => {
      const { field, type, onSubmit } = setup();
      type('@pri');
      fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
      fireEvent.keyDown(field, { key: 'Escape', keyCode: 229 });
      expect(field.value).toBe('@pri');
      expect(option(/Priya Kaur/)).toBeTruthy();
      type('ぷりや');
      fireEvent.keyDown(field, { key: 'Enter', ...sendWith, isComposing: true });
      fireEvent.keyDown(field, { key: 'Enter', ...sendWith, keyCode: 229 });
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('keeps the arrow-key highlight through the key release that follows it', () => {
      // The real browser order: keydown moves the highlight, keyup re-reads the
      // caret. The keyup used to reset the highlight to the first row.
      const { field, type, send, onSubmit } = setup();
      type('@');
      fireEvent.keyDown(field, { key: 'ArrowDown' });
      fireEvent.keyUp(field, { key: 'ArrowDown' });
      expect(option(/Sam Lee/).getAttribute('aria-selected')).toBe('true');
      enter(field);
      fireEvent.keyUp(field, { key: 'Enter' });
      expect(field.value).toBe('@sam-lee ');
      send();
      expect(onSubmit).toHaveBeenCalledWith('@sam-lee', [SAM]);
    });

    it('starts from the top again when the query changes', () => {
      const { field, type } = setup();
      type('@');
      fireEvent.keyDown(field, { key: 'ArrowDown' });
      type('@s');
      type('@');
      expect(option(/Priya Kaur/).getAttribute('aria-selected')).toBe('true');
    });

    it('drops a picked mention whose handle was deleted before sending', () => {
      const { field, type, send, onSubmit } = setup();
      type('@sa');
      enter(field);
      type('never mind');
      send();
      expect(onSubmit).toHaveBeenCalledWith('never mind', []);
    });

    it('closes on Escape and leaves the text as typed', () => {
      const { field, type } = setup();
      type('@pri');
      fireEvent.keyDown(field, { key: 'Escape' });
      expect(screen.queryByRole('listbox')).toBeNull();
      expect(field.value).toBe('@pri');
    });

    it('explains why nobody can be mentioned outside a team', () => {
      const { type } = setup(false);
      type('@');
      expect(screen.getByText(hint)).toBeTruthy();
    });
  });
}
