// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { HELP_HINT } from '../help-hint';
import { HoverCard } from '../HoverCard';
import { Tooltip } from '../Tooltip';
import { DialogCloseButton } from '../dialog/DialogCloseButton';
import { HeaderHelpLink } from '../dialog/HeaderHelpLink';
import { HINT_CARD_SURFACE, HINT_GAP_PX, HINT_OPEN_DELAY_MS } from './hint-constants';
import { resetHintRegistry } from './hint-registry';

// docs/specs/004-interface-design/tooltips-hover-cards-popovers.md "One line, one look" (Work Tracker 2205).

const mouse = { pointerType: 'mouse' };
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const hint = () => screen.queryByRole('tooltip');
/** Rests the pointer on the control until its hint opens, and hands the hint back. */
function hintOn(control: HTMLElement): HTMLElement {
  fireEvent.pointerEnter(control, mouse);
  advance(HINT_OPEN_DELAY_MS);
  return screen.getByRole('tooltip');
}
function open(ui: ReactElement) {
  const { container, unmount } = render(ui);
  const control = container.querySelector<HTMLElement>('button, a')!;
  const shown = hintOn(control);
  const pointer = shown.querySelector<HTMLElement>(':scope > [aria-hidden]')!;
  const look = { card: shown.className, pointer: pointer.className, top: shown.style.top };
  const text = shown.textContent;
  const described = (control.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');
  const lines = shown.querySelectorAll('p').length;
  unmount();
  resetHintRegistry();
  return { look, text, described, lines };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  resetHintRegistry();
});

describe('one look', () => {
  const card = open;

  it('draws a modal header’s help icon and its X as the same card', () => {
    const help = card(<HeaderHelpLink href="/help/style/" title="Learn about Style" />);
    const close = card(<DialogCloseButton onClick={() => {}} />);
    expect(help.look).toEqual(close.look);
    expect(close.text).toBe('Close');
  });

  it('draws a tooltip, a one-line hover card and a titled one as the same card, the same distance away', () => {
    const tooltip = card(
      <Tooltip label="Zoom in">
        <button type="button" aria-label="Zoom in" />
      </Tooltip>,
    );
    const line = card(
      <HoverCard title="Zoom in" description="Zoom in by 10%.">
        <button type="button" aria-label="Zoom in" />
      </HoverCard>,
    );
    const titled = card(
      <HoverCard titled title="Ada" description="Online">
        <button type="button" aria-label="Ada" />
      </HoverCard>,
    );
    expect(line.look).toEqual(tooltip.look);
    expect(titled.look).toEqual(tooltip.look);
    expect(HINT_GAP_PX).toBe(8);
  });

  it('is light with dark text in light mode, and dark with light text in dark mode', () => {
    const { look } = card(<DialogCloseButton onClick={() => {}} />);
    const classes = look.card.split(' ');
    expect(classes).toEqual(expect.arrayContaining(HINT_CARD_SURFACE.split(' ')));
    expect(classes).toEqual(
      expect.arrayContaining([
        'bg-white',
        'text-slate-700',
        'dark:bg-slate-800',
        'dark:text-slate-200',
      ]),
    );
    // Its pointer wears the card's own ground and border.
    expect(look.pointer.split(' ')).toEqual(
      expect.arrayContaining(['bg-white', 'dark:bg-slate-800', 'dark:border-slate-700']),
    );
  });

  it('takes its width from its words, short or long, up to one maximum', () => {
    const of = (label: string) =>
      card(
        <Tooltip label={label}>
          <button type="button" aria-label={label} />
        </Tooltip>,
      ).look.card.split(' ');
    const short = of('Close');
    expect(
      of('A long line that says a good deal more than fits across. '.repeat(4).trim()),
    ).toEqual(short);
    expect(short).toContain('w-fit');
    expect(short).toContain('max-w-[min(16rem,calc(100vw-1rem))]');
    // No set width, and nothing that cuts the words short.
    expect(short.filter((c) => /^(w-(?!fit)|min-w-|truncate|whitespace-nowrap)/.test(c))).toEqual(
      [],
    );
  });
});

describe('one timing', () => {
  it('waits for a hover card as for a tooltip, and warms one from the other', () => {
    render(
      <>
        <Tooltip label="Close">
          <button type="button" aria-label="Close" />
        </Tooltip>
        <HoverCard title="Help" line={HELP_HINT}>
          <button type="button" aria-label="Help" />
        </HoverCard>
      </>,
    );
    const close = screen.getByRole('button', { name: 'Close' });
    const help = screen.getByRole('button', { name: 'Help' });
    fireEvent.pointerEnter(help, mouse);
    advance(HINT_OPEN_DELAY_MS - 1);
    expect(hint()).toBeNull();
    advance(1);
    expect(hint()?.textContent).toBe(HELP_HINT);
    fireEvent.pointerLeave(help, mouse);
    fireEvent.pointerEnter(close, mouse);
    expect(hint()?.textContent).toBe('Close');
  });

  it('opens no hover card on a drag across it', () => {
    render(
      <HoverCard title="Help">
        <button type="button" aria-label="Help" />
      </HoverCard>,
    );
    fireEvent.pointerEnter(screen.getByRole('button'), { ...mouse, buttons: 1 });
    advance(HINT_OPEN_DELAY_MS * 2);
    expect(hint()).toBeNull();
  });
});

describe('one line', () => {
  const button = <button type="button" aria-label="Lock" />;

  it('says the description alone, its control still described by it', () => {
    const shown = open(
      <HoverCard title="Lock" description="Lock so they can't move.">
        {button}
      </HoverCard>,
    );
    expect(shown).toMatchObject({
      text: "Lock so they can't move.",
      described: "Lock so they can't move.",
      lines: 0,
    });
  });

  it('says the title when there is no description', () => {
    for (const description of [undefined, ''])
      expect(
        open(
          <HoverCard title="Lock" description={description}>
            {button}
          </HoverCard>,
        ),
      ).toMatchObject({ text: 'Lock', described: '' });
  });

  it('says `line` in the description’s place, which stays the accessible description', () => {
    expect(
      open(
        <HoverCard title="Pause" line="Pause (Space)" description="Space">
          {button}
        </HoverCard>,
      ),
    ).toMatchObject({ text: 'Pause (Space)', described: 'Space' });
  });

  it('describes the control by `line` when that is all there is and it says more than the name', () => {
    const card = (line: string) =>
      open(
        <HoverCard title="Lock" line={line}>
          {button}
        </HoverCard>,
      ).described;
    expect(card('Lock (L)')).toBe('Lock (L)');
    expect(card('Lock')).toBe('');
  });

  it('puts the title over the description only with `titled`, and only when there is one', () => {
    expect(
      open(
        <HoverCard titled title="Ada" description="Online">
          {button}
        </HoverCard>,
      ),
    ).toMatchObject({ text: 'AdaOnline', described: 'Online', lines: 2 });
    expect(
      open(
        <HoverCard titled title="Ada">
          {button}
        </HoverCard>,
      ),
    ).toMatchObject({ text: 'Ada', lines: 0 });
  });
});

describe('a help icon', () => {
  it('says one line whatever its article, its own name unchanged', () => {
    render(
      <HeaderHelpLink
        href="/help/style/"
        title="Learn about Style"
        description="Themes, fonts and backgrounds."
      />,
    );
    const link = screen.getByRole('link', { name: 'Learn about Style' });
    expect(hintOn(link).textContent).toBe('Learn more about how it works');
    const described = document.getElementById(link.getAttribute('aria-describedby')!);
    expect(described?.textContent).toBe('Themes, fonts and backgrounds.');
  });
});

describe('its cost', () => {
  it('mounts 200 closed hints well inside the budget', () => {
    const ms = cpuMsOf(() => {
      render(
        <>
          {Array.from({ length: 200 }, (_, i) => (
            <HoverCard key={i} title={`Tool ${i}`} description={`What tool ${i} does.`}>
              <button type="button" aria-label={`Tool ${i}`} />
            </HoverCard>
          ))}
        </>,
      );
    });
    expect(hint()).toBeNull();
    // About 15 ms of CPU once warm; the room is for a cold, busy runner.
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});
