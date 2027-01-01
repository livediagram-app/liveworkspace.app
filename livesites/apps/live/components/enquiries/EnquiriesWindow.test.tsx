// @vitest-environment jsdom
// docs/specs/040-publishing/enquiries.md "Enquiries, the window": the list and its filters, one enquiry and what can be
// done with it, Send On, every empty and failed state, and the phone's one at a time.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  EnquiriesAnswer,
  Enquiry,
  EnquiryRow,
  FormState,
} from '@livesites/api-schema/enquiries';
import { blankSite, buildSection } from '@livesites/templates/site';
import { insertSection, type Site } from '@livesites/design/site';
import { resetSiteEditorForTests, siteEditorState } from '../site/site-editor-store';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  one: vi.fn(),
  replied: vi.fn(),
  remove: vi.fn(),
  sendOn: vi.fn(),
  csv: vi.fn(),
  forms: vi.fn(),
}));
vi.mock('./enquiries-client', async (original) => ({
  ...(await original<typeof import('./enquiries-client')>()),
  enquiriesApi: api,
}));
const save = vi.hoisted(() => vi.fn());
vi.mock('@liveworkspace/ui/download-blob', () => ({ downloadBlob: save }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('../site/useGlideToSection', () => ({ useGlideToSection: () => vi.fn() }));
const ctx = vi.hoisted(() => ({ site: null as unknown }));
vi.mock('../site/useSite', () => ({ useSite: () => ctx }));

const { EnquiriesWindow } = await import('./EnquiriesWindow');
const { resetEnquiriesForTest } = await import('./enquiries-store');

const contact = buildSection('contact.split');
const blank = blankSite('Bakery');
const withForm: Site = insertSection(blank, blank.pages[0]!.id, contact);

const row = (id: string, over: Partial<EnquiryRow> = {}): EnquiryRow => ({
  id,
  section: 's1',
  page: 'Order',
  at: Date.now() - 60_000,
  who: `Visitor ${id}`,
  email: `${id}@example.com`,
  start: `Hello from ${id}`,
  state: 'sent',
  reason: null,
  repliedAt: null,
  deleteAfter: new Date('2027-03-08T12:00:00').getTime(),
  ...over,
});
const whole = (r: EnquiryRow, over: Partial<Enquiry> = {}): Enquiry => ({
  ...r,
  answers: [
    { id: 'f1', label: 'Your Name', kind: 'text', value: r.who },
    { id: 'f2', label: 'Message', kind: 'textarea', value: `${r.start}\nin full` },
    { id: 'f3', label: 'Phone', kind: 'text', value: '' },
  ],
  places: [
    { key: 'email:owner', label: 'The Owner’s Email', state: 'sent', at: r.at },
    ...(r.state === 'unsent'
      ? [
          {
            key: 'card:p1',
            label: 'Orders',
            state: 'failed' as const,
            reason: 'The plan is in the Trash',
            at: r.at,
          },
        ]
      : []),
  ],
  ...over,
});
const FORM: FormState = {
  section: 's1',
  page: 'Order',
  rule: 'r1',
  moved: false,
  sends: true,
  places: [
    { key: 'email:owner', label: 'The Owner’s Email', kind: 'email' },
    { key: 'card:p1', label: 'Orders', kind: 'answer_card' },
  ],
  unsent: 0,
  total: 0,
};
const answer = (rows: EnquiryRow[], over: Partial<EnquiriesAnswer> = {}): EnquiriesAnswer => ({
  rows,
  next: null,
  counts: {
    all: rows.length,
    unsent: rows.filter((r) => r.state === 'unsent').length,
    unreplied: rows.filter((r) => r.repliedAt === null).length,
  },
  forms: rows.length ? [{ section: 's1', page: 'Order' }] : [],
  ...over,
});

let wide = true;
const WHO = { siteId: 'site-1', ownerId: 'u1', shareCode: null };
let rows: EnquiryRow[] = [];
const onClose = vi.fn();
async function open(
  given: EnquiryRow[],
  start: Parameters<typeof EnquiriesWindow>[0]['start'] = {},
  forms: FormState[] = [{ ...FORM, unsent: given.filter((r) => r.state === 'unsent').length }],
) {
  rows = given;
  api.forms.mockResolvedValue({ forms, ownerEmail: null });
  render(<EnquiriesWindow who={WHO} start={start} onClose={onClose} />);
  await act(async () => {});
  await waitFor(() => expect(screen.queryByLabelText('Loading enquiries')).toBeNull());
}
const listed = () =>
  [...document.querySelectorAll<HTMLElement>('[data-enquiry]')].map((b) => b.dataset['enquiry']);
const press = async (name: string | RegExp) => {
  fireEvent.click(await screen.findByRole('button', { name }));
  await act(async () => {});
};
const more = async (name: RegExp | string) => {
  await press(/^More for/);
  fireEvent.click(await screen.findByRole('menuitem', { name }));
  await act(async () => {});
};

beforeEach(() => {
  wide = true;
  ctx.site = withForm;
  resetEnquiriesForTest();
  resetSiteEditorForTests();
  onClose.mockReset();
  save.mockReset();
  for (const f of Object.values(api)) f.mockReset();
  // The server's own filter, over what the test holds.
  api.list.mockImplementation(
    async (_who: unknown, q: { filter: string; q?: string; form?: string }) =>
      answer(
        rows.filter(
          (r) =>
            (q.filter !== 'unsent' || r.state === 'unsent') &&
            (q.filter !== 'unreplied' || r.repliedAt === null) &&
            (!q.form || r.section === q.form) &&
            (!q.q || `${r.who} ${r.start}`.includes(q.q)),
        ),
        {
          counts: {
            all: rows.length,
            unsent: rows.filter((r) => r.state === 'unsent').length,
            unreplied: rows.filter((r) => r.repliedAt === null).length,
          },
        },
      ),
  );
  api.one.mockImplementation(async (_who: unknown, id: string) =>
    whole(rows.find((r) => r.id === id)!),
  );
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('min-width') ? wide : false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the list', () => {
  it('says who, what, where and how each stands, the first one open beside it', async () => {
    await open([
      row('ana', { state: 'unsent', reason: 'failed' }),
      row('ben'),
      row('cat', { repliedAt: 5 }),
    ]);
    expect(listed()).toEqual(['ana', 'ben', 'cat']);
    expect(
      [...document.querySelectorAll('ul [data-enquiry-pill]')].map((p) => p.textContent),
    ).toEqual(['Not Sent', 'Sent', 'Replied']);
    expect(await screen.findByText('Your Name')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Visitor ana' })).toBeTruthy();
    expect(
      screen.getByText(
        'Sent answers are deleted after 30 days, unsent ones after 90. Only people who can edit the whole site see them.',
      ),
    ).toBeTruthy();
  });

  it('filters by what wasn’t sent and what has no reply', async () => {
    await open([row('ana', { state: 'unsent' }), row('ben'), row('cat', { repliedAt: 5 })]);
    fireEvent.click(screen.getByRole('radio', { name: 'Not Sent' }));
    await waitFor(() => expect(listed()).toEqual(['ana']));
    fireEvent.click(screen.getByRole('radio', { name: 'Not Replied' }));
    await waitFor(() => expect(listed()).toEqual(['ana', 'ben']));
  });

  it('offers each form once there are two', async () => {
    api.list.mockResolvedValue(
      answer([row('ana')], {
        forms: [
          { section: 's1', page: 'Order' },
          { section: 's2', page: 'Weddings' },
        ],
      }),
    );
    await open([row('ana')]);
    fireEvent.change(screen.getByRole('combobox', { name: 'Form' }), { target: { value: 's2' } });
    await waitFor(() =>
      expect(api.list).toHaveBeenLastCalledWith(
        WHO,
        expect.objectContaining({ form: 's2' }),
        expect.anything(),
      ),
    );
  });

  it('brings the next page under the first, and says when it couldn’t', async () => {
    api.list.mockResolvedValueOnce(answer([row('ana')], { next: '9_ana' }));
    await open([row('ana')]);
    api.list.mockRejectedValueOnce(new Error('offline'));
    await press('Show More');
    api.list.mockResolvedValueOnce(answer([row('ana'), row('zed')]));
    await press('Couldn’t Load More. Try Again');
    await waitFor(() => expect(listed()).toEqual(['ana', 'zed']));
    expect(screen.queryByRole('button', { name: 'Show More' })).toBeNull();
  });

  it('downloads them all', async () => {
    const blob = new Blob(['a']);
    api.csv.mockResolvedValue(blob);
    await open([row('ana')]);
    await press('Download as CSV');
    expect(save).toHaveBeenCalledWith(blob, 'enquiries.csv');
  });
});

describe('with nothing to show', () => {
  it('has none yet, and shows the form', async () => {
    await open([]);
    expect(screen.getByText('No Enquiries Yet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Download as CSV' })).toBeNull();
    await press('Show the Form');
    expect(onClose).toHaveBeenCalled();
    expect(siteEditorState().selection).toEqual({ sectionId: contact.id });
  });
  it('a site with no form says how to have one', async () => {
    ctx.site = blank;
    await open([], {}, []);
    expect(screen.getByText(/^Add a Contact section/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Show the Form' })).toBeNull();
  });
  it('every one was sent', async () => {
    await open([row('ana'), row('ben')], { filter: 'unsent' });
    expect(screen.getByText('Every Enquiry Was Sent')).toBeTruthy();
    await press('See All 2');
    await waitFor(() => expect(listed()).toEqual(['ana', 'ben']));
  });
  it('none match the search', async () => {
    await open([row('ana')]);
    fireEvent.change(screen.getByLabelText('Search enquiries'), { target: { value: 'hampers' } });
    expect(await screen.findByText('No Enquiry Matches “hampers”')).toBeTruthy();
    const clears = screen.getAllByRole('button', { name: 'Clear Search' });
    fireEvent.click(clears.at(-1)!);
    await waitFor(() => expect(listed()).toEqual(['ana']));
  });
  it('couldn’t be opened: they are safe, and it tries again', async () => {
    api.list.mockRejectedValueOnce(new Error('offline'));
    await open([row('ana')]);
    expect(await screen.findByText('Couldn’t Open Enquiries')).toBeTruthy();
    expect(screen.getByText('They are safe.')).toBeTruthy();
    await press('Try Again');
    await waitFor(() => expect(listed()).toEqual(['ana']));
  });
});

describe('one enquiry', () => {
  it('has every answer under its question, where it went, and why it wasn’t sent', async () => {
    await open([row('ana', { state: 'unsent', reason: 'failed' })]);
    expect((await screen.findAllByRole('definition')).map((d) => d.textContent)).toEqual([
      'Visitor ana',
      'Hello from ana\nin full',
      'No answer',
    ]);
    expect(screen.getByText('It couldn’t be sent everywhere.')).toBeTruthy();
    expect(
      screen.getByText(/^It is safe here until .*2027\. Sending it on by hand uses no run\.$/),
    ).toBeTruthy();
    const went = screen.getByRole('region', { name: 'Where It Went' });
    expect(
      within(went)
        .getAllByRole('listitem')
        .map((l) => l.textContent),
    ).toEqual(['The Owner’s EmailSent', 'OrdersThe plan is in the Trash']);
  });

  it('replies in the person’s own mail app, and is marked as replied', async () => {
    await open([row('ana')]);
    expect((await screen.findByRole('link', { name: 'Reply' })).getAttribute('href')).toMatch(
      /^mailto:ana@example\.com\?subject=/,
    );
    api.replied.mockResolvedValue(whole(row('ana', { repliedAt: 9 })));
    await press('Mark as Replied');
    expect(api.replied).toHaveBeenCalledWith(WHO, 'ana', true);
    expect(await screen.findByRole('button', { name: 'Mark as Not Replied' })).toBeTruthy();
    expect(document.querySelector('ul [data-enquiry-pill]')!.textContent).toBe('Replied');
  });

  it('has no Reply when they left no address', async () => {
    await open([row('ana', { email: null })]);
    expect(await screen.findByText('They left no email address.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Reply' })).toBeNull();
  });

  it('asks before it deletes', async () => {
    await open([row('ana'), row('ben')]);
    await more('Delete');
    expect(await screen.findByText('Delete This Enquiry?')).toBeTruthy();
    expect(api.remove).not.toHaveBeenCalled();
    api.remove.mockImplementation(async () => {
      rows = rows.filter((r) => r.id !== 'ana');
    });
    await press('Delete Enquiry');
    await waitFor(() => expect(listed()).toEqual(['ben']));
    expect(api.remove).toHaveBeenCalledWith(WHO, 'ana');
  });
});

describe('Send On', () => {
  const dialog = () => screen.findByRole('dialog', { name: /On$/ });
  it('ticks the places it hasn’t reached, and sends by hand to those', async () => {
    await open([row('ana', { state: 'unsent', reason: 'failed' })]);
    await screen.findByText('Your Name');
    await more('Send On');
    const asked = within(await dialog());
    expect(asked.getByRole('heading', { name: 'Send 1 Enquiry On' })).toBeTruthy();
    expect(asked.getByText('By hand, so it uses no automation run.')).toBeTruthy();
    expect(asked.getAllByRole<HTMLInputElement>('checkbox').map((c) => c.checked)).toEqual([
      false,
      true,
    ]);
    api.sendOn.mockResolvedValue({ sent: 1, failed: [], left: 0 });
    fireEvent.click(asked.getByRole('button', { name: 'Send On' }));
    await waitFor(() =>
      expect(api.sendOn).toHaveBeenCalledWith(WHO, {
        ids: ['ana'],
        form: 's1',
        places: ['card:p1'],
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /On$/ })).toBeNull());
  });

  it('sends all that wait, as many requests as it takes', async () => {
    await open([row('ana', { state: 'unsent' }), row('ben', { state: 'unsent' }), row('cat')], {
      filter: 'unsent',
    });
    await press('Send All 2 On');
    const asked = within(await dialog());
    api.sendOn
      .mockResolvedValueOnce({ sent: 1, failed: [], left: 1 })
      .mockResolvedValueOnce({ sent: 1, failed: [], left: 0 });
    fireEvent.click(asked.getByRole('button', { name: 'Send On' }));
    await waitFor(() => expect(api.sendOn).toHaveBeenCalledTimes(2));
    expect(api.sendOn.mock.calls[0]![1]).toEqual({ places: ['email:owner', 'card:p1'] });
  });

  it('opens by itself from the form’s settings', async () => {
    await open([row('ana', { state: 'unsent' })], { filter: 'unsent', form: 's1', send: true });
    expect(within(await dialog()).getByText('Send 1 Enquiry On')).toBeTruthy();
  });

  it('says what failed and keeps it, and stops when nothing gets through', async () => {
    await open([row('ana', { state: 'unsent' }), row('ben', { state: 'unsent' })], {
      filter: 'unsent',
    });
    await press('Send All 2 On');
    api.sendOn.mockResolvedValue({
      sent: 0,
      failed: [
        { id: 'ana', reason: 'The plan is in the Trash.' },
        { id: 'ben', reason: 'The plan is in the Trash.' },
      ],
      left: 7,
    });
    fireEvent.click(within(await dialog()).getByRole('button', { name: 'Send On' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(
      'Not everything was sentThe plan is in the Trash. What wasn’t is still kept in Enquiries.',
    );
    expect(api.sendOn).toHaveBeenCalledTimes(1);
  });

  it('can’t send nowhere', async () => {
    await open([row('ana', { state: 'unsent' })], { filter: 'unsent' });
    await press('Send It On');
    const asked = within(await dialog());
    for (const c of asked.getAllByRole('checkbox')) fireEvent.click(c);
    expect(asked.getByRole<HTMLButtonElement>('button', { name: 'Send On' }).disabled).toBe(true);
    expect(asked.getByText('Tick where to send it.')).toBeTruthy();
  });
});

it('on a phone is the list, then one, then back to the same row', async () => {
  wide = false;
  await open([row('ana'), row('ben')]);
  expect(screen.queryByRole('article')).toBeNull();
  fireEvent.click(document.querySelector('[data-enquiry="ben"]')!);
  expect(await screen.findByRole('heading', { name: 'Visitor ben' })).toBeTruthy();
  await press('Back to the List');
  expect(screen.queryByRole('article')).toBeNull();
  expect((document.activeElement as HTMLElement).dataset['enquiry']).toBe('ben');
});
