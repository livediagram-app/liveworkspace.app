// A tab's style as an agent sets it (docs/specs/015-api/mcp-server.md §4.9g): the `tab_style` changes style_site and
// `tab style` send, read strictly, then applied as the editor's theme pick applies them.
import {
  ELEMENTS_RETIRED_ERROR,
  NO_WIREFRAME_PAGES_WORDS,
  TAB_STYLE_CHANGES_MAX,
  type TabStyleChange,
  type TabStyleRefusal,
  type TabStyleRequest,
} from '@livesites/api-schema';
import {
  FINISHES,
  FONTS,
  isFinish,
  isRecord,
  isTabThemeId,
  tabWithTheme,
  THEMES,
  type Tab,
} from '@livesites/design';

// The changes the route took while a site had wireframe pages: refused in words that say what to call instead.
const WIREFRAME_OPS: ReadonlySet<unknown> = new Set([
  'add',
  'set',
  'layout',
  'move',
  'duplicate',
  'delete',
  'apply_background_to_all',
]);

const FIELDS: ReadonlySet<string> = new Set(['op', 'theme', 'finish', 'font']);

const badValue = (message: string, change: number): { refusal: TabStyleRefusal } => ({
  refusal: { code: 'invalid_value', message, change },
});

// Each id is checked against what the editor offers, an unknown one refused with the ids there are, so a typo never
// lands as the default.
function changeOf(v: unknown, i: number): TabStyleChange | { refusal: TabStyleRefusal } {
  if (!isRecord(v)) return badValue('A change is an object with its "op".', i);
  if (WIREFRAME_OPS.has(v.op))
    return {
      refusal: { code: ELEMENTS_RETIRED_ERROR, message: NO_WIREFRAME_PAGES_WORDS, change: i },
    };
  if (v.op !== 'tab_style') return badValue('"op" is tab_style.', i);
  const stray = Object.keys(v).find((key) => !FIELDS.has(key));
  if (stray !== undefined)
    return badValue(`"tab_style" takes no "${stray}": it takes theme, finish and font.`, i);
  const { theme, finish, font } = v;
  if (theme === undefined && finish === undefined && font === undefined)
    return badValue('"tab_style" sets at least one of theme, finish or font.', i);
  if (theme !== undefined && (typeof theme !== 'string' || !isTabThemeId(theme)))
    return badValue(`"theme" is one of ${THEMES.map((t) => t.id).join(', ')}.`, i);
  if (finish !== undefined && !isFinish(finish))
    return badValue(`"finish" is one of ${FINISHES.join(', ')}.`, i);
  const known = FONTS.find((f) => f.id === font);
  if (font !== undefined && !known)
    return badValue(`"font" is one of ${FONTS.map((f) => f.id).join(', ')}.`, i);
  return {
    op: 'tab_style',
    ...(theme === undefined ? {} : { theme }),
    ...(finish === undefined ? {} : { finish }),
    ...(known ? { font: known.id } : {}),
  };
}

/** The request, or why it was refused. */
export function parseTabStyleRequest(raw: unknown): TabStyleRequest | { refusal: TabStyleRefusal } {
  const pages = isRecord(raw) ? raw.pages : undefined;
  if (!Array.isArray(pages) || pages.length === 0 || pages.length > TAB_STYLE_CHANGES_MAX)
    return {
      refusal: {
        code: 'invalid_body',
        message: `The body is { "pages": [...] }, a list of 1 to ${TAB_STYLE_CHANGES_MAX} tab_style changes.`,
      },
    };
  const changes: TabStyleChange[] = [];
  for (const [i, v] of pages.entries()) {
    const change = changeOf(v, i);
    if ('refusal' in change) return change;
    changes.push(change);
  }
  return { pages: changes };
}

/** The changes in order, with a line each saying what it did; a locked tab is refused. */
export function applyTabStyle(
  tab: Tab,
  changes: readonly TabStyleChange[],
): { tab: Tab; lines: string[] } | { refusal: TabStyleRefusal } {
  if (tab.locked)
    return {
      refusal: {
        code: 'tab_locked',
        message: 'That tab is locked: unlock it in the editor first.',
      },
    };
  let current = tab;
  const lines = changes.map((change) => {
    const said: string[] = [];
    // The light half, as every agent's change paints (the editor shows each viewer their own), under the tab's own
    // Element Colours choice, as a pick in the editor is.
    if (change.theme !== undefined) {
      current = tabWithTheme(current, change.theme, 'light', {
        keepElementColours: current.keepElementColours === true,
      });
      said.push(`theme ${change.theme}`);
    }
    // The tab's own value; an element with its own finish or font keeps it.
    if (change.finish !== undefined) {
      current = { ...current, finish: change.finish };
      said.push(`finish ${change.finish}`);
    }
    if (change.font !== undefined) {
      current = { ...current, font: change.font };
      said.push(`font ${change.font}`);
    }
    return `Restyled the tab: ${said.join(', ')}.`;
  });
  return { tab: current, lines };
}
