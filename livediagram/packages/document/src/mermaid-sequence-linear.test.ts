import { describe, expect, it } from 'vitest';
import { afterWord, parseSequenceDiagram } from './mermaid-sequence';
import { resolveGraphInput } from './graph-input';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

// Lines are read by prefixes and indexOf, so a long run of spaces costs its length (CodeQL "polynomial regular
// expression"): each worst case CodeQL named finishes well inside a budget.
const SPACES = ' '.repeat(100_000);
const BUDGET_MS = cpuBudgetMs(250);

const timed = (run: () => void): number => {
  const started = cpuNowMs();
  run();
  return cpuNowMs() - started;
};

describe('reading Mermaid in linear time', () => {
  it('reads a title, a participant and a note as before', () => {
    expect(afterWord('title: Login', 'title', ':')).toBe('Login');
    expect(afterWord('title Login', 'title')).toBe('Login');
    expect(afterWord('titles', 'title')).toBeNull();
    expect(afterWord('title', 'title')).toBeNull();
    const d = parseSequenceDiagram(
      'sequenceDiagram\ntitle Sign in\nactor U as User\nparticipant API\nnote over U,API: hello\nU->>API: go',
    );
    expect(d.ok && d.diagram.title).toBe('Sign in');
    expect(JSON.stringify(d)).toContain('User');
    expect(JSON.stringify(d)).toContain('hello');
  });

  it("drops a participant's looks, and only what ends the name", () => {
    const named = (line: string) => {
      const d = parseSequenceDiagram(`sequenceDiagram\n${line}\nA->>A: go`);
      return d.ok ? d.diagram.participants[0]!.label : d.error;
    };
    expect(named('participant Web App@{ "type": "database" }')).toBe('Web App');
    expect(named('participant A@{ a }@{ b } as Store')).toBe('Store');
    expect(named('participant Web {App}')).toBe('Web {App}');
  });

  it('survives each worst case within budget', () => {
    const cases = [
      `sequenceDiagram\ntitle:${SPACES}x`,
      `sequenceDiagram\ntitle\t${SPACES}`,
      `sequenceDiagram\nactor ! as ${SPACES}`,
      `sequenceDiagram\nparticipant ${'@{'.repeat(50_000)}`,
      `sequenceDiagram\nparticipant ${'@{'.repeat(50_000)}}`,
      `sequenceDiagram\nnote over ${SPACES}`,
      `sequenceDiagram\nnote over 9:${SPACES}`,
      `---\ntitle:${SPACES}x\n---\nsequenceDiagram\nA->>B: go`,
    ];
    for (const text of cases) {
      expect(
        timed(() => parseSequenceDiagram(text)),
        text.slice(0, 30),
      ).toBeLessThan(BUDGET_MS);
    }
    const front = `---\ntitle:${SPACES}x\n---\nflowchart TD\nA-->B`;
    expect(timed(() => resolveGraphInput({ mermaid: front }))).toBeLessThan(BUDGET_MS);
  });
});
