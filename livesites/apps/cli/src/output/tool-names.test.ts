import { describe, expect, it } from 'vitest';
import { VERBS } from '@livesites/agent-verbs';
import { MCP_TOOL_VERBS } from '@livesites/agent-verbs/mcp';
import { COMMAND_OF_TOOL, inCliWords } from './tool-names';
import { formatError } from './cli-error';

// docs/specs/015-api/cli.md "Output": a refusal from the shared engine names the command, never the MCP tool.
describe('the CLI words for MCP tools', () => {
  it('has a command for every MCP tool, each one the CLI has', () => {
    const tools = MCP_TOOL_VERBS.map((v) => v.mcp.tool).sort();
    expect(Object.keys(COMMAND_OF_TOOL).sort()).toEqual(tools);
    const ids = new Set(VERBS.map((v) => v.id));
    for (const command of Object.values(COMMAND_OF_TOOL)) {
      const [resource, verb] = command.split(' ');
      expect(ids.has(`${resource}.${verb}`) || ids.has(resource!), command).toBe(true);
    }
  });

  it('writes a tool in a message as the command', () => {
    expect(inCliWords('That site has no page 4. Add one with change_pages.')).toBe(
      'That site has no page 4. Add one with livesites page set.',
    );
    expect(inCliWords('read_site lists its pages; read_sites stays')).toBe(
      'livesites site view lists its pages; read_sites stays',
    );
  });

  it('writes read_site with a view as the command that shows it', () => {
    expect(inCliWords('The main (an id read_site view "components" prints).')).toBe(
      'The main (an id livesites component ls prints).',
    );
    expect(inCliWords('Read them with read_site with view "pages".')).toBe(
      'Read them with livesites page ls.',
    );
    expect(inCliWords('See read_site view "layout".')).toBe(
      'See livesites tab view --view layout.',
    );
    expect(inCliWords('Restyle with style_site.')).toBe('Restyle with livesites tab style.');
  });

  it('prints an error in those words, text and JSON alike', () => {
    const failure = { exit: 3 as const, code: 'page_none', message: 'Add one with change_pages.' };
    expect(formatError(failure, false)).toBe('error: Add one with livesites page set.\n');
    expect((JSON.parse(formatError(failure, true)) as { message: string }).message).toBe(
      'Add one with livesites page set.',
    );
  });
});
