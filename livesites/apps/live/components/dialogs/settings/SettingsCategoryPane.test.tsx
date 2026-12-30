// @vitest-environment jsdom
// How the Settings pane draws its rows: a desktop-only row on a phone, a targeted section, a switch's telemetry
// (docs/specs/017-telemetry/telemetry.md).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mobile = vi.hoisted(() => ({ value: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => mobile.value,
}));
const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));

import { SETTINGS_CATEGORIES } from './settings-catalogue';
import { SettingsCategoryPane } from './test-pane';
import type { UserPreferences } from '@/lib/user-preferences';

afterEach(() => {
  cleanup();
  mobile.value = false;
  track.mockClear();
});

function show(
  onChange: (next: UserPreferences) => void,
  category: (typeof SETTINGS_CATEGORIES)[number],
) {
  render(<SettingsCategoryPane category={category} settings={{}} onChange={onChange} />);
  return onChange;
}

// A whole desktop-only row (Middle-Mouse Pan): a phone has no middle button, so the row is greyed and inert there,
// with a note, rather than flipping to no visible effect.
describe('SettingsCategoryPane desktop-only rows', () => {
  const EDITOR = SETTINGS_CATEGORIES.find((c) => c.id === 'editor')!;
  const panSwitch = () =>
    screen.getByRole<HTMLButtonElement>('switch', { name: /Middle-Mouse Pan/ });

  it('greys out Middle-Mouse Pan on a phone, says why, and ignores a tap', () => {
    mobile.value = true;
    const onChange = show(vi.fn(), EDITOR);
    expect(panSwitch().disabled).toBe(true);
    expect(panSwitch().getAttribute('aria-checked')).toBe('true');
    expect(
      screen.getAllByRole('note').some((n) => /A mouse setting/.test(n.textContent ?? '')),
    ).toBe(true);
    fireEvent.click(panSwitch());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('leaves Middle-Mouse Pan working on desktop', () => {
    const onChange = show(vi.fn(), EDITOR);
    expect(panSwitch().disabled).toBe(false);
    fireEvent.click(panSwitch());
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ middleMousePan: false }));
  });
});

describe('SettingsCategoryPane: targeting a section', () => {
  it('scrolls a targeted section into view and focuses its heading', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const account = SETTINGS_CATEGORIES.find((c) => c.id === 'account')!;
    render(
      <SettingsCategoryPane
        category={account}
        settings={{}}
        onChange={vi.fn()}
        focusSectionId="danger-zone"
      />,
    );
    await new Promise((r) => requestAnimationFrame(r));
    const heading = screen.getByRole('heading', { name: 'Danger Zone' });
    expect(heading.id).toBe('settings-section-danger-zone');
    expect(document.activeElement).toBe(heading);
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }));
    expect(heading.closest('[data-settings-section]')!.getAttribute('data-settings-section')).toBe(
      'danger-zone',
    );
  });
});

// Getting Started (docs/specs/007-editor/user-preferences.md "Getting Started"): livesites has no tours, only
// Suggest Other Apps, whose switch writes its preference and sends its own token.
describe('SettingsCategoryPane Getting Started', () => {
  const TOURS = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;

  it('turns Suggest Other Apps off', () => {
    const onChange = vi.fn();
    render(<SettingsCategoryPane category={TOURS} settings={{}} onChange={onChange} />);
    const suggest = screen.getByRole('switch', { name: 'Suggest Other Apps' });
    expect(suggest.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(suggest);
    expect(track).toHaveBeenCalledWith('UI', 'Toggled', 'SuggestionsOff');
    expect(onChange).toHaveBeenCalledWith({ suggestNextApp: false });
  });
});
