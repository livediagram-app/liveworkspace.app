import { useEffect, useRef } from 'react';
import { requestToolsView } from '../../components/chrome/tools-door';
import { useToolViewOpen } from '../../components/chrome/tool-view-portal';

// The results walkthrough lives in the Vote tool (docs/specs/012-collaboration/session-tools.md "The Session strip").
// Whoever drives it needs Previous / Next on screen, so when a walkthrough starts for them (from the tab menu, or a vote
// element's menu, rather than the Vote tool itself) Tools opens at Vote, hung from the Vote button (or from the Tools
// button, with Vote unpinned). Followers are left alone: nothing opens on its own for them.
// Returns the ref for the Vote button Tools hangs from.
export function useVoteReviewOpener(driving: boolean) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const open = useToolViewOpen('session-vote');
  const wasDriving = useRef(driving);
  useEffect(() => {
    const started = driving && !wasDriving.current;
    wasDriving.current = driving;
    if (!started || open) return;
    const button = buttonRef.current?.isConnected ? buttonRef.current : null;
    requestToolsView('session-vote', Date.now(), button);
  }, [driving, open]);
  return buttonRef;
}
