// @vitest-environment jsdom
// liveplanner/docs/specs/026-plan/automations.md "The rule builder on a phone": crossing the breakpoint carries the
// rule as it stands, over the one kept for Back to Rule it was opened from.
import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { AutomationsTarget } from './AutomationsContext';
import type { KeptRule } from './kit-context';
import { useCarriedRule } from './use-carried-rule';

const kept = (name: string): KeptRule => ({
  ruleId: 'r1',
  body: {
    name,
    trigger: { kind: 'manual' },
    conditions: [],
    steps: [],
    chain: false,
    timeZone: 'UTC',
  },
  picks: [],
  part: null,
});

it('carries what was changed since Back to Rule, not the rule as it was kept', () => {
  const target: AutomationsTarget = { view: 'rule', ruleId: 'r1', kept: kept('As Kept') };
  const draft: { current: KeptRule | null } = { current: kept('Changed Since') };
  const { result, rerender } = renderHook(({ phone }) => useCarriedRule(phone, target, draft), {
    initialProps: { phone: false },
  });
  expect(result.current?.body.name).toBe('As Kept');
  rerender({ phone: true });
  expect(result.current?.body.name).toBe('Changed Since');
});
