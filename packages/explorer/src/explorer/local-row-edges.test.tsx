// An Offline row's edges (one-explorer.md "An Offline row's edges", Work Tracker 2195): no border of its own at rest,
// one hover tint over the whole row, one focus outline round the whole row, and no ring on the row an editor's door
// came from, whose hovered link once covered the ring's left and left the rest round the buttons.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { APPS, type App } from '@liveworkspace/index-client';
import { createFakeIndex } from '../test/fakeClient';
import type { ThisBrowserItem } from '../this-browser';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

const items = (extra: Partial<ThisBrowserItem>): ThisBrowserItem[] =>
  APPS.map((app, i) => ({
    id: app,
    title: `File of ${app}`,
    createdAt: 1,
    updatedAt: 100 - i,
    lastOpenedAt: null,
    trashedAt: null,
    ...extra,
  }));

function page(view: ExplorerView, extra: Partial<ThisBrowserItem> = {}) {
  render(
    <Explorer
      app="livediagram"
      client={createFakeIndex().client}
      view={view}
      onNavigate={() => {}}
      itemHref={(item) => `/open/${item.id}`}
      onCreate={() => {}}
      viewerId="user_me"
      heroHidden
      thisBrowser={{
        items: items(extra),
        itemHref: (item) => `/open/${item.id}`,
        appOf: (item) => item.id as App,
        remove: () => {},
      }}
    />,
  );
}

const rowOf = async (app: App) =>
  (await screen.findByText(`File of ${app}`)).closest<HTMLElement>('[data-this-browser-row]')!;

const PLACES: [string, ExplorerView, Partial<ThisBrowserItem>][] = [
  ['Offline', { kind: 'offline' }, {}],
  ['its Trash', { kind: 'trash', offline: true }, { trashedAt: Date.now() }],
  ['its Archive', { kind: 'archived', offline: true }, { archivedAt: 50 }],
];

describe.each(PLACES)('a row in %s', (_place, view, extra) => {
  it.each(APPS)('of %s wears its hover and focus on the whole row, its link none', async (app) => {
    page(view, extra);
    const row = await rowOf(app);
    const classes = row.className.split(/\s+/);
    // At rest: no border, ring or shadow of its own.
    expect(classes.filter((c) => /^(border|ring|shadow|outline)/.test(c))).toEqual([]);
    expect(classes).toContain('hover:bg-slate-50');
    expect(classes).toContain('has-[[data-row-open]:focus-visible]:outline-2');
    const open = row.querySelector('[data-row-open]')!;
    expect(open.className).not.toMatch(/hover:bg-|focus-visible:outline-2/);
  });

  it.each(APPS)('of %s shows that app’s logo alone, the pill saying Offline', async (app) => {
    page(view, extra);
    const row = await rowOf(app);
    const logo = row.querySelector(`[data-local-preview="${app}"]`)!;
    expect(logo.querySelectorAll('svg')).toHaveLength(1);
    expect(logo.querySelector('img')).toBeNull();
    expect(row.querySelector('[data-offline-mark]')).toBeNull();
    expect(row.querySelector('[data-this-browser]')?.textContent).toContain('Offline');
  });
});

it('gives an Offline row an editor’s door came from a wash, never a ring', () => {
  const css = readFileSync(join(__dirname, '../../explorer.css'), 'utf8');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) =>
    selector!.includes('[data-this-browser-row][data-arrived]'),
  );
  expect(rules).toHaveLength(2);
  for (const [, , body] of rules) {
    expect(body).toContain('background-color');
    expect(body).not.toMatch(/box-shadow|outline|border/);
  }
});
