// The one closing line naming what a view left out and how to see it, in the reading door's syntax
// (docs/specs/024-agents/blueprints/site-views.md "Elision line", VW39, VW54).
import type { Elision, ViewDoor } from '@livesites/api-schema';
import { ELLIPSIS } from '@liveworkspace/document-views/text';

export type ElisionArguments = Record<string, string | number | boolean>;

// `view --budget 1200` for the CLI, `read_site {"budget":1200}` for the MCP.
export function elisionCommand(args: ElisionArguments, door: ViewDoor): string {
  if (door === 'mcp') return `read_site ${JSON.stringify(args)}`;
  const flags = Object.entries(args).map(([key, value]) =>
    value === true ? ` --${key}` : ` --${key} ${value}`,
  );
  return `view${flags.join('')}`;
}

export function buildElision(
  omitted: { noun: string; count: number }[],
  args: ElisionArguments,
  door: ViewDoor,
): NonNullable<Elision> {
  return { omitted, arguments: args, command: elisionCommand(args, door) };
}

// `… 2 threads hidden: view --all`
export function elisionLine({ omitted, command }: NonNullable<Elision>): string {
  return `${ELLIPSIS} ${omitted.map((o) => `${o.count} ${o.noun} hidden`).join('; ')}: ${command}`;
}
