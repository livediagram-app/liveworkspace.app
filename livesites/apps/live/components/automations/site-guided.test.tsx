// @vitest-environment jsdom
// What makes livesites's gallery suggest (docs/specs/013-workspace/automations.md "Templates", "Which come first", "The
// screen"): every template opened in its window over the site's own kit, each of its questions asked with a control, what
// a site lacks and the way to it, what is guessed from the page, and Describe a Rule's examples against their templates.
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KINDS, SITE_TEMPLATES, TEMPLATE_CATEGORIES } from '@livesites/design/automations';
import { addPage, insertSection, type Site } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { offered, readItemDraft } from '@liveworkspace/automations/item';
import { forgetAutomations } from '@liveworkspace/automations-ui/use-automations';
import { siteEditorState } from '@/components/site/site-editor-store';
import { closeTimed, useTimedOpen, type TimedOpen } from '@/components/timed/timed-store';
import { SiteAutomationsScreen } from './SiteAutomationsScreen';
import { bookingButton, SITE_GUIDED } from './site-guided';
import { SiteItemContext } from './site-item';
import { DESCRIBE_EXAMPLES, openDrafted } from './site-kit';
import { sitePicture } from './site-picture-kinds';

const host = vi.hoisted(() => ({ site: null as Site | null, bar: vi.fn() }));
vi.mock('@/components/site/useSite', () => ({
  useSite: () => ({ site: host.site, canEdit: true, commit: () => {} }),
}));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/components/site/site-editor-store', async (original) => ({
  ...(await original<object>()),
  requestBarFlyout: host.bar,
}));

const PEOPLE = [
  { id: 'u1', name: 'Ana' },
  { id: 'u2', name: 'Ben' },
];
const ITEM = { tabs: [], people: PEOPLE, timeZone: 'UTC' };
const VIEW = {
  id: 's1',
  name: 'Shop',
  tabs: [],
  currentTabId: null,
  people: PEOPLE,
  shareCode: null,
  signedIn: true,
  openTab: () => {},
};
const withForm = (): Site => {
  const base = addPage(blankSite('Shop'), 'Visit').site;
  return insertSection(base, base.pages[0]!.id, buildSection('contact.split'));
};
const withButton = (text: string): Site => {
  const site = structuredClone(addPage(blankSite('Fair'), 'Visit').site);
  site.sections = [
    {
      id: 'sec',
      pageId: site.pages[0]!.id,
      kind: 'text',
      root: {
        id: 'root',
        type: 'section',
        props: {},
        children: [
          { id: 'words', type: 'text', props: { text: 'Join us in June' } },
          { id: 'btn', type: 'button', props: { text, href: 'https://tickets.example' } },
        ],
      },
    },
  ] as Site['sections'];
  return site;
};

let opened: TimedOpen | null;
function Opened() {
  opened = useTimedOpen(); // oxlint-disable-line react/globals -- a probe
  return null;
}
const posted: { url: string; body: unknown }[] = [];
const scope = { ownerId: 'u1', itemId: 's1', shareCode: null };
const openTemplate = async (id: string, onClose = vi.fn()) => {
  render(
    <SiteItemContext value={VIEW as never}>
      <SiteAutomationsScreen
        scope={scope as never}
        target={{ view: 'templates', start: id, alone: true }}
        onTarget={() => {}}
        onClose={onClose}
        signedIn
      />
      <Opened />
    </SiteItemContext>,
  );
  await act(async () => {});
  return onClose;
};

beforeEach(() => {
  forgetAutomations();
  posted.length = 0;
  host.site = withForm();
  host.bar.mockClear();
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('min-width'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      if (init?.method && init.method !== 'GET')
        posted.push({ url, body: init.body ? JSON.parse(init.body as string) : null });
      if (/\/automations$/.test(url) && init?.method === 'POST')
        return Response.json({
          rule: {
            ...(JSON.parse(init.body as string) as object),
            id: 'new',
            enabled: true,
            edited: { by: { name: 'Ana' }, at: 1 },
            stats: { lastRunAt: null, nextAt: null, runsThisWeek: 0, failuresInARow: 0 },
            attention: [],
          },
        });
      if (url.includes('/automations'))
        return Response.json({ rules: [], runsToday: 0, runsPerDay: 1000 });
      return Response.json({ webhooks: [], items: [], next: null, snapshots: [] });
    }),
  );
});
afterEach(() => {
  cleanup();
  closeTimed();
  vi.unstubAllGlobals();
});

describe('every template', () => {
  it.each(SITE_TEMPLATES.map((t) => [t.name, t] as const))(
    '%s opens with each question asked',
    async (_, t) => {
      await openTemplate(t.id);
      if (['holidays', 'sale', 'summer-hours'].includes(t.id)) {
        expect(opened).toMatchObject({ kind: 'form', name: t.name });
        return;
      }
      await screen.findByRole('dialog', { name: t.name });
      expect(screen.getByText(t.description)).toBeTruthy();
      expect((t.questions ?? []).length).toBeLessThanOrEqual(3);
      const box = screen.getByRole('dialog', { name: t.name });
      // Every question draws a control of its own, or the way to what it picks from.
      const asked = t.questions ?? [];
      if (asked.length)
        expect(
          box.querySelectorAll(
            'input, select, textarea, [aria-pressed], [data-template-need], [role=status]',
          ).length,
          t.id,
        ).toBeGreaterThanOrEqual(asked.length);
    },
    20_000,
  );

  it('is in a group with an icon, and its picture says every part in plain words', () => {
    for (const c of TEMPLATE_CATEGORIES) expect(SITE_GUIDED.groups[c.id], c.id).toBeTruthy();
    for (const t of SITE_TEMPLATES)
      for (const step of sitePicture(t.build(ITEM).body)) {
        expect(step.glyph, t.id).toBeTruthy();
        expect(step.label, `${t.id}: ${step.label}`).toMatch(/^[A-Z0-9][^_]*$/);
      }
  });

  it('asks for a yes in the picture only where the site itself would change', () => {
    const said = (id: string) =>
      sitePicture(SITE_TEMPLATES.find((t) => t.id === id)!.build(ITEM).body).map((s) => s.label);
    expect(said('update-from-plan')).toContain('Your Yes');
    for (const id of ['feedback-slack', 'job-done', 'share-news', 'welcome-editors'])
      expect(said(id), id).not.toContain('Your Yes');
  });

  it('draws each kind a site has in words of its own', () => {
    const plain = { ...SITE_TEMPLATES[0]!.build(ITEM).body, conditions: [], steps: [] };
    const last = (over: object) => sitePicture({ ...plain, ...over }).at(-1)!.label;
    for (const k of offered(KINDS.triggers))
      expect(last({ trigger: k.defaults() }), k.kind).not.toContain('_');
    for (const k of offered(KINDS.conditions))
      expect(last({ conditions: [k.defaults()] }), k.kind).not.toContain('_');
    for (const k of offered(KINDS.actions))
      expect(last({ steps: [k.defaults()] }), k.kind).not.toContain('_');
  });
});

describe('what the site lacks', () => {
  it('has a way to a form, the answers kept', async () => {
    host.site = withButton('Hello');
    const onClose = await openTemplate('enquiry-email');
    await screen.findByText('This site has no contact form yet');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Turn On' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Add a Form' }));
    expect(onClose).toHaveBeenCalled();
    expect(host.bar).toHaveBeenCalledWith('contact');
    expect(siteEditorState()).toBeTruthy();
  });

  it('has a way to connected content', async () => {
    await openTemplate('republish-content');
    await screen.findByText('This site shows nothing from your other apps yet');
    fireEvent.click(screen.getByRole('button', { name: 'Connect Content' }));
    expect(host.bar).toHaveBeenCalledWith('articles');
  });

  it('a follow-up goes by email in the words of an enquiry when there is no channel', async () => {
    await openTemplate('enquiry-slack');
    fireEvent.click(await screen.findByRole('button', { name: 'Use Email' }));
    fireEvent.click(screen.getByRole('button', { name: 'Turn On' }));
    await waitFor(() => expect(posted.length).toBeGreaterThan(0));
    expect(posted[0]!.body).toMatchObject({
      trigger: { kind: 'contact_answered' },
      steps: [{ kind: 'email', to: { owner: true } }],
    });
  });
});

describe('what the page already says', () => {
  it('starts Event Finished on the button that books', async () => {
    host.site = withButton('Book a Place');
    expect(bookingButton(host.site)).toMatchObject({ section: 'sec', node: 'btn' });
    await openTemplate('event-finished');
    expect(await screen.findByRole('button', { name: 'Pick Another' })).toBeTruthy();
    expect(screen.getByLabelText('It Becomes')).toBeTruthy();
    cleanup();
    host.site = withButton('Our Story');
    expect(bookingButton(host.site)).toBeNull();
    await openTemplate('event-finished');
    expect(await screen.findByText('Nothing Picked Yet')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Press It on the Page' })).toBeTruthy();
  });

  it('suggests by the kind of site', () => {
    const o = { on: new Set<string>(), offered: () => true };
    host.site!.settings.template = 'bakery';
    expect(renderHook(() => SITE_GUIDED.useSuggested(o)).result.current).toEqual({
      heading: 'Suggested for a Bakery',
      line: 'Picked for the kind of site this is.',
      ids: ['holidays', 'enquiry-email', 'update-from-plan'],
    });
    delete host.site!.settings.template;
    expect(renderHook(() => SITE_GUIDED.useSuggested(o)).result.current.heading).toBe(
      'A Good Start',
    );
  });
});

describe('Describe a Rule’s examples', () => {
  const example = (id: string) => SITE_TEMPLATES.find((t) => t.id === id)!.build(ITEM).body;

  it('are four of the templates, each building what its words ask', () => {
    expect(DESCRIBE_EXAMPLES.map((e) => [e.text, e.template])).toEqual([
      ['Say we’re closed over Christmas', 'holidays'],
      ['Email me each enquiry', 'enquiry-email'],
      ['Publish every Friday at five', 'publish-friday'],
      ['Remind me if nobody replies in 2 days', 'enquiry-follow'],
    ]);
    expect(example('publish-friday').trigger).toMatchObject({ days: [5], at: '17:00' });
    expect(example('enquiry-email')).toMatchObject({
      trigger: { kind: 'contact_answered' },
      steps: [{ kind: 'email', to: { owner: true } }],
    });
    expect(example('enquiry-follow').steps[0]).toEqual({ kind: 'wait', hours: 48 });
    expect(example('enquiry-follow').conditions).toEqual([{ kind: 'not_replied' }]);
  });

  it('read the same from a model’s reply as from their templates', () => {
    for (const e of DESCRIBE_EXAMPLES) {
      const made = example(e.template);
      const draft = readItemDraft(
        { outcome: 'rule', rule: structuredClone(made) as never },
        { prompt: e.text, timeZone: 'UTC', rules: [] },
        KINDS,
        { tabs: [] },
      );
      expect(draft, e.text).toMatchObject({ body: made });
    }
  });

  it('the closure opens with the page in it', () => {
    render(<Opened />);
    act(() => expect(openDrafted(example('holidays'))).toBe(true));
    expect(opened).toMatchObject({ kind: 'form', form: 'holidays' });
    expect(openDrafted(example('publish-friday'))).toBe(false);
  });
});
