// The agent skill file (docs/specs/015-api/cli.md "Help"): short frontmatter saying when to use the CLI, a body
// naming the starting commands and the guides.

import { GUIDE_TOPICS, GUIDE_TOPIC_NAMES } from './guides';

export const SKILL_NAME = 'livesites';

// Token budgets (blueprint "Constants and configuration", CLI49): the frontmatter every agent pays for at start, the
// body it pays for once it opens the skill.
export const SKILL_FRONTMATTER_MAX_TOKENS = 80;
export const SKILL_BODY_MAX_TOKENS = 1500;

export const SKILL_DESCRIPTION =
  'Read, build, edit and comment on livesites sites with the livesites CLI. Use when asked to make, change or check a website or its pages on livesites.app, or when a message carries a [livesites] line.';

export const SKILL_DIRECTORIES: readonly { path: string; agent: string }[] = [
  { path: '~/.claude/skills', agent: 'Claude Code, every project' },
  { path: './.claude/skills', agent: 'Claude Code, this project' },
  { path: './.agents/skills', agent: 'the open Agent Skills layout, this project' },
];

export function renderSkill(): string {
  return [
    '---',
    `name: ${SKILL_NAME}`,
    `description: ${SKILL_DESCRIPTION}`,
    '---',
    '',
    '# livesites',
    '',
    'Sign in with LIVEWORKSPACE_TOKEN (an lwt_ API token, for every app), or `liveworkspace auth login`. The CLI never prompts.',
    "Not installed? `npm i -g liveworkspace` (Node 22 or later) installs `livesites` and the other apps' commands, or run one without installing: `npx -p liveworkspace livesites --help`.",
    '',
    'Start:',
    '',
    '- `livesites site ls <query>`: find a site',
    '- `livesites site create <name> --template <id>`: make one (`livesites template ls` lists the templates)',
    '- `livesites site outline <site>`: its pages, sections, theme and publish state',
    '- `livesites site change <site> --changes -`: change it, a JSON list from stdin as one edit',
    '- `livesites site publish <site>`: publish it',
    '',
    'Guides, each a command:',
    '',
    ...GUIDE_TOPIC_NAMES.map(
      (topic) => `- \`livesites guide ${topic}\`: ${GUIDE_TOPICS[topic].summary}`,
    ),
    '',
    'A message carrying a `[livesites]` line is a selection reference from a workbench: read `livesites guide workbench` first.',
    '',
    'stdout is data and stderr is hints; --json gives JSON; exit 0 is done, 1 rejected, 2 usage,',
    '3 not found, 4 auth, 5 conflict, 6 rate limited, 7 network or server.',
    '',
    'Every command and flag: https://www.livesites.app/help/developers/cli/',
    '',
  ].join('\n');
}
