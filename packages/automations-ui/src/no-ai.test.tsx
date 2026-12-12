// @vitest-environment jsdom

// No AI in Automations (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"; automations.md "AI"): with No AI on,
// Describe a Rule leaves the New Rule menu and the AI actions leave the action picker; without it both are back.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { pickerGroups } from './AddActionDialog';
import { NewRuleMenu } from './NewRuleMenu';
import { fakeClient, fakeKit } from './test/fake-kit';
import type { AnyAutomationsKit } from './kit';

afterEach(cleanup);

describe('New Rule with and without No AI', () => {
  const menu = (onDescribe?: () => void) =>
    render(
      <NewRuleMenu
        disabled={false}
        onBlank={() => {}}
        onTemplates={() => {}}
        onDescribe={onDescribe}
      />,
    );

  it('offers Describe a Rule only when it is handed one', async () => {
    menu(() => {});
    fireEvent.click(screen.getByRole('button', { name: /New Rule/ }));
    expect(await screen.findByText('Describe a Rule')).toBeTruthy();
    cleanup();
    menu(undefined);
    fireEvent.click(screen.getByRole('button', { name: /New Rule/ }));
    expect(await screen.findByText('Blank Rule')).toBeTruthy();
    expect(screen.queryByText('Describe a Rule')).toBeNull();
  });
});

describe('the action picker with and without No AI', () => {
  const { kit } = fakeKit(fakeClient());
  const withAi: AnyAutomationsKit = {
    ...kit,
    kinds: {
      ...kit.kinds,
      actionGroups: [...kit.kinds.actionGroups, { id: 'ai', name: 'AI', kinds: ['ai_summarise'] }],
      actions: { ...kit.kinds.actions, ai_summarise: kit.kinds.actions['take_snapshot']! },
    },
  };

  it('leaves the AI actions out, and the group they leave empty, only while AI is off', () => {
    const ids = (ai: boolean) => pickerGroups(withAi, null, 'top', undefined, ai).map((g) => g.id);
    expect(ids(true)).toContain('ai');
    expect(ids(false)).not.toContain('ai');
    expect(ids(false)).toEqual(ids(true).filter((id) => id !== 'ai'));
  });
});
