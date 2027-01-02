// @vitest-environment jsdom
// Every form says what is missing on the field it is about (person-page.md "Something Wrong in a Form").
import { newDetails } from '@livemanage/people';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FULL, onScreen, wrongOn } from '@/test/on-screen';
import { CatchupDrawer } from './CatchupDrawer';
import type { Over } from './context';
import { Overlays } from '../shell/Overlays';
import { useProblems } from './field-errors';
import { Field } from './Form';

vi.mock('@/hooks/persistence/useAccountBootstrap', () => ({
  useAccountBootstrap: () => ({ accountUserId: 'user_sam' }),
}));
vi.mock('@/lib/explorer-host', () => ({ useTokenTeams: () => [] }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const field = (label: string | RegExp) => screen.getByLabelText(label);
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });

describe.each<[string, Over, string, string | RegExp, string]>([
  [
    'a performance entry',
    { kind: 'record', record: 'performance', id: null },
    'Add Performance',
    'What Happened',
    'Say what happened.',
  ],
  [
    'a meeting',
    { kind: 'record', record: 'meeting', id: null },
    'Add Meeting',
    'What It Was About',
    'Say what it was about.',
  ],
  [
    'a comment',
    { kind: 'record', record: 'comment', id: null },
    'Add Comment',
    'Comment',
    'Write your comment.',
  ],
  [
    'an action',
    { kind: 'action', id: null },
    'Add Action',
    'What Will Be Done',
    'Say what will be done.',
  ],
  ['a reminder', { kind: 'reminder' }, 'Add Reminder', 'Bring Up', 'Say what to bring up.'],
])('%s', (_, over, save, label, says) => {
  it('says what is missing on its field, goes there, and saves once it is put right', async () => {
    const page = onScreen(<Overlays />, { file: FULL, over });
    expect(wrongOn(field(label))).toBeNull();
    const button = screen.getByRole('button', { name: save });
    expect(button.hasAttribute('disabled')).toBe(false);
    fireEvent.click(button);
    expect(wrongOn(field(label))).toBe(says);
    expect(document.activeElement).toBe(field(label));
    expect(page.asked).toEqual([]);
    type(label, 'Something');
    expect(wrongOn(field(label))).toBeNull();
    fireEvent.click(button);
    await waitFor(() => expect(page.asked).toHaveLength(1));
  });
});

describe('Details', () => {
  it('opens the tab of the first one and marks them all', async () => {
    const page = onScreen(<Overlays />, {
      file: { details: { ...newDetails(), team: 'Storefront' } },
      over: { kind: 'details' },
    });
    type('Name', ' ');
    type('Team', '');
    fireEvent.click(screen.getByRole('tab', { name: 'Catchups' }));
    press('Save');
    expect(screen.getByRole('tab', { name: 'About Them' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect([wrongOn(field('Name')), wrongOn(field('Team'))]).toEqual([
      'Add their name.',
      'Add their team.',
    ]);
    expect(document.activeElement).toBe(field('Name'));
    expect(page.asked).toEqual([]);
  });

  it('shows an email the server turned away on the email, until it is changed', async () => {
    const page = onScreen(<Overlays />, { file: FULL, over: { kind: 'details' } });
    type('Email', 'priya@example.com');
    page.refuseWith({ status: 400, body: { error: 'invalid', field: 'email' } as never });
    press('Save');
    await waitFor(() => expect(wrongOn(field('Email'))).toBe('Type the whole email address.'));
    expect(document.activeElement).toBe(field('Email'));
    expect((field('Email') as HTMLInputElement).value).toBe('priya@example.com');
    type('Email', 'priya@example.org');
    expect(wrongOn(field('Email'))).toBeNull();
  });

  it('asks for a plan where a board was chosen and none picked', () => {
    onScreen(<Overlays />, { file: FULL, over: { kind: 'details' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Actions' }));
    press('A Plan Board');
    fireEvent.click(screen.getByRole('tab', { name: 'About Them' }));
    press('Save');
    expect(screen.getByRole('tab', { name: 'Actions' }).getAttribute('aria-selected')).toBe('true');
    expect(wrongOn(screen.getByRole('group', { name: 'Plan' }))).toMatch(/^Pick a plan/);
    press('My Inbox');
    expect(screen.queryByText(/^Pick a plan/)).toBeNull();
  });
});

describe('a catchup', () => {
  it('says so in its small forms', () => {
    const page = onScreen(<CatchupDrawer recordId="c2" onClose={vi.fn()} />, { file: FULL });
    press('Save as Performance');
    const small = field('Performance').closest('form')!;
    fireEvent.submit(small);
    expect(wrongOn(field('Performance'))).toBe('Say what was done.');
    fireEvent.click(within(small).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getAllByRole('button', { name: /reminder for next time/i })[0]!);
    press('Add');
    expect(wrongOn(field('Reminder for next time'))).toBe('Say what to bring up.');
    expect(page.asked).toEqual([]);
  });

  it('brings why it couldn’t be finished into sight, with what was typed still there', async () => {
    const onClose = vi.fn();
    const page = onScreen(<CatchupDrawer recordId={null} onClose={onClose} />);
    type('In one line', 'Ready to lead');
    const scroller = field('In one line').closest<HTMLElement>('.overflow-y-auto')!;
    Object.defineProperty(scroller, 'scrollHeight', { value: 2000 });
    Object.defineProperty(scroller, 'clientHeight', { value: 500 });
    scroller.style.overflowY = 'auto';
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: media.includes('reduce'),
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    scroller.scrollTop = 900;
    page.refuseWith({ status: 500, body: {} });
    press('Finish Catchup');
    const note = await screen.findByRole('alert');
    note.getBoundingClientRect = () => ({ top: -700, bottom: -640, height: 60 }) as DOMRect;
    expect(within(note).getByRole('button', { name: 'Try Again' })).toBeTruthy();
    await waitFor(() => expect(scroller.scrollTop).toBeLessThan(900));
    expect(onClose).not.toHaveBeenCalled();
    expect((field('In one line') as HTMLInputElement).value).toBe('Ready to lead');
  });
});

describe('going to the first one', () => {
  function Long() {
    const problems = useProblems({ first: 'Add one.', second: 'Add two.' });
    return (
      <form ref={problems.root} style={{ overflowY: 'auto' }}>
        {(['first', 'second'] as const).map((key) => (
          <Field key={key} label={key} wrong={problems.of(key)}>
            {(id, told) => <input id={id} {...told} />}
          </Field>
        ))}
        <button type="button" onClick={problems.stop}>
          Save
        </button>
      </form>
    );
  }
  const long = (reduce: boolean) => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: reduce ? media.includes('reduce') : false,
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    render(<Long />);
    const form = field('first').closest('form')!;
    Object.defineProperty(form, 'scrollHeight', { value: 2000 });
    Object.defineProperty(form, 'clientHeight', { value: 500 });
    form.getBoundingClientRect = () => ({ top: 0, bottom: 500, height: 500 }) as DOMRect;
    const block = field('first').closest<HTMLElement>('[data-field]')!;
    block.getBoundingClientRect = () => ({ top: -600, bottom: -500, height: 100 }) as DOMRect;
    form.scrollTop = 900;
    return form;
  };

  it('glides there, with the cursor in it', async () => {
    const form = long(false);
    press('Save');
    expect(document.activeElement).toBe(field('first'));
    expect(form.scrollTop).toBe(900);
    await waitFor(() => expect(form.scrollTop).toBe(100));
  });

  it('is there at once with reduced motion', () => {
    const form = long(true);
    press('Save');
    expect(form.scrollTop).toBe(100);
  });

  it('stops for a finger', async () => {
    const form = long(false);
    press('Save');
    fireEvent.pointerDown(form);
    await new Promise((done) => setTimeout(done, 60));
    expect(form.scrollTop).toBe(900);
  });
});
