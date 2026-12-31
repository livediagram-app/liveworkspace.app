// @vitest-environment jsdom
// The contrast check under the swatches (docs/specs/030-site/theme-studio.md "Palette"), and the dark palette's line.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  editColour,
  siteContrast,
  type PaletteRole,
  type Site,
  type SiteNode,
  type SiteTheme,
} from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';
import { ContrastCheck } from './ContrastCheck';
import { DarkModeSection } from './DarkModeSection';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

beforeEach(resetSiteEditorForTests);
afterEach(cleanup);

const shades = ['#eeeeee', '#dddddd', '#cccccc', '#bbbbbb', '#aaaaaa'];
const words = (id: string, hex: string): SiteNode => ({
  id,
  type: 'text',
  props: { text: `Words ${id}`, textStyle: 'small', color: { hex } },
});
const siteOf = (children: SiteNode[], theme?: Partial<SiteTheme>): Site => {
  const s = blankSite('Shop');
  return {
    ...s,
    theme: { ...s.theme, ...theme },
    sections: [
      {
        id: 's',
        pageId: s.pages[0]!.id,
        kind: 'hero',
        root: { id: 'r', type: 'section', props: {}, children },
      },
    ],
  };
};

const saved = vi.fn<(s: Site) => void>();
function Harness({ start }: { start: Site }) {
  const [site, setSite] = useState(start);
  const commit = (fn: (s: Site) => Site) => {
    const next = fn(site);
    saved(next);
    setSite(next);
  };
  return <ContrastCheck site={site} commit={commit} />;
}

describe('the contrast check', () => {
  it('says every pair passes', () => {
    render(<Harness start={siteOf([words('a', '#111111')])} />);
    expect(screen.getByRole('status').textContent).toBe('All Text Passes Contrast');
  });

  it('names the section and the words, and fixes that one alone', async () => {
    render(<Harness start={siteOf([words('a', '#eeeeee'), words('b', '#dddddd')])} />);
    expect(screen.getByRole('status').textContent).toContain('“Words a” in the Hero on Home');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Fix “Words a” in the Hero on Home' }),
    );
    const left = siteContrast(saved.mock.lastCall![0]);
    expect(left).toHaveLength(1);
    expect(left[0]!.places[0]!.words).toBe('Words b');
    // One left: Fix is enough.
    expect(screen.queryByRole('button', { name: 'Fix All' })).toBeNull();
  });

  it('shows the worst three of many and counts the rest, and Fix All fixes every one', async () => {
    render(<Harness start={siteOf(shades.map((hex, i) => words(`w${i}`, hex)))} />);
    expect(screen.getAllByRole('button', { name: /^Fix “/ })).toHaveLength(3);
    expect(screen.getByText('And 2 more colour pairs hard to read.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fix All' }));
    expect(await screen.findByText('All Text Passes Contrast')).toBeTruthy();
  });

  it('names a pair of the palette by its own name, with where it shows', () => {
    const site = siteOf([
      { id: 'm', type: 'text', props: { text: 'Open daily', color: { token: 'muted' } } },
    ]);
    render(<Harness start={{ ...site, theme: editColour(site.theme, 'muted', '#cccccc') }} />);
    expect(screen.getByRole('button', { name: 'Fix Muted Text on the Background' })).toBeTruthy();
    expect(screen.getByText('“Open daily” in the Hero on Home')).toBeTruthy();
  });

  it('says what it can’t fix, its Fix not offered', async () => {
    const site = siteOf([]);
    const locks: PaletteRole[] = ['muted', 'background', 'surface'];
    const theme = { ...editColour(site.theme, 'muted', '#cccccc'), locks };
    render(<Harness start={{ ...site, theme }} />);
    expect(await screen.findAllByText(/^No fix found\./)).toHaveLength(2);
    for (const name of ['Fix Muted Text on the Background', 'Fix All'])
      expect(screen.getByRole<HTMLButtonElement>('button', { name }).disabled, name).toBe(true);
  });
});

describe('Dark Mode for Visitors', () => {
  it('says what is hard to read in the dark, and opens Colours to fix it', () => {
    const site = siteOf([words('a', '#333333')], { darkMode: 'system' });
    render(<DarkModeSection site={site} setTheme={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toContain(
      '“Words a” in the Hero on Home in the dark is hard to read.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fix in Colours' }));
    expect(siteEditorState().styleView).toBe('colours');
  });

  it('previews what would be hard to read while it is off, with nothing to press', () => {
    setSiteEditor({ scheme: 'dark' });
    const site = siteOf([words('a', '#333333')]);
    render(<DarkModeSection site={site} setTheme={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toContain('once Follow System or Always is on');
    expect(screen.queryByRole('button', { name: 'Fix in Colours' })).toBeNull();
  });

  it('says all text passes in the dark', () => {
    render(<DarkModeSection site={siteOf([], { darkMode: 'always' })} setTheme={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toBe('All Text Passes Contrast in the Dark');
  });
});
