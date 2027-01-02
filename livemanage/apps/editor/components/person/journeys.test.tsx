// @vitest-environment jsdom
// The Journeys tab with its dialogs over it (livemanage/docs/specs/006-person/journeys.md), on the server's own rules.
import { newDetails, type Journey, type PersonFile } from '@livemanage/people';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Overlays } from '@/components/shell/Overlays';
import { ME, onScreen, wrongOn, wide } from '@/test/on-screen';
import { JourneysView } from './JourneysView';

const net = vi.hoisted(() => ({ ask: vi.fn(), courses: vi.fn() }));
vi.mock('@/lib/person/client', async (real) => ({
  ...(await real<object>()),
  askPerson: net.ask,
}));
vi.mock('@liveworkspace/workbench/lib/index-client', async (real) => ({
  ...(await real<object>()),
  indexClient: { spaceCourses: net.courses },
}));
beforeEach(() => {
  net.ask.mockReset();
  net.courses.mockReset().mockResolvedValue({ courses: [] });
  wide(1300);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const step = (id: string, title: string, more: Partial<Journey['phases'][0]['steps'][0]> = {}) => ({
  id,
  title,
  text: '',
  doneOn: null,
  action: null,
  ...more,
});
const GOING: Journey = {
  kind: 'journey',
  date: '2026-09-28',
  title: 'New Starter',
  phases: [
    { id: 'a', title: 'First Week', steps: [step('s1', 'Say hello', { doneOn: '2026-09-28' })] },
    {
      id: 'b',
      title: 'First Month',
      steps: [
        step('s2', 'Agree what good looks like', { text: 'Write it down.' }),
        step('s3', 'Ask what surprised them', { action: 'x1' }),
        step('s4', 'Security Basics', { course: { itemId: 'kb1', courseId: 'co1' } }),
      ],
    },
  ],
  actions: [
    { id: 'x1', text: 'Ask what surprised them', due: '2026-10-01', doneOn: null, assignee: ME.id },
  ],
};
const OVER: Journey = {
  ...GOING,
  title: 'First Talk',
  actions: [],
  phases: [{ id: 'z', title: 'Only', steps: [step('s9', 'Give it', { doneOn: '2026-09-01' })] }],
};
const holding = (...journeys: Journey[]): Partial<PersonFile> => ({
  details: { ...newDetails(), title: 'Accountant' },
  records: journeys.map((record, i) => ({
    id: `j${i + 1}`,
    addedAt: 1,
    addedBy: { name: ME.name, agent: null },
    record,
  })),
});
const COURSE = {
  item: { id: 'kb1', title: 'Team Handbook', app: 'liveknowledge' },
  course: 'co1',
  title: 'Giving Good Feedback',
  description: 'Kind, clear and soon.',
  steps: 6,
  audience: 'space',
};

type Shown = Parameters<typeof onScreen>[1];
const show = (shown: Shown = {}) =>
  onScreen(
    <>
      <JourneysView />
      <Overlays />
    </>,
    shown,
  );
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const tick = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name }));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const held = (page: ReturnType<typeof show>, id = 'j1') =>
  page.file().records.find((r) => r.id === id)?.record as Journey;
const stepIn = (journey: Journey, id: string) =>
  journey.phases.flatMap((p) => p.steps).find((s) => s.id === id);

describe('a journey being followed', () => {
  it('shows where it has got to, and ticks and reopens a step', async () => {
    const page = show({ file: holding(GOING) });
    expect(screen.getByText('1 of 1 done')).toBeTruthy();
    expect(screen.getByText('0 of 3 done')).toBeTruthy();
    tick('Finish Agree what good looks like');
    await waitFor(() => expect(stepIn(held(page), 's2')?.doneOn).toBe('2026-10-05'));
    tick('Reopen Agree what good looks like');
    await waitFor(() => expect(stepIn(held(page), 's2')?.doneOn).toBeNull());
  });

  it('a step that is an action is done when its action is', async () => {
    const page = show({ file: holding(GOING) });
    expect(screen.getByRole('button', { name: /^Action, / })).toBeTruthy();
    tick('Finish Ask what surprised them');
    await waitFor(() => expect(held(page).actions[0]?.doneOn).toBe('2026-10-05'));
  });

  it('links a course to its own page in its knowledgebase', () => {
    show({ file: holding(GOING) });
    const link = screen.getByRole('link', { name: 'Open Course' }).getAttribute('href')!;
    expect(link).toContain('kb1');
    expect(link).toContain('view=courses');
    expect(link).toContain('course=co1');
  });

  it('takes another step, and keeps what was typed when it isn’t saved', async () => {
    const page = show({ file: holding(GOING) });
    const box = screen.getByLabelText<HTMLInputElement>('Add a step to First Month');
    fireEvent.change(box, { target: { value: 'Meet the auditors' } });
    page.refuseWith({ status: 500, body: {} });
    press('Add');
    await waitFor(() => expect(page.asked).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy());
    expect(box.value).toBe('Meet the auditors');
    page.refuseWith(null);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Add' }).hasAttribute('disabled')).toBe(false),
    );
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() =>
      expect(held(page).phases[1]?.steps.at(-1)?.title).toBe('Meet the auditors'),
    );
    await waitFor(() => expect(box.value).toBe(''));
  });

  it('puts a finished one below, closed until it is opened', () => {
    show({ file: holding(GOING, OVER) });
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.queryByText('Give it')).toBeNull();
    press('Show First Talk’s steps');
    press(/Only/);
    expect(screen.getByText('Give it')).toBeTruthy();
    press('Hide First Talk’s steps');
    expect(screen.queryByText('Give it')).toBeNull();
  });

  it('a viewer reads it with nothing to change', () => {
    show({ file: holding(GOING), level: 'view' });
    expect(screen.queryByRole('button', { name: /^(Edit|Delete|Make|Start a)/ })).toBeNull();
    expect(screen.queryByLabelText(/^Add a step/)).toBeNull();
    const tick = screen.getByRole('checkbox', { name: 'Finish Agree what good looks like' });
    expect(tick.hasAttribute('disabled')).toBe(true);
  });

  it('tells a viewer there is none, and shows them no example', () => {
    show({ level: 'view' });
    expect(screen.getByText('Priya isn’t on a journey.')).toBeTruthy();
  });
});

describe('making a step an action', () => {
  it('asks when and who before making anything', async () => {
    const page = show({ file: holding(GOING) });
    press('Make Agree what good looks like an action');
    const form = within(screen.getByRole('dialog', { name: 'Make Action' }));
    expect(page.asked).toHaveLength(0);
    fireEvent.change(form.getByLabelText('What Will Be Done'), {
      target: { value: 'Write the goals' },
    });
    fireEvent.click(form.getByRole('button', { name: 'Make Action' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const made = stepIn(held(page), 's2')?.action;
    expect(held(page).actions.find((a) => a.id === made)?.text).toBe('Write the goals');
  });

  it('goes back to being a step', async () => {
    const page = show({ file: holding(GOING) });
    press(/^Action, /);
    press('Back to a Step');
    await waitFor(() => expect(stepIn(held(page), 's3')?.action).toBeNull());
    expect(held(page).actions).toEqual([]);
  });
});

describe('changing one', () => {
  it('renames, adds and removes, and drops what was left blank', async () => {
    const page = show({ file: holding(GOING) });
    press('Edit New Starter');
    const form = within(screen.getByRole('dialog', { name: 'Edit Journey' }));
    fireEvent.change(form.getByLabelText('Name'), { target: { value: 'First Year' } });
    fireEvent.click(form.getByRole('button', { name: 'Remove First Week and its steps' }));
    fireEvent.click(form.getByRole('button', { name: 'Remove Security Basics' }));
    fireEvent.click(form.getByRole('button', { name: 'Add Step' }));
    const added = form.getAllByLabelText('Step').at(-1)!;
    fireEvent.change(added, { target: { value: 'Visit the archive' } });
    fireEvent.change(form.getByLabelText('More about Visit the archive'), {
      target: { value: 'Ask for the key' },
    });
    fireEvent.keyDown(added, { key: 'Enter' });
    fireEvent.click(form.getByRole('button', { name: 'Add Phase' }));
    fireEvent.click(form.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const now = held(page);
    expect(now.title).toBe('First Year');
    expect(now.phases).toHaveLength(1);
    expect(now.phases[0]?.steps.map((s) => s.title)).toEqual([
      'Agree what good looks like',
      'Ask what surprised them',
      'Visit the archive',
    ]);
    expect(now.phases[0]?.steps.at(-1)?.text).toBe('Ask for the key');
  });

  it('takes a course as a step', async () => {
    net.courses.mockResolvedValue({ courses: [COURSE] });
    const page = show({ file: holding(OVER) });
    press('Edit First Talk');
    press('Add Course');
    fireEvent.click(await screen.findByRole('button', { name: /Giving Good Feedback/ }));
    press('Save');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(held(page).phases[0]?.steps.at(-1)).toMatchObject({
      title: 'Giving Good Feedback',
      text: 'In Team Handbook.',
      course: { itemId: 'kb1', courseId: 'co1' },
    });
  });

  it('deletes without asking, as Undo brings it back', async () => {
    const page = show({ file: holding(GOING) });
    press('Edit New Starter');
    press('Delete Journey');
    await waitFor(() => expect(page.file().records).toEqual([]));
    fireEvent.click(await screen.findByRole('button', { name: /^Undo/ }));
    await waitFor(() => expect(page.file().records).toHaveLength(1));
  });
});

describe('starting one', () => {
  it('suggests by job role, and keeps nothing until it is started', async () => {
    const page = show({ file: holding() });
    expect(screen.getByText('Suggested for an Accountant')).toBeTruthy();
    press('Start a Journey');
    const form = within(screen.getByRole('dialog', { name: 'Start a Journey' }));
    fireEvent.click(form.getAllByRole('button', { name: /New Starter/ })[0]!);
    expect(form.getByDisplayValue('New Starter')).toBeTruthy();
    fireEvent.click(form.getByRole('button', { name: 'Back' }));
    expect(form.getByRole('tab', { name: 'Ready-Made' })).toBeTruthy();
    expect(page.asked).toHaveLength(0);
    fireEvent.click(form.getAllByRole('button', { name: /New Starter/ })[0]!);
    fireEvent.change(form.getByLabelText('Name'), { target: { value: 'Her First Months' } });
    fireEvent.click(form.getByRole('button', { name: 'Start Journey' }));
    await waitFor(() => expect(page.file().records).toHaveLength(1));
    expect(page.file().records[0]?.record).toMatchObject({
      kind: 'journey',
      title: 'Her First Months',
      date: '2026-10-05',
    });
    expect(page.opened.at(-1)).toMatchObject({ kind: 'journey' });
  });

  it('asks for a job role when there is none', () => {
    const page = show();
    press('Add Their Job Role');
    expect(page.opened).toEqual([{ kind: 'details' }]);
  });

  it('opens on the suggestion that was pressed', () => {
    show({ file: holding(), over: { kind: 'start-journey', template: 'mentor' } });
    expect(screen.getByRole('button', { name: 'Start Journey' })).toBeTruthy();
  });

  it('starts from a course in the same space', async () => {
    net.courses.mockResolvedValue({ courses: [COURSE] });
    const page = show({ file: holding(), over: { kind: 'start-journey' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Courses' }));
    fireEvent.click(await screen.findByRole('button', { name: /Giving Good Feedback/ }));
    expect(net.courses.mock.calls[0]?.[0]).toEqual({ own: 1 });
    press('Start Journey');
    await waitFor(() => expect(page.file().records).toHaveLength(1));
    const { phases } = page.file().records[0]!.record as Journey;
    expect(phases[0]?.steps[0]?.course).toEqual({ itemId: 'kb1', courseId: 'co1' });
  });

  it('says so when courses don’t load, and tries again', async () => {
    net.courses.mockRejectedValueOnce(new Error('offline'));
    show({ file: holding(), over: { kind: 'start-journey' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Courses' }));
    expect(await screen.findByText('The courses didn’t load.')).toBeTruthy();
    press('Try Again');
    expect(await screen.findByText(/Your knowledgebases have no open courses yet/)).toBeTruthy();
  });

  it('never lists an owner’s courses to an editor, nor asks for any offline', () => {
    show({ file: holding(), level: 'edit', over: { kind: 'start-journey' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Courses' }));
    expect(screen.getByText(/Only whoever keeps this person/)).toBeTruthy();
    cleanup();
    show({ file: holding(), offline: true, over: { kind: 'start-journey' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Courses' }));
    press('Sync This Person');
    expect(screen.getAllByRole('dialog').length).toBeGreaterThan(1);
    expect(net.courses).not.toHaveBeenCalled();
  });

  it('plans one with AI from what was written, to change before it starts', async () => {
    net.ask.mockResolvedValue({
      ok: true,
      body: {
        draft: {
          title: 'Lead the Close',
          phases: [{ title: 'Watch', steps: [{ title: 'Sit in on one', text: '' }] }],
        },
      },
    });
    show({ file: holding(), over: { kind: 'start-journey' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Plan With AI' }));
    press('Ask AI');
    expect(wrongOn(screen.getByLabelText(/What Should This Journey Do/))).toMatch(/pick an idea/);
    expect(net.ask).not.toHaveBeenCalled();
    press(/Lead a Team/);
    type(/What Should This Journey Do/, 'Run the month end close');
    fireEvent.click(screen.getByRole('button', { name: '6 months' }));
    press('Ask AI');
    expect(await screen.findByDisplayValue('Lead the Close')).toBeTruthy();
    expect(screen.getByDisplayValue('Sit in on one')).toBeTruthy();
    expect(net.ask.mock.calls[0]?.at(-1)).toMatchObject({
      kind: 'journey',
      about: 'Accountant',
      notes: 'Run the month end close\n\nIt should take 6 months.',
    });
  });
});
