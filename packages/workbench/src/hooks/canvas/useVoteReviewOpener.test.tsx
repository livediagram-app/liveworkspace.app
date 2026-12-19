// @vitest-environment jsdom

// docs/specs/012-collaboration/session-tools.md: a results walkthrough started elsewhere opens Tools at Vote for
// whoever drives it, once, and never for a follower.

import { act, cleanup, render } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useVoteReviewOpener } from './useVoteReviewOpener';
import { takeToolsView, useToolsViewRequest } from '../../components/chrome/tools-door';
import { ToolViewSlot, __resetToolViews } from '../../components/chrome/tool-view-portal';
import type { ToolsViewRequest } from '../../components/chrome/tools-door';

// What Tools was asked to open, held in an object so the harness sets it without reassigning a module variable.
const seen: { asked: ToolsViewRequest | null } = { asked: null };

afterEach(() => {
  cleanup();
  if (seen.asked) takeToolsView(seen.asked);
  seen.asked = null;
  __resetToolViews();
});

const CTX = { back: () => {}, close: () => {}, nest: () => {}, sheet: false };

function Harness({ driving, open = false }: { driving: boolean; open?: boolean }) {
  const ref = useVoteReviewOpener(driving);
  const asked = useToolsViewRequest();
  useEffect(() => {
    seen.asked = asked;
  }, [asked]);
  return (
    <>
      <button ref={ref}>Vote</button>
      {open ? <ToolViewSlot id="session-vote" ctx={CTX} /> : null}
    </>
  );
}

describe('useVoteReviewOpener', () => {
  it('asks Tools open at Vote, hung from the Vote button, when a walkthrough starts for its driver', () => {
    const { rerender, getByRole } = render(<Harness driving={false} />);
    expect(seen.asked).toBeNull();
    rerender(<Harness driving />);
    expect(seen.asked?.id).toBe('session-vote');
    expect(seen.asked?.from).toBe(getByRole('button', { name: 'Vote' }));
    const first = seen.asked;
    rerender(<Harness driving />);
    expect(seen.asked).toBe(first);
  });

  it('leaves Tools already open at Vote alone', () => {
    const { rerender } = render(<Harness driving={false} open />);
    act(() => {});
    rerender(<Harness driving open />);
    expect(seen.asked).toBeNull();
  });

  it('does nothing for a walkthrough already running on mount (a follower, or a reload)', () => {
    render(<Harness driving />);
    expect(seen.asked).toBeNull();
  });
});
