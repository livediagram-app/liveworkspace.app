// A tab restyled by an agent (docs/specs/024-agents/agent-changesets.md "Style"): the MCP's style_project and the
// CLI's `tab style` check what is asked and say what each tab became in the same words. Each tab is one style
// changeset, so the api recolours it as the editor's pick does, records it and shows it live.
import type { ChangesetStyleBody } from '@liveplanner/api-schema';
import { PLANNER_FONTS } from '@liveplanner/project';
import { unknownThemeText } from './theme-ids';

const FONT_IDS = PLANNER_FONTS.map((f) => f.id);

/** The style asked for, or why it is refused: at least one part, each an id the catalogues hold. */
export function styleOf(args: {
  theme?: string | undefined;
  finish?: ChangesetStyleBody['finish'] | undefined;
  font?: string | undefined;
}): ChangesetStyleBody | string {
  if (args.theme === undefined && args.finish === undefined && args.font === undefined)
    return 'Give a "theme", a "finish" or a "font".';
  const unknownTheme = args.theme === undefined ? null : unknownThemeText(args.theme);
  if (unknownTheme) return unknownTheme;
  if (args.font !== undefined && !FONT_IDS.includes(args.font))
    return `Unknown font "${args.font}". Fonts: ${FONT_IDS.join(', ')}.`;
  return {
    ...(args.theme !== undefined ? { theme: args.theme } : {}),
    ...(args.finish !== undefined ? { finish: args.finish } : {}),
    ...(args.font !== undefined ? { font: args.font } : {}),
  };
}

/** `Restyled tab "Board": theme forest, finish sketch.`, or that it already had that style. */
export function styleLineFor(name: string, style: ChangesetStyleBody, changed: boolean): string {
  if (!changed) return `Tab "${name}" already had that style.`;
  const parts = (['theme', 'finish', 'font'] as const)
    .filter((key) => style[key] !== undefined)
    .map((key) => `${key} ${style[key]}`);
  return `Restyled tab "${name}": ${parts.join(', ')}.`;
}
