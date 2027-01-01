import {
  CHANGESET_MAX_OPERATIONS,
  CHANGESET_SUMMARY_MAX,
  type EditRejection,
} from '@liveplanner/api-schema';
import {
  isFinish,
  isRecord,
  ELEMENT_FINGERPRINT_LENGTH,
  type Finish,
  FINISHES,
  PLANNER_FONTS,
  THEMES,
  isTabThemeId,
  type TabStyle,
} from '@liveplanner/project';
import {
  formatRejections,
  parseEditOperations,
  validateEditOperations,
  type EditOperation,
  type ReplaceBody,
} from '@liveplanner/edit-operations';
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
  // A new tab of elements made a Board or Sheet tab (docs/specs/030-forms/forms.md "Agents").
  tabKind?: 'board' | 'sheet';
};

const tabKindIn = (raw: Record<string, unknown>) =>
  raw.kind === 'board' || raw.kind === 'sheet' ? raw.kind : undefined;

// An existing tab of any kind restyled (agent-changesets.md "Style"): its theme, finish and font.
type StyleBody = { kind: 'style'; style: TabStyle };

const THEME_IDS = THEMES.map((t) => t.id);
// The faces liveplanner offers (planner-fonts.ts): one it leaves out is not one a tab takes.
const FONT_IDS = PLANNER_FONTS.map((f) => f.id);
const STYLE_KEYS: ReadonlySet<string> = new Set(['theme', 'finish', 'font']);

// A style names only what it changes, each part one the catalogues hold: an unknown id is refused naming the valid
// ones, never stored (a theme nobody can resolve would hard-reset the tab on its next pick).
function parseStyle(raw: unknown): StyleBody | { refusal: Refusal } {
  const unknown = (key: string, value: string, valid: readonly string[]) => ({
    refusal: {
      status: 422,
      body: {
        error: 'invalid_value',
        message: `"style.${key}" "${value}" is not one; use one of: ${valid.join(', ')}`,
        valid,
      },
    },
  });
  if (!isRecord(raw)) return badBody('"style" must be an object');
  const extra = Object.keys(raw).find((k) => !STYLE_KEYS.has(k));
  if (extra) return badBody(`"style" takes theme, finish and font, not "${extra}"`);
  const style: TabStyle = {};
  for (const key of ['theme', 'finish', 'font'] as const) {
    const value = raw[key];
    if (value === undefined) continue;
    if (typeof value !== 'string' || !value.trim()) return badBody(`"style.${key}" must be an id`);
  }
  if (typeof raw.theme === 'string') {
    if (!isTabThemeId(raw.theme)) return unknown('theme', raw.theme, THEME_IDS);
    style.theme = raw.theme;
  }
  if (typeof raw.finish === 'string') {
    if (!isFinish(raw.finish)) return unknown('finish', raw.finish, FINISHES);
    style.finish = raw.finish;
  }
  if (typeof raw.font === 'string') {
    if (!FONT_IDS.includes(raw.font)) return unknown('font', raw.font, FONT_IDS);
    style.font = raw.font;
  }
  if (Object.keys(style).length === 0) return badBody('"style" needs a theme, a finish or a font');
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
    // Nothing is laid out: elements are kept where they are given, so a `layout` asked for is refused, not ignored.
    sources: [
      ['template', (raw) => (typeof raw.template === 'string' ? { template: raw.template } : null)],
      // Checked whole by the engine (dashboard-body.ts), which names each problem.
      ['dashboard', (raw) => (isRecord(raw.dashboard) ? { dashboard: raw.dashboard } : null)],
      // Read whole by the engine (readForm), as the editor reads a stored form.
      ['form', (raw) => (isRecord(raw.form) ? { form: raw.form } : null)],
      ['elements', (raw) => (Array.isArray(raw.elements) ? { elements: raw.elements } : null)],
    ],
    refuseFirst: () => null,
    noLayout: '"replace" takes no layout: elements are kept at the x and y given',
    isFinish,
    refuseBeforeName: () => null,
    refuseAfterName: (raw, source) =>
      raw.kind !== undefined && !(tabKindIn(raw) && source === 'elements')
        ? '"replace.kind" is "board" or "sheet", with elements'
        : null,
    more: (raw) => {
      const tabKind = tabKindIn(raw);
      return tabKind ? { tabKind } : {};
    },
  },
  parseStyle: parseStyle,
});
