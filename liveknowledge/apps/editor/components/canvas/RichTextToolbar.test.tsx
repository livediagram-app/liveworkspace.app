// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape } from '@liveworkspace/element-model/testing/elements';
import { setSendSource } from '@liveworkspace/workbench/components/send-to-plan/send-store';
import { setSendHere } from '@liveworkspace/workbench/components/send-to-plan/send-to-plan-entry';
import { RichTextToolbar } from './RichTextToolbar';

// docs/specs/013-workspace/send-to-plan.md "Picked words": the text toolbar ends with its send entry, or, where
// nothing can be sent (a guest), with the control before it, never with a rule that divides nothing.
afterEach(() => {
  cleanup();
  setSendHere(null);
  setSendSource(null, null, null);
});

const bar = () => {
  const { container } = render(
    <RichTextToolbar
      active={{} as never}
      alignX="center"
      alignY="middle"
      onToggle={vi.fn()}
      onApplyList={vi.fn()}
      onApplyHeading={vi.fn()}
      listStyle="none"
      onColor={vi.fn()}
      onSetAlign={vi.fn()}
      element={createShape('square', 0, 0)}
    />,
  );
  return container.firstElementChild!;
};

describe('the end of the text toolbar', () => {
  it('is no rule when nothing can be sent', () => {
    expect(bar().lastElementChild!.hasAttribute('aria-hidden')).toBe(false);
  });

  it('is the send entry when it can', () => {
    setSendSource('D', null, { planSends: vi.fn().mockResolvedValue({ sends: [] }) });
    setSendHere({ app: 'liveknowledge', tabId: 't1' });
    bar();
    expect(screen.getByRole('button', { name: 'Send the words to a plan' })).toBeTruthy();
  });
});
