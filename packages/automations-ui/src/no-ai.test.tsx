// @vitest-environment jsdom

// No AI in Automations (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"; automations.md "AI"): with No AI on,
// Describe a Rule leaves the New Rule menu and the AI actions leave the action picker; without it both are back.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';
import { afterEach, describe, expect, it } from 'vitest';
import { pickerGroups } from './AddActionDialog';
import { AutomationsKitProvider } from './kit-context';
import { NewRuleMenu } from './NewRuleMenu';
import { runsAi } from './runs-ai';
import { TemplatesGallery } from './TemplatesGallery';
import { fakeClient, fakeKit } from './test/fake-kit';
import type { AnyAutomationsKit } from './kit';

afterEach(() => {
  cleanup();
  setAiOff(false);
});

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

describe('the templates gallery with and without No AI', () => {
  const { kit } = fakeKit(fakeClient());
  const withAi: AnyAutomationsKit = {
    ...kit,
    templates: {
      ...kit.templates,
      list: [
        ...kit.templates.list,
        {
          id: 'weekly',
          name: 'Weekly Summary',
          description: 'Summarise.',
          category: 'ai',
          ai: true,
        },
      ],
      categories: [...kit.templates.categories, { id: 'ai', name: 'Summaries' }],
    },
  };
  const gallery = () =>
    render(
      <AutomationsKitProvider kit={withAi}>
        <TemplatesGallery onPick={() => {}} />
      </AutomationsKitProvider>,
    );

  it('leaves out every template whose steps run AI, and the chip it leaves empty, while AI is off', async () => {
    gallery();
    fireEvent.click(await screen.findByRole('button', { name: 'Summaries' }));
    expect(await screen.findByText('Weekly Summary')).toBeTruthy();
    act(() => setAiOff(true));
    expect(await screen.findByText('Nightly Snapshot')).toBeTruthy();
    expect(screen.queryByText('Weekly Summary')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Summaries' })).toBeNull();
    act(() => setAiOff(false));
    expect(await screen.findByText('Weekly Summary')).toBeTruthy();
  });

  it('reads an AI step anywhere in a rule, an If / Else and AI actions included', () => {
    expect(runsAi({ steps: [{ kind: 'ai', task: 'summarise' }] })).toBe(true);
    expect(runsAi({ steps: [{ kind: 'if', then: [], else: [{ kind: 'ai_triage' }] }] })).toBe(true);
    expect(runsAi({ steps: [{ kind: 'take_snapshot', note: 'ai' }] })).toBe(false);
    expect(runsAi({ steps: [] })).toBe(false);
    expect(runsAi(null)).toBe(false);
  });
});
