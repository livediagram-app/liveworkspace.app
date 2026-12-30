import { beforeEach, describe, expect, it, vi } from 'vitest';

type CreateSiteItem = typeof import('@/lib/api-client').apiCreateSite;
const api = vi.hoisted(() => ({ apiCreateSite: vi.fn<CreateSiteItem>() }));
vi.mock('@/lib/api-client', () => api);

import { UNTITLED_SITE_NAME } from '@livesites/templates';
import { createSiteInPlace, createInPlaceOf } from './create-in-place';

const ORIGIN = 'https://live.test';
const HOME = { kind: 'explorer', node: { kind: 'home' } } as const;

describe('createInPlaceOf', () => {
  it('takes the wizard href’s place and template first', () => {
    expect(createInPlaceOf('/new?folder=f1&template=wireframe-portfolio', ORIGIN, HOME)).toEqual({
      folderId: 'f1',
      teamId: null,
      templateKind: 'wireframe-portfolio',
      // The fork's kind makes its closest site (section-library.md "The fork's template kinds").
      site: { template: 'architect', name: 'Quarry & Lane' },
    });
    expect(createInPlaceOf('/new?template=saas', ORIGIN, HOME).site).toEqual({
      template: 'saas',
      name: 'Shiftwell',
    });
    expect(createInPlaceOf('/new?team=t1', ORIGIN, HOME)).toEqual({
      folderId: undefined,
      teamId: 't1',
      templateKind: null,
    });
  });

  it('fills in the place the frame shows when the href names none', () => {
    expect(
      createInPlaceOf('/new', ORIGIN, { kind: 'explorer', node: { kind: 'folder', id: 'f2' } }),
    ).toEqual({ folderId: 'f2', teamId: null, templateKind: null });
    expect(
      createInPlaceOf('/new?blank=1', ORIGIN, {
        kind: 'explorer',
        node: { kind: 'team', id: 't2' },
      }),
    ).toEqual({ folderId: null, teamId: 't2', templateKind: 'blank', site: { blank: true } });
    expect(createInPlaceOf('/new?q=roadmap', ORIGIN, HOME)).toEqual({
      folderId: undefined,
      teamId: null,
      templateKind: null,
    });
  });
});

describe('createSiteInPlace', () => {
  beforeEach(() => {
    api.apiCreateSite.mockReset();
    api.apiCreateSite.mockResolvedValue({} as never);
  });

  it('makes a tab with an empty wireframe page and no site, which opens on Start a Site, in the asked folder', async () => {
    const id = await createSiteInPlace('user_1', {
      folderId: 'f1',
      teamId: null,
      templateKind: null,
    });

    const [owner, made] = api.apiCreateSite.mock.calls[0]!;
    expect(owner).toBe('user_1');
    expect(made).toMatchObject({ id, name: UNTITLED_SITE_NAME, folderId: 'f1', teamId: null });
    expect(made.tabs).toHaveLength(1);
    // The fork's own start is decided (new-site-route.md "What /new makes"): Start a Site asks instead.
    expect(made.tabs?.[0]?.templateChosen).toBe(true);
    expect(made.tabs?.[0]?.elements).toEqual([]);
    expect(made.tabs?.[0]?.site).toBeUndefined();
  });

  it('makes the asked template as /new makes it: a fork kind lands on its site, never a wireframe tab', async () => {
    await createSiteInPlace(
      'user_1',
      createInPlaceOf('/new?template=wireframe-website', ORIGIN, HOME),
    );

    const [, made] = api.apiCreateSite.mock.calls[0]!;
    expect(made.name).toBe('Shiftwell');
    expect(made.tabs).toHaveLength(1);
    expect(made.tabs?.[0]?.site?.settings.template).toBe('saas');
    expect(made.tabs?.[0]?.elements).toEqual([]);
    expect(made.intent).toBeDefined();
  });

  it('makes a blank kind the Blank Site', async () => {
    await createSiteInPlace(
      'user_1',
      createInPlaceOf('/new?template=blank-wireframe-browser', ORIGIN, HOME),
    );

    const [, made] = api.apiCreateSite.mock.calls[0]!;
    expect(made.name).toBe(UNTITLED_SITE_NAME);
    expect(made.tabs?.[0]?.site?.pages).toHaveLength(1);
    expect(made.tabs?.[0]?.elements).toEqual([]);
  });

  it('lets a refused create through to the caller', async () => {
    const refused = new Error('403');
    api.apiCreateSite.mockImplementation(async () => {
      throw refused;
    });

    const made = createSiteInPlace('user_1', {
      folderId: undefined,
      teamId: null,
      templateKind: null,
    }).catch((err: unknown) => err);

    expect(await made).toBe(refused);
  });
});
