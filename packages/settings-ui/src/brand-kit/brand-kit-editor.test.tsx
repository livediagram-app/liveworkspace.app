// @vitest-environment jsdom
// The brand kit editor (liveworkspace/docs/specs/003-accounts/brand-kit.md "Where people edit it"): Settings › Brand
// Kit reads and saves a person's kit; a team's member sees the team's read only; a logo is fitted to the box and the
// size a kit keeps; a typed colour is read as a kit keeps it.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrandKit, BrandKitAnswer } from '@liveworkspace/settings/brand-kit';
import { accountCategories } from '../account-model';
import { BrandKitPanel } from '../account-panels/brand-kit/BrandKitPanel';
import { withAccountHost } from '../test/account-host';
import { BrandKitView } from './BrandKitView';
import { readHex } from './BrandKitEditor';
import type { BrandKitSource } from './brand-kit-source';
import { fitLogo, fitWithin, LogoError, type LogoCodec } from './fit-logo';

const LOGO = `data:image/webp;base64,${'UklGR'.repeat(10)}`;
const KIT: BrandKit = {
  name: 'Northwind',
  logos: { light: LOGO, dark: null },
  colours: [
    { name: 'Navy', hex: '#1e3a5f', role: 'primary' },
    { name: 'Teal', hex: '#0e9f8e', role: 'accent' },
  ],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: true,
};

let stored: BrandKitAnswer;
let sent: { url: string; method: string; body: unknown }[];
beforeEach(() => {
  stored = { kit: null, canEdit: true };
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      sent.push({ url, method, body });
      if (method === 'PUT') stored = { ...stored, kit: (body as { kit: BrandKit }).kit };
      if (method === 'DELETE') stored = { ...stored, kit: null };
      return new Response(JSON.stringify(stored), { status: 200 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Settings › Brand Kit', () => {
  it('is an Account category after AI, where the host draws it', () => {
    const draw = () => null;
    const ids = accountCategories({
      all: {},
      set: () => {},
      renderAi: draw,
      renderBrandKit: draw,
    }).map((c) => c.id);
    expect(ids.indexOf('brand')).toBe(ids.indexOf('ai') + 1);
    expect(accountCategories({ all: {}, set: () => {} }).some((c) => c.id === 'brand')).toBe(false);
  });

  it('starts empty, and saves a named kit with a colour and its fonts', async () => {
    render(withAccountHost(<BrandKitPanel />));
    const name = await screen.findByRole('textbox', { name: 'Name' });
    // Settings' own section is the card: the kit draws no second frame inside it.
    expect(document.querySelector('[data-brand-kit-framed]')).toBeNull();
    expect(
      screen.getByText('No colours yet. Add your brand’s, each with the part it plays.'),
    ).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save Kit' }).disabled).toBe(true);
    // A person's own kit has no Start Branded switch: only a team's documents start branded.
    expect(screen.queryByText('Start New Team Documents Branded')).toBeNull();

    fireEvent.change(name, { target: { value: 'Mine' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add Colour' }));
    const hex = await screen.findByRole('textbox', { name: 'Primary hex' });
    fireEvent.change(hex, { target: { value: 'C0FFEE' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Headings' }), {
      target: { value: 'lora' },
    });
    expect(screen.getByRole('status').textContent).toBe('Unsaved changes');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save Kit' })));

    const put = sent.find((s) => s.method === 'PUT')!;
    expect(put.url).toBe('/api/account/brand-kit');
    expect(put.body).toEqual({
      kit: {
        name: 'Mine',
        logos: { light: null, dark: null },
        colours: [{ name: 'Primary', hex: '#c0ffee', role: 'primary' }],
        fonts: { heading: 'lora', body: 'inter' },
        startBranded: false,
      },
    });
    expect((await screen.findByRole('status')).textContent).toBe('Saved');
  });

  it('removes a kit made empty again, and discards a draft', async () => {
    stored = { kit: { ...KIT, startBranded: false }, canEdit: true };
    render(withAccountHost(<BrandKitPanel />));
    await screen.findByRole('textbox', { name: 'Name' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Other' } });
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Northwind');

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove the logo for light pages' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Navy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Teal' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Headings' }), {
      target: { value: 'inter' },
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save Kit' })));
    expect(sent.filter((s) => s.method !== 'GET').map((s) => s.method)).toEqual(['DELETE']);
    expect(stored.kit).toBeNull();
  });

  it('says a failed read in words, with Try Again', async () => {
    const source: BrandKitSource = {
      read: vi
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 500, error: 'brand_kit_invalid' })
        .mockResolvedValueOnce({ ok: true, data: { kit: KIT, canEdit: true } }),
      save: vi.fn(),
    };
    render(<BrandKitView source={source} team={null} />);
    expect(
      await screen.findByText('That kit couldn’t be read. Reload and try again.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByRole('textbox', { name: 'Name' })).toBeTruthy();
  });
});

describe('a team’s kit', () => {
  it('reads only, for a member, with who edits it', async () => {
    const source: BrandKitSource = {
      read: vi.fn(async () => ({ ok: true as const, data: { kit: KIT, canEdit: false } })),
      save: vi.fn(),
    };
    render(<BrandKitView source={source} team={{ name: 'Northwind' }} />);
    expect(await screen.findByText('Admins edit · everyone uses')).toBeTruthy();
    expect(screen.getByText('Only the team’s admins can change its kit.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save Kit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add Colour' })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    const colours = within(document.querySelector('[data-brand-colours]') as HTMLElement);
    expect(colours.getByText('Navy')).toBeTruthy();
    expect(colours.getByText('Primary · #1E3A5F')).toBeTruthy();
    expect(screen.getByRole('switch', { name: /Start New Team Documents Branded/ })).toBeTruthy();
  });

  it('lets an admin turn on Start Branded and saves it', async () => {
    const save = vi.fn(async (kit: BrandKit | null) => ({
      ok: true as const,
      data: { kit, canEdit: true },
    }));
    const source: BrandKitSource = {
      read: async () => ({
        ok: true,
        data: { kit: { ...KIT, startBranded: false }, canEdit: true },
      }),
      save,
    };
    render(<BrandKitView source={source} team={{ name: 'Northwind' }} />);
    fireEvent.click(
      await screen.findByRole('switch', { name: /Start New Team Documents Branded/ }),
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save Kit' })));
    expect(save).toHaveBeenCalledWith({ ...KIT, startBranded: true });
  });

  it('says a refusal to save in words', async () => {
    const source: BrandKitSource = {
      read: async () => ({ ok: true, data: { kit: KIT, canEdit: true } }),
      save: async () => ({ ok: false, status: 413, error: 'brand_kit_too_large' }),
    };
    render(<BrandKitView source={source} team={{ name: 'Northwind' }} />);
    fireEvent.change(await screen.findByRole('textbox', { name: 'Name' }), {
      target: { value: 'N2' },
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save Kit' })));
    expect(
      await screen.findByText('The kit is too large to keep. Use smaller logos.'),
    ).toBeTruthy();
  });
});

describe('a logo', () => {
  const picture = { width: 2000, height: 500 };
  const codec = (encode: LogoCodec<typeof picture>['encode']): LogoCodec<typeof picture> => ({
    decode: async () => picture,
    encode,
  });

  it('fits inside the box, never larger than it was', () => {
    expect(fitWithin(2000, 500)).toEqual({ width: 480, height: 120 });
    expect(fitWithin(100, 400)).toEqual({ width: 60, height: 240 });
    expect(fitWithin(120, 40)).toEqual({ width: 120, height: 40 });
    expect(fitWithin(0, 40)).toEqual({ width: 0, height: 0 });
  });

  it('is WebP at the box when that fits', async () => {
    const encode = vi.fn(() => LOGO);
    expect(await fitLogo(new Blob(), codec(encode))).toBe(LOGO);
    expect(encode).toHaveBeenCalledWith(picture, 480, 120, 'image/webp', 0.92);
  });

  it('lowers its quality, then its size, until it fits', async () => {
    const big = `data:image/webp;base64,${'A'.repeat(20_000)}`;
    const encode = vi.fn((_: unknown, width: number) => (width > 300 ? big : LOGO));
    expect(await fitLogo(new Blob(), codec(encode))).toBe(LOGO);
    expect(encode.mock.calls.some(([, w]) => w === 360)).toBe(true);
  });

  it('is PNG where the browser can’t write WebP', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    expect(
      await fitLogo(
        new Blob(),
        codec(() => png),
      ),
    ).toBe(png);
  });

  it('is refused when unreadable, or too detailed at any size', async () => {
    const unreadable: LogoCodec<typeof picture> = {
      decode: () => Promise.reject(new Error('no')),
      encode: () => '',
    };
    await expect(fitLogo(new Blob(), unreadable)).rejects.toMatchObject({
      code: 'logo_unreadable',
    });
    const huge = `data:image/webp;base64,${'A'.repeat(20_000)}`;
    const error = await fitLogo(
      new Blob(),
      codec(() => huge),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LogoError);
    expect((error as LogoError).code).toBe('logo_too_large');
  });
});

describe('a typed colour', () => {
  it('is read as #rrggbb, lower case', () => {
    expect(readHex('#C0FFEE')).toBe('#c0ffee');
    expect(readHex('c0ffee')).toBe('#c0ffee');
    expect(readHex(' #abc ')).toBe('#aabbcc');
    for (const bad of ['', '#12', '#12345', 'teal', '#gggggg']) expect(readHex(bad)).toBeNull();
  });
});
