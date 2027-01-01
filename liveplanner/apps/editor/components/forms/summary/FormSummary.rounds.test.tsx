// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  readForm,
  renameRound,
  startRound,
  type FormDefinition,
  type FormQuestion,
} from '@liveplanner/forms';
import { cellKey, type Cell } from '@liveplanner/sheets';
import { DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';
import type { FormRounds } from '@/hooks/forms/useFormRounds';
import { FormSummary } from './FormSummary';
import { roundDates } from './round-words';

// The Summary in rounds (docs/specs/030-forms/forms.md "The Summary in rounds").

const world: { items: Map<string, unknown>; sheet: unknown } = { items: new Map(), sheet: null };
vi.mock('@/components/plan/PlanContext', () => ({
  usePlan: () => ({
    items: world.items,
    types: [{ id: 'task', label: 'Task', fields: ['title', 'description'] }],
  }),
}));
vi.mock('@/components/plan/dashboard/useSheetReader', () => ({
  useSheetStore: () => ({
    store: { sheet: () => world.sheet, status: () => 'ready', loadTab: vi.fn() },
    version: 1,
  }),
}));

afterEach(() => {
  cleanup();
  world.items = new Map();
  world.sheet = null;
});

const DEC = Date.UTC(2026, 11, 1, 12);
const JAN = Date.UTC(2027, 0, 4, 12);
const FEB = Date.UTC(2027, 1, 1, 12);

const NPS: FormQuestion = { id: 'nps', type: 'nps', prompt: 'How likely?' };
const EASY: FormQuestion = {
  id: 'easy',
  type: 'single',
  prompt: 'Best?',
  options: ['Red', 'Blue'],
};
const AGE: FormQuestion = { id: 'age', type: 'number', prompt: 'Age?' };
const form = (questions: FormQuestion[] = [NPS, EASY, AGE]): FormDefinition =>
  readForm({
    heading: 'Pulse',
    sections: [{ id: 's-1', title: '', questions }],
    destination: { tabId: 'board', typeId: 'task', status: 'new' },
  })!;
const start = (f: FormDefinition, name: string, now = JAN) =>
  startRound(f, { now, since: DEC, name, received: 9 });

let n = 0;
const respond = (round: number | undefined, nps: number, more = '') => {
  n += 1;
  world.items.set(`c${n}`, {
    id: `c${n}`,
    type: 'task',
    fields: {
      title: `#${n}`,
      description: `How likely?\n${nps} / 10${more}`,
      fromForm: `form:${n}`,
      ...(round ? { formRound: round } : {}),
    },
  });
};

const actions = (): FormRounds & { [K in keyof FormRounds]: ReturnType<typeof vi.fn> } => ({
  start: vi.fn(async () => null),
  rename: vi.fn(async () => null),
});
const show = (f: FormDefinition, rounds?: FormRounds, onShare?: () => void) =>
  render(
    <FormSummary
      form={f}
      tabId="form"
      destinationName="Answers"
      onOpenResponses={vi.fn()}
      onShare={onShare}
      rounds={rounds}
    />,
  );
const picker = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Round' });
const card = (name: string) => within(screen.getByRole('region', { name }));

describe('a form never run in rounds', () => {
  it('reads as it always has, with no picker and no change', () => {
    respond(undefined, 9);
    show(form());
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByRole('heading', { name: '1 Response' })).toBeTruthy();
    expect(document.querySelector('[data-round-change]')).toBeNull();
    // A Participant's and a Viewer's page is given no way to start one.
    expect(screen.queryByRole('button', { name: 'Start New Round' })).toBeNull();
  });

  it('starts its first round after a confirmation, whose name can be changed', async () => {
    respond(undefined, 9);
    const rounds = actions();
    show(form(), rounds);
    fireEvent.click(screen.getByRole('button', { name: 'Start New Round' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Start a New Round?' }));
    expect(dialog.getByText(/the 1 response in Round 1 stays as it is/)).toBeTruthy();
    const name = dialog.getByRole<HTMLInputElement>('textbox', { name: 'Round Name' });
    expect(name.value).toBe('Round 2');
    fireEvent.focus(name);
    fireEvent.change(name, { target: { value: ' February ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Start Round' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(rounds.start).toHaveBeenCalledWith(1, 'February');
  });

  it('leaves focus on the picker once the first round has moved the button', async () => {
    respond(undefined, 9);
    const before = form();
    const rounds = actions();
    const view = (f: FormDefinition) => (
      <FormSummary
        form={f}
        tabId="form"
        destinationName="Answers"
        onOpenResponses={vi.fn()}
        rounds={rounds}
      />
    );
    const { rerender } = render(view(before));
    rounds.start = vi.fn(() => {
      rerender(view(start(before, 'Round 2')));
      return Promise.resolve(null);
    });
    const button = screen.getByRole('button', { name: 'Start New Round' });
    button.focus();
    fireEvent.click(button);
    fireEvent.click(await screen.findByRole('button', { name: 'Start Round' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // An effect moves it, which can run after the dialog has left the page.
    const select = picker();
    await waitFor(() => expect(document.activeElement).toBe(select));
  });

  // Work Tracker 2147: another Editor's first round takes the button this one's dialog would hand focus back to.
  describe('when someone else starts the first round', () => {
    const setUp = () => {
      respond(undefined, 9);
      const before = form();
      const rounds = actions();
      const view = (f: FormDefinition) => (
        <>
          <input aria-label="Elsewhere" />
          <FormSummary
            form={f}
            tabId="form"
            destinationName="Answers"
            onOpenResponses={vi.fn()}
            rounds={rounds}
          />
        </>
      );
      const { rerender } = render(view(before));
      const button = screen.getByRole('button', { name: 'Start New Round' });
      button.focus();
      return { rounds, button, arrive: () => rerender(view(start(before, 'Round 2'))) };
    };

    it.each([
      ['Cancel', () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))],
      ['Escape', () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' })],
    ])('leaves focus on the picker after %s', async (_, close) => {
      const { button, arrive } = setUp();
      fireEvent.click(button);
      await screen.findByRole('dialog', { name: 'Start a New Round?' });
      arrive();
      expect(button.isConnected).toBe(false);
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
      close();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      const select = picker();
      await waitFor(() => expect(document.activeElement).toBe(select));
    });

    it('leaves focus on the picker after starting the next one from the dialog still open', async () => {
      const { rounds, button, arrive } = setUp();
      fireEvent.click(button);
      await screen.findByRole('dialog', { name: 'Start a New Round?' });
      arrive();
      fireEvent.change(await screen.findByRole('textbox', { name: 'Round Name' }), {
        target: { value: 'March' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Start Round' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(rounds.start).toHaveBeenCalledWith(2, 'March');
      const select = picker();
      await waitFor(() => expect(document.activeElement).toBe(select));
    });

    it('goes back to Start New Round on Cancel with nothing changed, and to the picker if that then goes', async () => {
      const { button, arrive } = setUp();
      fireEvent.click(button);
      fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(document.activeElement).toBe(button));
      arrive();
      const select = picker();
      await waitFor(() => expect(document.activeElement).toBe(select));
    });

    it('takes no focus from someone typing elsewhere, the dialog closed', async () => {
      const { button, arrive } = setUp();
      fireEvent.click(button);
      fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
      const elsewhere = screen.getByRole('textbox', { name: 'Elsewhere' });
      elsewhere.focus();
      arrive();
      expect(picker()).toBeTruthy();
      expect(document.activeElement).toBe(elsewhere);
    });

    it('takes no focus from someone who typed on while their own first round was arriving', async () => {
      const { button, arrive } = setUp();
      fireEvent.click(button);
      fireEvent.click(await screen.findByRole('button', { name: 'Start Round' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      const elsewhere = screen.getByRole('textbox', { name: 'Elsewhere' });
      elsewhere.focus();
      arrive();
      expect(picker()).toBeTruthy();
      expect(document.activeElement).toBe(elsewhere);
    });
  });

  // Work Tracker 2170: the suggested name was worked out once, as the box opened.
  describe('when someone else starts a round with the box open', () => {
    const NOTICE =
      'Someone just started Round 2. If you start another now, new responses join yours instead of Round 2.';
    const setUp = async (begin = form()) => {
      respond(undefined, 9);
      const rounds = actions();
      const view = (f: FormDefinition) => (
        <FormSummary
          form={f}
          tabId="form"
          destinationName="Answers"
          onOpenResponses={vi.fn()}
          rounds={rounds}
        />
      );
      const { rerender } = render(view(begin));
      fireEvent.click(screen.getByRole('button', { name: 'Start New Round' }));
      const name = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Round Name' });
      const said = () => within(screen.getByRole('dialog')).getByRole('status').textContent;
      const go = () => fireEvent.click(screen.getByRole('button', { name: 'Start Round' }));
      return { rounds, name, said, go, arrive: (f: FormDefinition) => rerender(view(f)) };
    };
    afterEach(() => vi.restoreAllMocks());

    it('moves an untouched name on to the next free one, says so, and starts the round after', async () => {
      const { rounds, name, said, go, arrive } = await setUp();
      name.focus();
      expect(name.value).toBe('Round 2');
      expect(said()).toBe('');
      arrive(start(form(), 'Round 2'));
      expect(name.value).toBe('Round 3');
      expect(said()).toBe(NOTICE);
      // Still picked whole, so typing replaces it.
      expect([name.selectionStart, name.selectionEnd]).toEqual([0, 'Round 3'.length]);
      // A press already on its way as the round arrived starts nothing.
      go();
      expect(rounds.start).not.toHaveBeenCalled();
      const now = Date.now();
      vi.spyOn(Date, 'now').mockReturnValue(now + 1_000);
      go();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(rounds.start).toHaveBeenCalledExactlyOnceWith(2, 'Round 3');
    });

    it.each(['March', ''])('leaves a name typed as "%s" alone', async (typed) => {
      const { name, said, arrive } = await setUp();
      fireEvent.change(name, { target: { value: typed } });
      arrive(start(form(), 'Round 2'));
      expect(name.value).toBe(typed);
      expect(said()).toBe(NOTICE);
    });

    it('moves on past a rename too, with no round to speak of', async () => {
      const begin = start(form(), 'Round 2');
      const { name, said, arrive } = await setUp(begin);
      expect(name.value).toBe('Round 3');
      arrive(renameRound(begin, 1, 'Round 3'));
      expect(name.value).toBe('Round 4');
      expect(said()).toBe('');
    });

    it('drops a refusal the arriving round explains', async () => {
      const { rounds, name, said, go, arrive } = await setUp();
      rounds.start.mockResolvedValueOnce('Someone else has just started a round.');
      go();
      expect(await screen.findByText('Someone else has just started a round.')).toBeTruthy();
      arrive(start(form(), 'Round 2'));
      expect(screen.queryByText('Someone else has just started a round.')).toBeNull();
      expect(said()).toBe(NOTICE);
      expect(name.value).toBe('Round 3');
    });

    it('says nothing of this person’s own round, nor moves its name, as it starts', async () => {
      const { rounds, name, said, go, arrive } = await setUp();
      let done = (_: string | null) => {};
      rounds.start.mockReturnValueOnce(new Promise<string | null>((r) => (done = r)));
      go();
      arrive(start(form(), 'Round 2'));
      expect(name.value).toBe('Round 2');
      expect(said()).toBe('');
      done(null);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });
  });

  it('leaves Rename Round’s name as it opened, whatever others do', async () => {
    const f = start(form(), 'February');
    respond(2, 9);
    const rounds = actions();
    const { rerender } = show(f, rounds);
    fireEvent.click(screen.getByRole('button', { name: 'Rename Round: February' }));
    const name = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Round Name' });
    rerender(
      <FormSummary
        form={renameRound(f, 2, 'Winter')}
        tabId="form"
        destinationName="Answers"
        onOpenResponses={vi.fn()}
        rounds={rounds}
      />,
    );
    expect(name.value).toBe('February');
    expect(within(screen.getByRole('dialog')).queryByRole('status')).toBeNull();
  });

  it('starts nothing on Cancel, with a bad name, or when it is refused, saying why', async () => {
    respond(undefined, 9);
    const rounds = actions();
    rounds.start.mockResolvedValueOnce('Someone else has just started a round.');
    show(form(), rounds);
    fireEvent.click(screen.getByRole('button', { name: 'Start New Round' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start New Round' }));
    const name = await screen.findByRole('textbox', { name: 'Round Name' });
    const go = screen.getByRole('button', { name: 'Start Round' });
    fireEvent.change(name, { target: { value: 'round 1' } });
    expect(screen.queryByText(/already has a round/)).toBeNull();
    fireEvent.click(go);
    expect(await screen.findByText('This form already has a round called round 1.')).toBeTruthy();
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(rounds.start).not.toHaveBeenCalled();
    fireEvent.change(name, { target: { value: 'March' } });
    fireEvent.click(go);
    expect(await screen.findByText('Someone else has just started a round.')).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});

describe('a form in rounds', () => {
  const two = () => renameRound(start(form(), 'February'), 1, 'January');

  it('opens on the current round, with its change since the one before in words', () => {
    for (const v of [10, 10, 5]) respond(undefined, v, '\n\nBest?\nRed');
    for (const v of [10, 9]) respond(2, v, '\n\nBest?\nBlue');
    show(two());
    expect(picker().value).toBe('2');
    expect(screen.getByRole('heading', { name: '2 Responses' })).toBeTruthy();
    expect(
      screen.getByText(`Since ${DAY_MONTH_YEAR.format(JAN)} · Compared with January`),
    ).toBeTruthy();
    const nps = card('How likely?');
    expect(nps.getByText('Up 67, from 33 to 100').className).toContain('emerald');
    expect(nps.getByText(/3 answers in January, 2 in February\. With so few/)).toBeTruthy();
    const best = card('Best?');
    expect(best.getByText('Red: down 100 points, from 100% to 0%').className).not.toContain('red');
    expect(best.getByText('Red').closest('li')!.textContent).toContain('−100 pts');
    expect(best.getByText('Blue').closest('li')!.textContent).toContain('+100 pts');
    expect(card('Age?').getByText(/^Nobody answered this in January/)).toBeTruthy();
  });

  it('says a fall in red, and no change in ink', () => {
    respond(undefined, 10);
    respond(2, 0);
    const { rerender } = show(two());
    expect(card('How likely?').getByText(/^Down 200/).className).toContain('text-red-700');
    world.items = new Map();
    respond(undefined, 10);
    respond(2, 10);
    rerender(<div />);
    show(two());
    expect(card('How likely?').getByText('No change, at 100').className).toContain('slate');
  });

  it('picks an earlier round, or every one together', () => {
    respond(undefined, 10);
    respond(2, 0);
    respond(7, 5);
    show(two());
    expect(screen.getByText(/1 response names no round, so it is only in All Rounds/)).toBeTruthy();
    const options = () =>
      within(picker())
        .getAllByRole('option')
        .map((o) => o.textContent);
    const current = `February · Current · Since ${DAY_MONTH_YEAR.format(JAN)} · 1 response`;
    const january = `January · ${DAY_MONTH_YEAR.format(DEC)} to ${DAY_MONTH_YEAR.format(JAN)} · 1 response`;
    // The picked one says no more than its name: its dates and count are below the picker.
    expect(options()).toEqual(['February · Current', january, 'All Rounds · 3 responses']);
    fireEvent.change(picker(), { target: { value: '1' } });
    expect(options()).toEqual([current, 'January', 'All Rounds · 3 responses']);
    fireEvent.change(picker(), { target: { value: 'all' } });
    expect(options()).toEqual([current, january, 'All Rounds']);
    fireEvent.change(picker(), { target: { value: '1' } });
    expect(card('How likely?').getByText('100')).toBeTruthy();
    // The first round has nothing before it.
    expect(document.querySelector('[data-round-change]')).toBeNull();
    fireEvent.change(picker(), { target: { value: 'all' } });
    expect(screen.getByRole('heading', { name: '3 Responses' })).toBeTruthy();
    expect(document.querySelector('[data-round-change]')).toBeNull();
    fireEvent.change(picker(), { target: { value: '2' } });
    expect(document.querySelector('[data-round-change]')).toBeTruthy();
  });

  it('says a reworded or a new question can’t be compared, and marks it in All Rounds', () => {
    respond(undefined, 10);
    respond(2, 0);
    const f = two();
    const questions = [
      { ...NPS, prompt: 'How happy?' },
      { ...NPS, id: 'new', prompt: 'New one' },
    ];
    show({ ...f, sections: [{ ...f.sections[0]!, questions }] });
    for (const [name, why] of [
      ['How happy?', 'Changed since January.'],
      ['New one', 'New in February.'],
    ] as const) {
      expect(card(name).getByText('Can’t Be Compared')).toBeTruthy();
      expect(card(name).getByText(why)).toBeTruthy();
    }
    fireEvent.change(picker(), { target: { value: 'all' } });
    expect(card('How happy?').getByText(/^Asked differently in some rounds/)).toBeTruthy();
    // January's own Summary is as January asked it.
    fireEvent.change(picker(), { target: { value: '1' } });
    expect(card('How likely?').getByText('1 of 1 answered')).toBeTruthy();
  });

  it('says an empty round is empty, its picker still there', () => {
    respond(undefined, 10);
    respond(undefined, 10);
    const share = vi.fn();
    show(start(two(), 'March', FEB), undefined, share);
    expect(screen.getByRole('heading', { name: 'No Responses in March Yet' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Share Form' }));
    expect(share).toHaveBeenCalled();
    fireEvent.change(picker(), { target: { value: '2' } });
    expect(screen.getByRole('heading', { name: 'No Responses in February' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Share Form' })).toBeNull();
  });

  it('with no response at all, and every one deleted from All Rounds', () => {
    const rounds = actions();
    show(two(), rounds);
    fireEvent.click(screen.getByRole('button', { name: 'Start New Round' }));
    expect(screen.getByText('February has no responses yet.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.change(picker(), { target: { value: 'all' } });
    expect(screen.getByRole('heading', { name: '0 Responses' })).toBeTruthy();
  });

  it('lets an Editor rename the picked round, and only an Editor', async () => {
    respond(2, 9);
    const rounds = actions();
    show(two(), rounds);
    fireEvent.click(screen.getByRole('button', { name: 'Rename Round: February' }));
    const name = await screen.findByRole('textbox', { name: 'Round Name' });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(name).toBeTruthy();
    expect(rounds.rename).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Rename Round: February' }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Round Name' }), {
      target: { value: 'Winter' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(rounds.rename).toHaveBeenCalledWith(2, 'Winter'));
    cleanup();
    show(two());
    expect(picker()).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Rename Round/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Start New Round' })).toBeNull();
  });

  it('shows a round as it starts, even from an earlier one', async () => {
    respond(undefined, 9);
    const rounds = actions();
    const view = (f: FormDefinition) => (
      <FormSummary
        form={f}
        tabId="form"
        destinationName="Answers"
        onOpenResponses={vi.fn()}
        rounds={rounds}
      />
    );
    const { rerender } = render(view(two()));
    fireEvent.change(picker(), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start New Round' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start Round' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(rounds.start).toHaveBeenCalledWith(2, 'Round 3');
    rerender(view(start(two(), 'March', FEB)));
    expect(picker().value).toBe('3');
  });

  it('reads a sheet’s rounds from its Round column', () => {
    const f: FormDefinition = {
      ...two(),
      sheet: { tabId: 's', sheetId: 'sh', columns: { '#': 'a', nps: 'b', round: 'c' } },
    };
    const cells = new Map<string, Cell>();
    const row = (r: string, number: number, nps: number, round?: Cell['input']) => {
      cells.set(cellKey(r, 'a'), { input: { n: number } });
      cells.set(cellKey(r, 'b'), { input: { n: nps } });
      if (round) cells.set(cellKey(r, 'c'), { input: round });
    };
    row('r1', 1, 10);
    row('r2', 2, 0, { n: 2 });
    row('r3', 3, 0, { s: 'later' });
    row('r4', 4, 0, { s: 'soon' });
    world.sheet = { layout: { rows: ['r1', 'r2', 'r3', 'r4'], cols: ['a', 'b', 'c'] }, cells };
    show(f);
    expect(card('How likely?').getByText('Down 200, from 100 to −100')).toBeTruthy();
    expect(screen.getByText(/2 responses name no round, so they are only/)).toBeTruthy();
  });
});

it('writes a round’s dates', () => {
  const day = (ms: number) => DAY_MONTH_YEAR.format(ms);
  const at = (ms?: number) => ({ name: 'x', ...(ms ? { startedAt: ms } : {}) });
  expect(roundDates([at(), at(JAN), at(JAN), at(FEB)], 1)).toBe(`Until ${day(JAN)}`);
  expect(roundDates([at(), at(JAN), at(JAN), at(FEB)], 2)).toBe(day(JAN));
  expect(roundDates([at(), at(JAN), at(JAN), at(FEB)], 3)).toBe(`${day(JAN)} to ${day(FEB)}`);
  expect(roundDates([at(), at()], 1)).toBe('');
});
