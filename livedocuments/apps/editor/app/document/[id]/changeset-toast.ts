import { CHANGESET_TOAST_COALESCE_MS } from '@livedocuments/api-schema';
import { track } from '@/lib/telemetry';

// This editor's half of an agent's change toast (docs/specs/024-agents/agent-changesets.md "In the editor"): how long
// one toast gathers a token's changes, and what its Show counts. Its words and its folding, `coalesceChangesetToast`
// and `changesetToastCopy`, are every editor's: @liveworkspace/workbench/lib/changeset-toast.
export const changesetToast = {
  windowMs: CHANGESET_TOAST_COALESCE_MS,
  onShow: () => track('Agent', 'Opened', 'Toast'),
};
