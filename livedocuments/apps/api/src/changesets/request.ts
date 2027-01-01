import {
  CHANGESET_MAX_OPERATIONS,
  CHANGESET_SUMMARY_MAX,
  type EditRejection,
} from '@livedocuments/api-schema';
import { isFinish, ELEMENT_FINGERPRINT_LENGTH, type Finish } from '@livedocuments/document';
import {
  formatRejections,
  parseEditOperations,
  validateEditOperations,
  type EditOperation,
  type ReplaceBody,
} from '@livedocuments/edit-operations';
import {
  createChangesetRequest,
  type OperationsBody,
  type ParsedRequest,
  type ReplaceRequest,
} from '@liveworkspace/api-core/changesets/request';

// A changeset request as the route receives it (docs/specs/024-agents/blueprints/agent-changesets.md "Interfaces and
// contracts").

export { rejectionStatus } from '@liveworkspace/api-core/changesets/request';

export type ChangesetBody = OperationsBody<EditOperation> | ReplaceRequest<ReplaceBody, Finish>;

export type ParsedChangeset = ParsedRequest<ChangesetBody>;

export const { engineRefusal, parseChangesetRequest } = createChangesetRequest<
  EditOperation,
  EditRejection,
  ReplaceBody,
  Finish,
  object,
  never
>({
  maxOperations: CHANGESET_MAX_OPERATIONS,
  summaryMax: CHANGESET_SUMMARY_MAX,
  fingerprintLength: ELEMENT_FINGERPRINT_LENGTH,
  parseEditOperations,
  validateEditOperations,
  formatRejections,
  replace: {
    sources: [
      ['template', (raw) => (typeof raw.template === 'string' ? { template: raw.template } : null)],
      [
        'elements',
        (raw, layout) =>
          Array.isArray(raw.elements)
            ? { elements: raw.elements, ...(layout ? { layout } : {}) }
            : null,
      ],
    ],
    refuseFirst: () => null,
    noLayout: null,
    isFinish,
    refuseBeforeName: () => null,
    refuseAfterName: () => null,
    more: () => ({}),
  },
  parseStyle: null,
});
