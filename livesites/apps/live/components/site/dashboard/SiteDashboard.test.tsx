// @vitest-environment jsdom
// The dashboard as a person meets it (docs/specs/040-publishing/site-dashboard.md): its order, its buttons, its all clear and
// its empty states.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, type Site } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import type { PublishStatus } from '@livesites/api-schema/publish';
import type { SiteAnswers, SiteVisits } from '@livesites/api-schema/site-visits';
import {
  acceptStatus,
  bindPublishSite,
  getPublishState,
  resetPublishStore,
} from '@/components/publish/publish-store';
import { liveStatus } from '@/components/publish/publish-testing';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';
import { setDashboardForTests } from './dashboard-store';
import { DashboardNav } from './DashboardNav';
import { SiteDashboard } from './SiteDashboard';

const ctx = { site: null as Site | null, canEdit: true, commit: vi.fn() };
const glide = vi.fn();
vi.mock('../useSite', () => ({ useSite: () => ctx }));
vi.mock('../useGlideToSection', () => ({ useGlideToSection: () => glide }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('../start/template-preview', () => ({ TopOfPage: () => <div data-picture="" /> }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({
    siteId: 's1',
    siteName: 'Shop',
    selfParticipant: { id: 'u1' },
    tabs: [{ site: ctx.site }],
  }),
}));
vi.mock('@/components/publish/pictures/SocialPictureWindow', () => ({
  SocialPictureWindow: () => <div role="dialog" aria-label="Social Picture" />,
}));

const VISITS: SiteVisits = {
  today: '2027-01-10',
  since: '2026-10-12',
  days: [{ day: '2027-01-09', views: 30, visits: 12 }],
  pages: [
    {
      page: '/visit',
      views7: 20,
      views30: 30,
      visits7: 8,
      visits30: 12,
      from: [{ name: 'news.example', visits: 9 }],
    },
  ],
  from: [{ name: 'news.example', visits: 9 }],
};
const none: SiteVisits = { ...VISITS, since: null, days: [], pages: [], from: [] };
let server: { visits: SiteVisits | number; answers: SiteAnswers };
const calls: string[] = [];

/** A site with nothing wrong. */
function fine(): Site {
  const s = addPage(blankSite('Shop'), 'Visit').site;
  s.settings.socialImage = 'https://img.example/card.jpg';
  s.sections = [];
  return s;
}
async function show(status: PublishStatus | null) {
  act(() => {
    bindPublishSite('s1', { ownerId: 'u1', shareCode: null });
    if (status) acceptStatus('s1', status);
  });
  const out = render(
    <>
      <DashboardNav />
      <SiteDashboard />
    </>,
  );
  await act(async () => {});
  return out;
}
const card = (part: string) => within(document.getElementById(`site-dashboard-${part}`)!);

beforeEach(() => {
  resetPublishStore();
  resetSiteEditorForTests();
  setDashboardForTests(null);
  vi.clearAllMocks();
  calls.length = 0;
  ctx.site = fine();
  server = { visits: VISITS, answers: { forms: [] } };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      calls.push(`${init?.method ?? 'GET'} ${url.split('/publish')[1]}`);
      if (url.endsWith('/visits'))
        return typeof server.visits === 'number'
          ? Response.json({ error: 'publish_failed', message: '' }, { status: server.visits })
          : Response.json(server.visits);
      if (url.endsWith('/answers')) return Response.json(server.answers);
      if (url.endsWith('/seen')) return new Response(null, { status: 204 });
      if (url.endsWith('/dead-links')) return Response.json({ links: [], checkedAt: 1 });
      return Response.json(liveStatus({ changes: 0 }));
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the dashboard', () => {
  it('is in order, its headings too, with its jump links beside it', async () => {
    const { container } = await show(liveStatus({ changes: 0 }));
    expect(
      [...container.querySelectorAll('[data-dash-card]')].map((e) =>
        e.getAttribute('data-dash-card'),
      ),
    ).toEqual(['publishing', 'needs', 'visits', 'from', 'pages']);
    const levels = [...container.querySelectorAll('h2,h3,h4,h5')].map((h) => Number(h.tagName[1]));
    levels.forEach((l, i) => expect(l - (levels[i - 1] ?? 1)).toBeLessThanOrEqual(1));
    const links = within(screen.getByRole('navigation', { name: 'Dashboard' })).getAllByRole(
      'link',
    );
    expect(links.map((l) => l.textContent)).toEqual([
      'PublishingLive',
      'Needs YouNone',
      'Visits12',
      'Pages2',
      'Came From',
    ]);
    const needs = document.getElementById('site-dashboard-needs')!;
    needs.scrollIntoView = vi.fn();
    fireEvent.click(links[1]!);
    expect(needs.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(needs);
  });

  it('says what is waiting, and publishes it from there', async () => {
    const changed = [
      {
        kind: 'page' as const,
        pageId: ctx.site!.pages[1]!.id,
        title: 'Visit',
        change: 'edited' as const,
      },
      { kind: 'theme' as const, parts: ['colours' as const] },
      { kind: 'header' as const },
      { kind: 'footer' as const },
    ];
    await show(liveStatus({ changes: 4, changed }));
    const live = card('publishing');
    expect(live.getByRole('heading', { name: '4 changes are waiting' })).toBeTruthy();
    expect(live.getByText('Page edited')).toBeTruthy();
    expect(live.getByText('Colours changed')).toBeTruthy();
    expect(live.getByText('And 1 more change')).toBeTruthy();
    fireEvent.click(live.getByRole('button', { name: 'Publish 4 Changes' }));
    await waitFor(() => expect(calls).toContain('POST '));
  });

  it('opens the published site so the host can tell it came from here', async () => {
    await show(liveStatus({ changes: 0 }));
    for (const a of screen.getAllByRole('link', { name: 'Open Site' }))
      expect(a.getAttribute('rel')).toBe('noopener');
  });

  it('shows the visits, where they came from and each page’s own', async () => {
    await show(liveStatus({ changes: 0 }));
    expect(card('visits').getByText('Last 7 Days').nextSibling!.textContent).toBe('12');
    expect(card('from').getByText('news.example')).toBeTruthy();
    expect(card('from').getByText('Typed In or Unknown')).toBeTruthy();
    const pages = card('pages');
    const [first] = pages.getAllByRole('button', { expanded: false });
    expect(first!.textContent).toContain('Visit');
    fireEvent.click(first!);
    const own = pages.getByRole('region', { name: 'Visit’s numbers' });
    expect(own.textContent).toContain('20 views');
    expect(own.textContent).toContain('12 visits began here');
    setSiteEditor({ view: 'dashboard' });
    fireEvent.click(within(own).getByRole('button', { name: 'Open Page' }));
    expect(siteEditorState()).toMatchObject({ view: 'pages', pageId: ctx.site!.pages[1]!.id });
  });

  it('reads a day out with the arrows', async () => {
    await show(liveStatus({ changes: 0 }));
    const line = screen.getByRole('group', { name: 'Visits on each of the last 30 days' });
    fireEvent.keyDown(line, { key: 'End' });
    fireEvent.keyDown(line, { key: 'ArrowLeft' });
    expect(screen.getByText('9 January: 12 visits, 30 views')).toBeTruthy();
    fireEvent.keyDown(line, { key: 'Escape' });
    expect(screen.queryByText('9 January: 12 visits, 30 views')).toBeNull();
  });
});

describe('Needs You', () => {
  it('is a designed all clear when nothing does', async () => {
    const { container } = await show(liveStatus({ changes: 0 }));
    const clear = container.querySelector('[data-all-clear]')!;
    expect(clear.textContent).toContain('Nothing needs you');
    // A calm row: the top card above already has the picture, the link and its buttons.
    expect(clear.querySelector('[data-picture], button, a')).toBeNull();
  });

  it('calls nothing clear that a guest’s dashboard never looked at', async () => {
    const { container } = await show(
      liveStatus({ changes: 0, can: { publish: false, manage: false, signedIn: false } }),
    );
    const clear = container.querySelector('[data-all-clear]')!;
    expect(clear.textContent).toContain('Sign in to check its links and see new answers.');
    expect(clear.textContent).not.toContain('every link works');
    expect(clear.textContent).not.toContain('every answer has been seen');
  });

  it('leaves room above a jumped-to card for the corner card, and pictures the site on a phone', async () => {
    const { container } = await show(liveStatus({ changes: 0 }));
    for (const c of container.querySelectorAll('[data-dash-card]'))
      expect(c.className).toContain('scroll-mt-[76px]');
    const picture = card('publishing').getAllByText(
      (_, e) => e?.hasAttribute('data-picture') === true,
    )[0]!;
    expect(picture.closest('.phone\\:hidden')).toBeNull();
  });

  it('opens the Social Picture window for a site with none', async () => {
    delete ctx.site!.settings.socialImage;
    await show(liveStatus({ changes: 0 }));
    fireEvent.click(screen.getByRole('button', { name: 'Choose Picture: No social picture' }));
    expect(screen.getByRole('dialog', { name: 'Social Picture' })).toBeTruthy();
  });

  it('opens the settings of a page with no title', async () => {
    ctx.site!.pages[1]!.title = '';
    await show(liveStatus({ changes: 0 }));
    fireEvent.click(screen.getByRole('button', { name: /^Name Page/ }));
    expect(await screen.findByRole('dialog', { name: 'Untitled Page Settings' })).toBeTruthy();
  });

  it('goes back to the page to show a broken link, selected', async () => {
    const pageId = ctx.site!.pages[1]!.id;
    ctx.site!.sections = [
      {
        id: 'sec',
        pageId,
        kind: 'custom',
        root: {
          id: 'root',
          type: 'box',
          props: {},
          children: [
            {
              id: 'n1',
              type: 'link',
              props: { text: 'x', link: { kind: 'page', pageId: 'gone' } },
            },
          ],
        },
      },
    ] as unknown as Site['sections'];
    await show(liveStatus({ changes: 0 }));
    setSiteEditor({ view: 'dashboard' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Show Me: A link on Visit no longer works' }),
    );
    expect(siteEditorState()).toMatchObject({
      view: 'pages',
      pageId,
      selection: { sectionId: 'sec', nodeId: 'n1' },
    });
    expect(glide).toHaveBeenCalledWith('sec');
  });

  it('opens the plan new answers are in, and marks a contact form’s seen where they can’t be read', async () => {
    server.answers = {
      forms: [
        {
          sectionId: 'f',
          kind: 'form',
          name: 'Order Form',
          route: '/',
          total: 9,
          unseen: 2,
          planId: 'p1',
        },
        { sectionId: 'e', kind: 'contact', name: '', route: '/', total: 5, unseen: 1 },
      ],
    };
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    await show(liveStatus({ changes: 0 }));
    fireEvent.click(await screen.findByRole('button', { name: /^Open Plan/ }));
    expect(opened.mock.calls[0]![0]).toMatch(/\/project\/p1$/);
    fireEvent.click(screen.getByRole('button', { name: /^Mark as Seen/ }));
    await waitFor(() => expect(screen.queryByText(/^Contact Form, /)).toBeNull());
    expect(calls.filter((c) => c === 'POST /answers/seen')).toHaveLength(1);
  });
});

describe('the top card', () => {
  it('has the address as a marked link, with Copy and Open as named icons beside it', async () => {
    await show(liveStatus({ changes: 0 }));
    const top = card('publishing');
    const link = top.getByRole('link', { name: 'livesites.app/live/harbour-and-hearth' });
    expect(link.getAttribute('href')).toContain('?ls-look=');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(top.getByRole('button', { name: 'Copy Link' }).textContent).toBe('');
    const open = top.getByRole('link', { name: 'Open Site' });
    expect(open.textContent).toBe('');
    expect(open.getAttribute('href')).toContain('?ls-look=');
    expect(link.parentElement!.contains(open)).toBe(true);
  });

  it('lists speed as rows, with how it is worked out behind Estimated', async () => {
    const speed = {
      route: '/',
      title: 'Home',
      bytes: 74_000,
      imageCount: 0,
      imageBytesPhone: 0,
      lcpMs: 600,
      cls: 0,
      inpMs: 44,
      ratings: { lcp: 'good', cls: 'good', inp: 'good' } as const,
      fixes: [],
    };
    const liveBuild = {
      id: 'b1',
      at: Date.now(),
      by: 'Dee',
      kind: 'publish' as const,
      ofBuild: null,
      pages: 2,
      bytes: 1,
      kept: true,
      speed: [speed],
    };
    await show(liveStatus({ changes: 0, liveBuild }));
    const top = card('publishing');
    expect(document.querySelectorAll('#site-dashboard-publishing [data-speed-row]')).toHaveLength(
      3,
    );
    const how = top.getByRole('button', { name: 'Estimated' });
    const words = document.getElementById(how.getAttribute('aria-describedby')!)!;
    expect(words.textContent).toContain('4G connection');
  });

  it('says what a first publish sends, at the address from the site’s own name', async () => {
    delete ctx.site!.settings.socialImage;
    ctx.site!.settings.name = 'Harbour & Hearth';
    server.visits = none;
    await show(
      liveStatus({ state: 'never', address: null, changes: null, suggestion: 'untitled-site' }),
    );
    const top = card('publishing');
    expect(top.getByRole('heading', { name: 'What Gets Published' })).toBeTruthy();
    expect(top.getByText('2 pages')).toBeTruthy();
    expect(top.getByText('1 thing worth a look')).toBeTruthy();
    expect(top.getByText('It doesn’t stop the publish')).toBeTruthy();
    expect(document.querySelector('[data-dash-address]')!.textContent).toContain(
      '/harbour-and-hearth',
    );
    const nav = screen.getByRole('navigation', { name: 'Dashboard' });
    expect(within(nav).getByRole('link', { name: 'Visits' }).textContent).toBe('Visits');
  });
});

describe('arriving', () => {
  it('draws everything under the top card at once, when the reads have answered', async () => {
    let answer!: () => void;
    const held = new Promise<void>((done) => (answer = done));
    const real = fetch;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      if ((input instanceof Request ? input.url : input.toString()).endsWith('/dead-links'))
        await held;
      return real(input, init);
    });
    const { container } = await show(liveStatus({ changes: 0 }));
    const cards = () =>
      [...container.querySelectorAll('[data-dash-card]')].map((e) =>
        e.getAttribute('data-dash-card'),
      );
    expect(cards()).toEqual(['publishing']);
    await act(async () => answer());
    await waitFor(() => expect(cards()).toHaveLength(5));
  });

  it('names each page’s views in words, and tags one with something to fix', async () => {
    ctx.site!.pages[1]!.title = '';
    await show(liveStatus({ changes: 0 }));
    const views = [...document.querySelectorAll('[data-dash-views]')].map((e) => e.textContent);
    expect(views).toContain('30 views');
    expect(document.querySelector('[data-dash-fix]')!.textContent).toBe('1 to Fix');
  });

  it('marks the part jumped to in the jump list', async () => {
    await show(liveStatus({ changes: 0 }));
    const nav = within(screen.getByRole('navigation', { name: 'Dashboard' }));
    document.getElementById('site-dashboard-pages')!.scrollIntoView = vi.fn();
    const pages = nav.getByRole('link', { name: /^Pages/ });
    fireEvent.click(pages);
    expect(pages.getAttribute('aria-current')).toBe('location');
    expect(nav.getAllByRole('link').filter((l) => l.hasAttribute('aria-current'))).toHaveLength(1);
  });
});

describe('with nothing to show', () => {
  const visits = () => document.getElementById('site-dashboard-visits')!;
  it('says visits start once it is published', async () => {
    server.visits = none;
    await show(liveStatus({ state: 'never', address: null, changes: null }));
    expect(screen.getByRole('heading', { name: 'Put Shop on the web' })).toBeTruthy();
    expect(visits().textContent).toContain('Visits start when you publish');
    fireEvent.click(card('publishing').getByRole('button', { name: 'Publish' }));
    // The panel chooses its address first.
    expect(getPublishState().open).toBe(true);
  });
  it('says no visits yet, with the address to share', async () => {
    server.visits = none;
    await show(liveStatus({ changes: 0 }));
    expect(visits().textContent).toContain('No visits yet');
    expect(visits().querySelector('[data-empty-state]')).toBeTruthy();
  });
  it('offers to try again when they could not be read', async () => {
    server.visits = 500;
    await show(liveStatus({ changes: 0 }));
    expect(visits().textContent).toContain('Visits didn’t load');
    server.visits = VISITS;
    fireEvent.click(card('visits').getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(card('from').getByText('news.example')).toBeTruthy());
  });
  it('asks a guest to sign in, and asks the server for nothing', async () => {
    await show(liveStatus({ can: { publish: false, manage: false, signedIn: false } }));
    expect(visits().textContent).toContain('Sign in to see visits');
    expect(calls.filter((c) => c.startsWith('GET /'))).toEqual([]);
  });
});
