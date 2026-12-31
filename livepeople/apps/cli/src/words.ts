// What a refusal calls a tool, as the command that does the same.
import { verbById, TOOLS, VERBS } from '@livepeople/agent-verbs';

const RENAMED: Readonly<Record<string, string>> = {
  archive_person: 'person archive',
  unarchive_person: 'person unarchive',
  list_rules: 'rule ls',
  change_rules: 'rule set',
};
const BY_TITLE = new Map(VERBS.map(({ summary, id }) => [summary, id]));

export const COMMAND_OF_TOOL: Readonly<Record<string, string>> = Object.fromEntries(
  TOOLS.map(({ tool }) => [
    tool.mcp.tool,
    RENAMED[tool.mcp.tool] ?? verbById(BY_TITLE.get(tool.summary) ?? '')!.id.replace('.', ' '),
  ]),
);
const NAMED = new RegExp(`\\b(${Object.keys(COMMAND_OF_TOOL).join('|')})\\b`, 'g');

export const inCliWords = (text: string): string =>
  text.replace(NAMED, (tool) => `livepeople ${COMMAND_OF_TOOL[tool]}`);
