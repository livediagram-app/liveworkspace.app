import { describe, expect, it } from 'vitest';
import { VERBS } from '@livedesign/agent-verbs';
import { MCP_TOOL_VERBS } from '@livedesign/agent-verbs/mcp';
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
    expect(inCliWords('That design has no page 4. Add one with change_pages.')).toBe(
      'That design has no page 4. Add one with livedesign page set.',
    );
    expect(inCliWords('read_design lists its pages; read_designs stays')).toBe(
      'livedesign design view lists its pages; read_designs stays',
    );
  });

  it('writes read_design with a view as the command that shows it', () => {
    expect(inCliWords('The main (an id read_design view "components" prints).')).toBe(
      'The main (an id livedesign component ls prints).',
    );
    expect(inCliWords('Read them with read_design with view "pages".')).toBe(
      'Read them with livedesign page ls.',
    );
    expect(inCliWords('See read_design view "layout".')).toBe(
      'See livedesign tab view --view layout.',
    );
    expect(inCliWords('Restyle with style_design.')).toBe('Restyle with livedesign tab style.');
  });

  it('prints an error in those words, text and JSON alike', () => {
    const failure = { exit: 3 as const, code: 'page_none', message: 'Add one with change_pages.' };
    expect(formatError(failure, false)).toBe('error: Add one with livedesign page set.\n');
    expect((JSON.parse(formatError(failure, true)) as { message: string }).message).toBe(
      'Add one with livedesign page set.',
    );
  });
});
