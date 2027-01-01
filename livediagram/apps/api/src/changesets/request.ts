import {
  CHANGESET_MAX_OPERATIONS,
  CHANGESET_SUMMARY_MAX,
  type EditRejection,
} from '@livediagram/api-schema';
import {
  isFinish,
  isRecord,
  ELEMENT_FINGERPRINT_LENGTH,
  type Finish,
  tabStyleIssue,
  type GraphInput,
  type TabStyle,
} from '@livediagram/document';
import {
  formatRejections,
  parseEditOperations,
  validateEditOperations,
  type EditOperation,
  type ReplaceBody,
} from '@livediagram/edit-operations';
import {
  badBody,
  createChangesetRequest,
  type OperationsBody,
  type ParsedRequest,
  type Refusal,
  type ReplaceRequest,
} from '@liveworkspace/api-core/changesets/request';

// A changeset request as the route receives it (docs/specs/024-agents/blueprints/agent-changesets.md "Interfaces and
// contracts").

export { rejectionStatus } from '@liveworkspace/api-core/changesets/request';

type ReplaceMore = {
  font?: string;
  // The tab's sources record as sent; the engine checks it (diagram-sources.md "Writing the record").
  sources?: unknown;
};

const STYLE_FIELDS = ['theme', 'finish', 'font'] as const;

// An existing tab restyled (agent-changesets.md "A style restyles an existing tab").
type StyleBody = { kind: 'style'; style: TabStyle };

// A style: at least one of theme, finish and font, each a known id. An unknown id names the ones that field takes, so
// the caller can pick again without a second read.
function parseStyle(raw: unknown): StyleBody | { refusal: Refusal } {
  if (!isRecord(raw)) return badBody('"style" must be an object');
  const given = STYLE_FIELDS.filter((key) => raw[key] !== undefined);
  if (given.length === 0) return badBody('"style" takes at least one of theme, finish or font');
  const wrongType = given.find((key) => typeof raw[key] !== 'string');
  if (wrongType) return badBody(`"style.${wrongType}" must be a string`);
  const issue = tabStyleIssue(raw);
  if (issue) {
    return {
      refusal: {
        status: 422,
        body: {
          error: 'invalid_value',
          message: `"style.${issue.field}" ${JSON.stringify(raw[issue.field])} is not one of: ${issue.valid.join(', ')}`,
          field: issue.field,
          valid: issue.valid,
        },
      },
    };
  }
  const style: TabStyle = {};
  if (typeof raw.theme === 'string') style.theme = raw.theme;
  if (isFinish(raw.finish)) style.finish = raw.finish;
  if (typeof raw.font === 'string') style.font = raw.font;
  return { kind: 'style', style };
}

export type ChangesetBody =
  OperationsBody<EditOperation> | (ReplaceRequest<ReplaceBody, Finish> & ReplaceMore) | StyleBody;

export type ParsedChangeset = ParsedRequest<ChangesetBody>;

export const { engineRefusal, parseChangesetRequest } = createChangesetRequest<
  EditOperation,
  EditRejection,
  ReplaceBody,
  Finish,
  ReplaceMore,
  StyleBody
>({
  maxOperations: CHANGESET_MAX_OPERATIONS,
  summaryMax: CHANGESET_SUMMARY_MAX,
  fingerprintLength: ELEMENT_FINGERPRINT_LENGTH,
  parseEditOperations,
  validateEditOperations,
  formatRejections,
  replace: {
    sources: [
      ['graph', (raw) => (isRecord(raw.graph) ? { graph: raw.graph as GraphInput } : null)],
      ['mermaid', (raw) => (typeof raw.mermaid === 'string' ? { mermaid: raw.mermaid } : null)],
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
    refuseBeforeName: (raw) => {
      const issue = raw.font !== undefined ? tabStyleIssue({ font: raw.font }) : null;
      return issue ? `"replace.font" is one of ${issue.valid.join(', ')}` : null;
    },
    refuseAfterName: () => null,
    more: (raw) => ({
      ...(typeof raw.font === 'string' ? { font: raw.font } : {}),
      ...(raw.sources !== undefined ? { sources: raw.sources } : {}),
    }),
  },
  parseStyle: parseStyle,
});
