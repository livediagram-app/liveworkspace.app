import { describe, expect, it, vi } from 'vitest';
import {
  EXTENSION_ID,
  tellExtensionSignedOut,
  checkSettingChange,
  helloHas,
  isExtensionRequest,
  readSettingsReply,
  type ExtensionSettingSchema,
} from './extension';

// The messages between liveworkspace's pages and the extension (liveworkspace/docs/specs/024-extension/extension.md
// "Talking to the sites").
const SCHEMA: ExtensionSettingSchema[] = [
  { key: 'newTab', kind: 'toggle', label: 'New Tab', description: 'Your day.' },
  {
    key: 'appearance',
    kind: 'choice',
    label: 'Look',
    description: 'Light or dark.',
    options: [
      { id: 'light', label: 'Light' },
      { id: 'dark', label: 'Dark' },
    ],
  },
];

describe('isExtensionRequest', () => {
  it('knows hello, get-settings and a set-settings with a key and a value', () => {
    expect(isExtensionRequest({ type: 'hello' })).toBe(true);
    expect(isExtensionRequest({ type: 'get-settings' })).toBe(true);
    expect(isExtensionRequest({ type: 'signed-out' })).toBe(true);
    expect(isExtensionRequest({ type: 'set-settings', key: 'newTab', value: true })).toBe(true);
    expect(isExtensionRequest({ type: 'set-settings', key: 'newTab', value: undefined })).toBe(
      true,
    );
  });

  it('knows nothing else', () => {
    for (const odd of [
      null,
      undefined,
      'hello',
      ['hello'],
      { type: 'settings' },
      { type: 'set-settings' },
      { type: 'set-settings', key: 'newTab' },
      { type: 'set-settings', key: 1, value: true },
    ])
      expect(isExtensionRequest(odd)).toBe(false);
  });
});

describe('checkSettingChange', () => {
  it('lets a toggle take true or false and a choice one of its options', () => {
    expect(checkSettingChange(SCHEMA, 'newTab', true)).toBeNull();
    expect(checkSettingChange(SCHEMA, 'newTab', false)).toBeNull();
    expect(checkSettingChange(SCHEMA, 'appearance', 'dark')).toBeNull();
  });

  it('refuses a key outside the schema, inherited names included', () => {
    for (const key of ['team', '__proto__', 'constructor', 'hasOwnProperty', ''])
      expect(checkSettingChange(SCHEMA, key, true)).toBe('unknown-setting');
  });

  it('refuses a value the setting can’t take', () => {
    expect(checkSettingChange(SCHEMA, 'newTab', 'true')).toBe('bad-value');
    expect(checkSettingChange(SCHEMA, 'newTab', null)).toBe('bad-value');
    expect(checkSettingChange(SCHEMA, 'appearance', 'Dark')).toBe('bad-value');
    expect(checkSettingChange(SCHEMA, 'appearance', 'system')).toBe('bad-value');
    expect(checkSettingChange(SCHEMA, 'appearance', false)).toBe('bad-value');
  });
});

describe('readSettingsReply', () => {
  const reply = { type: 'settings', schema: SCHEMA, values: { newTab: true, appearance: 'dark' } };

  it('reads a good answer whole', () => {
    expect(readSettingsReply(reply)).toEqual(reply);
  });

  it('is null for anything that isn’t a settings answer', () => {
    for (const odd of [
      undefined,
      null,
      'settings',
      { type: 'hello', version: '1' },
      { type: 'error', reason: 'bad-value' },
      { type: 'settings', schema: {}, values: {} },
      { type: 'settings', schema: [], values: [] },
      { type: 'settings', schema: [] },
    ])
      expect(readSettingsReply(odd)).toBeNull();
  });

  it('leaves out a setting it can’t read and keeps the rest', () => {
    const odd = [
      { key: 'later', kind: 'slider', label: 'Later', description: '' },
      { key: 'noLabel', kind: 'toggle', description: '' },
      { key: 'long', kind: 'toggle', label: 'x'.repeat(401), description: '' },
      { key: 'noOptions', kind: 'choice', label: 'A', description: '', options: [] },
      { key: 'badOption', kind: 'choice', label: 'A', description: '', options: [{ id: 'a' }] },
      { key: 'missing', kind: 'toggle', label: 'Missing', description: '' },
      { key: 'wrongType', kind: 'toggle', label: 'Wrong', description: '' },
      'newTab',
      SCHEMA[0],
    ];
    const read = readSettingsReply({
      type: 'settings',
      schema: [...SCHEMA, ...odd],
      values: { ...reply.values, wrongType: 'yes', later: 3, noLabel: true },
    });
    expect(read).toEqual(reply);
  });

  it('keeps only an option’s id and label, and cuts a long description', () => {
    const read = readSettingsReply({
      type: 'settings',
      schema: [
        {
          key: 'look',
          kind: 'choice',
          label: 'Look',
          description: 'd'.repeat(1000),
          options: [{ id: 'a', label: 'A', onclick: 'x' }],
          extra: true,
        },
      ],
      values: { look: 'a' },
    });
    expect(read?.schema[0]).toEqual({
      key: 'look',
      kind: 'choice',
      label: 'Look',
      description: 'd'.repeat(400),
      options: [{ id: 'a', label: 'A' }],
    });
  });

  it('reads at most fifty settings', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      key: `s${i}`,
      kind: 'toggle',
      label: `S${i}`,
      description: '',
    }));
    const values = Object.fromEntries(many.map((s) => [s.key, true]));
    expect(readSettingsReply({ type: 'settings', schema: many, values })?.schema).toHaveLength(50);
  });
});

describe('helloHas', () => {
  it('reads the features a hello names', () => {
    expect(helloHas({ type: 'hello', version: '1', features: ['settings'] }, 'settings')).toBe(
      true,
    );
    expect(helloHas({ type: 'hello', version: '1' }, 'settings')).toBe(false);
  });
});

describe('tellExtensionSignedOut', () => {
  it('tells the store copy, and waits for its answer so the page may leave', async () => {
    let answer: (reply: unknown) => void = () => undefined;
    const sendMessage = vi.fn((_id: string, _message: unknown, reply: (r: unknown) => void) => {
      answer = reply;
    });
    const told = vi.fn();
    const telling = tellExtensionSignedOut({ runtime: { sendMessage } }).then(told);
    await Promise.resolve();
    expect(sendMessage).toHaveBeenCalledWith(
      EXTENSION_ID,
      { type: 'signed-out' },
      expect.any(Function),
    );
    expect(told).not.toHaveBeenCalled();
    answer({ type: 'signed-out' });
    await telling;
    expect(told).toHaveBeenCalled();
  });

  it('never holds a sign-out up: no extension, one that refuses, an older copy or a silent one', async () => {
    await tellExtensionSignedOut({ runtime: undefined });
    await tellExtensionSignedOut({ runtime: {} });
    await tellExtensionSignedOut({
      runtime: {
        sendMessage: () => {
          throw new Error('Extension context invalidated');
        },
      },
    });
    const older = {
      lastError: { message: 'The message port closed before a response was received.' },
      sendMessage: (_id: string, _m: unknown, reply: (r: unknown) => void) => reply(undefined),
    };
    await tellExtensionSignedOut({ runtime: older });
    await tellExtensionSignedOut({ runtime: { sendMessage: () => undefined }, timeoutMs: 5 });
  });
});
