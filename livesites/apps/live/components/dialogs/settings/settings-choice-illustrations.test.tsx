// @vitest-environment jsdom
// The Theme row draws one picture per option (docs/specs/007-editor/user-preferences.md), the one pick-one setting
// livesites has. A drawing missing an option would leave that option with nothing to ring.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SETTINGS_CATEGORIES } from './settings-catalogue';
import { CHOICE_ILLUSTRATIONS } from '@liveworkspace/workbench/components/dialogs/settings/settings-choice-illustrations';
import { SettingsIllustration } from '@liveworkspace/workbench/components/dialogs/settings/settings-illustrations';

afterEach(cleanup);

const ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);

describe('choice illustrations', () => {
  it('draws the Theme row as light, dark and system', () => {
    const theme = ROWS.find((r) => r.key === 'appearance');
    expect(theme?.illustration).toBe('appearance');
    expect(CHOICE_ILLUSTRATIONS.appearance.states.map((s) => s.id).sort()).toEqual([
      'dark',
      'light',
      'system',
    ]);
  });

  it('rings the option in force, and only that one', () => {
    const { container } = render(<SettingsIllustration id="appearance" value="dark" />);
    const captions = [...container.querySelectorAll('text')];
    expect(captions.map((t) => t.textContent)).toEqual(['Light', 'Dark', 'System']);
    const current = captions.filter((t) => t.getAttribute('class')?.includes('font-semibold'));
    expect(current.map((t) => t.textContent)).toEqual(['Dark']);
  });

  it('describes the drawing for assistive tech', () => {
    const { container } = render(<SettingsIllustration id="appearance" value="dark" />);
    expect(container.querySelector('svg[role="img"]')?.getAttribute('aria-label')).toMatch(
      /light mode.*dark mode/,
    );
  });
});
