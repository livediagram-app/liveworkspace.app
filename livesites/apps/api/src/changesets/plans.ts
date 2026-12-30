import { elementFingerprint, mergeIncomingElement, type Element } from '@livesites/design';
import { createChangesetPlans } from '@liveworkspace/api-kit/changeset-plans';

// The merge on save and the revert plan (docs/specs/024-agents/agent-changesets.md "Merge on save", "Revert"):
// @liveworkspace/api-kit's, bound once to this product's elements, their fingerprint and their whole-element merge.
export const changesetPlans = createChangesetPlans<Element>({
  elementFingerprint,
  mergeIncomingElement,
});

export const { mergeChangesetsIntoSave, planRevert } = changesetPlans;
