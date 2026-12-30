import { describe, expect, it } from 'vitest';
import { buildElision, elisionLine } from './elision';

// The command an elision line names (docs/specs/024-agents/blueprints/site-views.md "Elision line").
describe('the elision line', () => {
  const omitted = [
    { noun: 'threads', count: 2 },
    { noun: 'comments', count: 5 },
  ];

  it('names what was left out, then the CLI flags that show it', () => {
    expect(elisionLine(buildElision(omitted, { budget: 1200, all: true }, 'cli'))).toBe(
      '… 2 threads hidden; 5 comments hidden: view --budget 1200 --all',
    );
  });

  it('gives the MCP its JSON arguments', () => {
    expect(buildElision(omitted, { all: true }, 'mcp').command).toBe('read_site {"all":true}');
  });
});
