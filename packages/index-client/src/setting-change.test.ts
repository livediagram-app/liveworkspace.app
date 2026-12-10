import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { ITEM_SETTING_KEY_MAX, ITEM_SETTING_TEXT_MAX } from './constants';
import { isItemSettingKey, parseItemSettingChange, settingChangedEventId } from './setting-change';

describe('a setting change report', () => {
  it('takes a key of letters, digits, dashes and underscores, up to its cap', () => {
    expect(isItemSettingKey(crypto.randomUUID())).toBe(true);
    expect(isItemSettingKey('a_b-C9')).toBe(true);
    expect(isItemSettingKey('x'.repeat(ITEM_SETTING_KEY_MAX))).toBe(true);
    expect(isItemSettingKey('x'.repeat(ITEM_SETTING_KEY_MAX + 1))).toBe(false);
    expect(isItemSettingKey('')).toBe(false);
    expect(isItemSettingKey('a:b')).toBe(false);
    expect(isItemSettingKey(12)).toBe(false);
  });

  it('keeps a setting’s words, cleaned and cut', () => {
    expect(
      parseItemSettingChange({
        name: ' AI  Editing ',
        to: 'Edit Any Page',
        from: 'Suggest\u0007Edits Only',
      }),
    ).toEqual({ name: 'AI Editing', to: 'Edit Any Page', from: 'Suggest Edits Only' });
    const long = parseItemSettingChange({ name: 'n', to: 'y'.repeat(500), from: 'f' });
    expect(long?.to).toHaveLength(ITEM_SETTING_TEXT_MAX);
  });

  it('refuses anything but a name, a to and a from with words in them', () => {
    for (const bad of [
      null,
      undefined,
      'AI Editing',
      [],
      { name: 'AI Editing', to: 'Any' },
      { name: 'AI Editing', to: '   ', from: 'Suggest' },
      { name: 3, to: 'a', from: 'b' },
    ])
      expect(parseItemSettingChange(bad)).toBeNull();
  });

  it('is kept under the item and the app’s key', () => {
    expect(settingChangedEventId('doc-1', 'k1')).toBe('sc:doc-1:k1');
  });

  it('cleans a long, spaced worst case in linear time', () => {
    const spaced = `${' \t'.repeat(40_000)}x`;
    expect(
      cpuMsOf(() => parseItemSettingChange({ name: spaced, to: spaced, from: spaced })),
    ).toBeLessThan(cpuBudgetMs(200));
  });
});
