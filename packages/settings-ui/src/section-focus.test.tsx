// @vitest-environment jsdom
import { waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { settingsSectionId, type SettingsCategory, type SettingsRow } from './model';
import { SettingsCategoryPane } from './SettingsCategoryPane';
import { renderWithKit } from './test/kit';

// Settings opened on a section (liveworkspace/docs/specs/010-site/site.md "Settings", Opened on a section): its
// heading takes focus for a screen reader, and draws no ring, light or dark (the owner, 2026-12-13: a ring round
// one in dark mode).

const row = (key: string, section: string): SettingsRow => ({
  kind: 'toggle',
  key,
  label: key,
  description: `${key} description.`,
  value: false,
  onChange: vi.fn(),
  section,
});

describe('a section Settings was opened on', () => {
  it('takes focus on its heading, a focus target with no ring', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const category: SettingsCategory = {
      id: 'profile',
      label: 'Profile',
      rows: [row('a', 'Your Account'), row('sessions', 'Your Devices')],
    };
    renderWithKit(
      <SettingsCategoryPane
        category={category}
        isMobile={false}
        focusSectionId={settingsSectionId('Your Devices')}
      />,
    );
    const heading = document.getElementById(
      `settings-section-${settingsSectionId('Your Devices')}`,
    )!;
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(heading.textContent).toBe('Your Devices');
    expect(heading.tabIndex).toBe(-1);
    expect(heading.className).toContain('outline-none');
    expect(heading.className).not.toMatch(/(^|\s)(focus-visible:|focus:)?ring/);
    // The other section's heading is left alone.
    const other = document.getElementById(`settings-section-${settingsSectionId('Your Account')}`)!;
    expect(other).not.toBe(document.activeElement);
  });

  it('goes to its heading without gliding when motion is reduced, in the app or by the device', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    document.documentElement.classList.add('reduce-motion');
    try {
      renderWithKit(
        <SettingsCategoryPane
          category={{ id: 'profile', label: 'Profile', rows: [row('sessions', 'Your Devices')] }}
          isMobile={false}
          focusSectionId={settingsSectionId('Your Devices')}
        />,
      );
      await waitFor(() =>
        expect(scroll).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' }),
      );
    } finally {
      document.documentElement.classList.remove('reduce-motion');
    }
  });
});
