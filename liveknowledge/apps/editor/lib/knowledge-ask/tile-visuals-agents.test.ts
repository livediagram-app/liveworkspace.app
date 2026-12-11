// The Connected Agents tile's bar and caption (docs/specs/030-knowledgebase/insights.md "Every tile draws a picture",
// "Connected agents"; Work Tracker 1697): reads are counted under an agent's name alone, so two connections of one
// name are one piece, and the caption names whose agent reads most where one person's agent holds that name.
import { describe, expect, it } from 'vitest';
import type { KnowledgeAgent } from '@liveknowledge/api-schema';
import { agentShares, agentsCaption } from './tile-visuals';

const agent = (id: string, name: string, reads: number, person?: string): KnowledgeAgent => ({
  id,
  name,
  readsThisWeek: reads,
  topPages: [],
  ...(person ? { person: { name: person } } : {}),
});

describe('agentShares', () => {
  it('counts one name once, naming its person only when every connection of it is one person’s', () => {
    const agents = [
      agent('a', 'Claude Code', 6, 'Thomas'),
      agent('b', 'Claude Code', 6, 'Priya'),
      agent('c', 'Cursor', 2, 'Thomas'),
      agent('d', 'Cursor', 2, 'Thomas'),
    ];
    const shares = agentShares(agents);
    expect(shares).toEqual([
      { name: 'Claude Code', reads: 6, share: 0.75 },
      { name: 'Cursor', reads: 2, share: 0.25, person: 'Thomas' },
    ]);
    expect(agentsCaption(agents, shares)).toBe('Claude Code, 75% of reads');
    const mine = [agent('c', 'Cursor', 2, 'Thomas'), agent('e', 'CLI', 1)];
    expect(agentsCaption(mine, agentShares(mine))).toBe('Cursor for Thomas, 67% of reads');
    const alone = [agent('c', 'Cursor', 2, 'Thomas')];
    expect(agentsCaption(alone, agentShares(alone))).toBe('Only Cursor for Thomas reads');
    // A connection with no person beside one with a person: nobody is guessed.
    const mixed = [agent('x', 'CLI', 3), agent('y', 'CLI', 3, 'Thomas')];
    expect(agentShares(mixed)).toEqual([{ name: 'CLI', reads: 3, share: 1 }]);
  });
});
