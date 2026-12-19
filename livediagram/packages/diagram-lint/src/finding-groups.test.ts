// Diagram Check's groups (docs/specs/008-canvas/diagram-check.md "What it shows", "Fixes"): findings of one kind fold
// into one group, ranked errors, warnings, suggestions, then bigger groups first; Fix All runs each one-press edit.
import { describe, expect, it } from 'vitest';
import { LINT_CODES } from '@livediagram/api-schema';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { CheckFinding } from './explain';
import { canFixAll, CHECK_KIND_TITLES, groupFindings } from './finding-groups';

const f = (key: string, over: Partial<CheckFinding>): CheckFinding => ({
  key,
  kind: 'node-isolated',
  severity: 'warning',
  text: `${key}.`,
  subject: key,
  elementIds: [key],
  fix: null,
  ...over,
});

const theme = (n: number) =>
  f(`c${n}`, {
    kind: 'colour-on-themed',
    severity: 'info',
    fix: {
      kind: 'edit',
      action: 'UseTheme',
      line: `set c${n} fill=`,
      subject: `c${n}`,
      elementId: `c${n}`,
    },
  });

describe('groupFindings', () => {
  it('folds one kind into one group, in the order its findings came', () => {
    const groups = groupFindings([theme(1), theme(2), theme(3)]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      key: 'colour-on-themed',
      kind: 'colour-on-themed',
      title: 'Own colours, not the theme’s',
      severity: 'info',
      lines: ['set c1 fill=', 'set c2 fill=', 'set c3 fill='],
      actions: ['UseTheme'],
    });
    expect(groups[0]!.findings.map((x) => x.key)).toEqual(['c1', 'c2', 'c3']);
    expect(canFixAll(groups[0]!)).toBe(true);
  });

  it('ranks errors, then warnings, then suggestions; bigger groups first; then the order they came', () => {
    const groups = groupFindings([
      theme(1),
      theme(2),
      f('iso1', {}),
      f('lab1', { kind: 'label-overflow' }),
      f('lab2', { kind: 'label-overflow' }),
      f('ov1', { kind: 'box-overlap', severity: 'error' }),
      f('iso2', {}),
      f('dup', { kind: 'duplicate-label', severity: 'info' }),
    ]);
    expect(groups.map((g) => [g.kind, g.findings.length])).toEqual([
      ['box-overlap', 1],
      ['node-isolated', 2],
      ['label-overflow', 2],
      ['colour-on-themed', 2],
      ['duplicate-label', 1],
    ]);
  });

  it('takes a group to its worst severity, and keeps each action once', () => {
    const [group] = groupFindings([
      f('a', { kind: 'arrow-behind-box', severity: 'warning' }),
      f('b', {
        kind: 'arrow-behind-box',
        severity: 'error',
        fix: {
          kind: 'edit',
          action: 'Reroute',
          line: 'set b line=angled',
          subject: 'b',
          elementId: 'b',
        },
      }),
      f('c', {
        kind: 'arrow-behind-box',
        fix: { kind: 'edit', action: 'Move', line: 'move c by=5,0', subject: 'c', elementId: 'c' },
      }),
      f('d', {
        kind: 'arrow-behind-box',
        fix: {
          kind: 'edit',
          action: 'Reroute',
          line: 'set d line=curved',
          subject: 'd',
          elementId: 'd',
        },
      }),
      f('e', { kind: 'arrow-behind-box', fix: { kind: 'tidy' } }),
    ]);
    expect(group!.severity).toBe('error');
    expect(group!.lines).toEqual(['set b line=angled', 'move c by=5,0', 'set d line=curved']);
    expect(group!.actions).toEqual(['Reroute', 'Move']);
  });

  it('offers Fix All only with two or more one-press edits', () => {
    const [one] = groupFindings([theme(1), f('x', { kind: 'colour-on-themed', severity: 'info' })]);
    expect(canFixAll(one!)).toBe(false);
    expect(groupFindings([])).toEqual([]);
  });

  it('titles every kind', () => {
    for (const code of [...LINT_CODES, 'image-alt', 'tab-description'] as const)
      expect(CHECK_KIND_TITLES[code]).toMatch(/^[A-Z]/);
  });

  it('groups a large tab cheaply', () => {
    const many = Array.from({ length: 5000 }, (_, n) =>
      n % 2 ? theme(n) : f(`i${n}`, { kind: LINT_CODES[n % LINT_CODES.length] }),
    );
    expect(cpuMsOf(() => groupFindings(many))).toBeLessThan(cpuBudgetMs(20));
  });
});
