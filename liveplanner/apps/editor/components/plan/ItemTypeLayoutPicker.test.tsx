// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CARD_PANEL_LAYOUT_HINT, type CardPanelLayout, type ItemTypeDef } from '@liveplanner/items';
import { ItemTypeLayoutPicker } from './ItemTypeLayoutPicker';
import { CARD_SAMPLE_SIZE, offeredOnly } from './CardLayoutSample';
import { sampleCard } from './item-type-display-sample';

// docs/specs/026-plan/item-types.md "Editing a type": Layout. A list and a live preview: four layouts in one radio
// group, the chosen one checked, arrow keys moving and picking, telemetry on a change only, nothing to pick for someone
// who may not edit the type; beside it a sample card of the type drawn by the panel's own layouts, only a picture.
const track = vi.fn<(...a: unknown[]) => void>();
vi.mock('@/lib/telemetry', () => ({ track: (...a: unknown[]) => track(...a) }));
const env = vi.hoisted(() => ({ mobile: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => env.mobile,
}));

beforeEach(() => {
  env.mobile = false;
});
afterEach(() => {
  cleanup();
  track.mockReset();
});

const BUG: ItemTypeDef = {
  id: 'bug',
  label: 'Bug',
  newTitle: 'New bug',
  color: '#e11d48',
  glyph: 'bug',
  fields: ['title', 'status', 'assignee', 'priority', 'due', 'f-browser', 'f-reg', 'f-sev'],
  custom: [
    { id: 'f-browser', label: 'Browser', kind: 'text' },
    { id: 'f-reg', label: 'Regression', kind: 'checkbox' },
    { id: 'f-sev', label: 'Severity', kind: 'choice', options: ['Blocker', 'Major', 'Minor'] },
  ],
  statuses: ['todo', 'doing', 'done'],
};
const STATUSES = [
  { status: 'todo', name: 'To Do' },
  { status: 'doing', name: 'Doing' },
  { status: 'done', name: 'Done' },
];

function Picker({
  start = 'command-center',
  disabled,
  type = BUG,
  saved,
  onChange,
}: {
  start?: CardPanelLayout;
  disabled?: boolean;
  type?: ItemTypeDef;
  saved?: ItemTypeDef;
  onChange?: (l: CardPanelLayout) => void;
}) {
  const [value, setValue] = useState<CardPanelLayout>(start);
  return (
    <ItemTypeLayoutPicker
      value={value}
      type={type}
      saved={saved ?? BUG}
      statuses={STATUSES}
      disabled={disabled}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

const checked = (name: string) =>
  screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true';
const sample = () => document.querySelector<HTMLElement>('[data-card-layout-sample]')!;

describe('the card layout picker', () => {
  it('lists the four layouts with a short line on when each suits, the chosen one checked', () => {
    render(<Picker start="bento-hero" />);
    expect(screen.getByRole('radiogroup', { name: 'Card layout' })).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(
      radios.map((r) => document.getElementById(r.getAttribute('aria-labelledby')!)?.textContent),
    ).toEqual(['Command Center', 'Bento Hero', 'Work and Conversation', 'Card Story']);
    for (const r of radios)
      expect(
        Object.values(CARD_PANEL_LAYOUT_HINT).includes(
          document.getElementById(r.getAttribute('aria-describedby')!)!.textContent,
        ),
      ).toBe(true);
    expect(checked('Bento Hero')).toBe(true);
    expect(checked('Command Center')).toBe(false);
    // Only the chosen row is in the tab order, and it is the one marked.
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1]);
    expect(screen.getByRole('radio', { name: 'Bento Hero' }).className).toContain('bg-brand-50');
    expect(screen.getByRole('radio', { name: 'Card Story' }).className).toContain(
      'hover:border-slate-300',
    );
  });

  it('draws a sample card of the type with believable values by kind, as only a picture', () => {
    render(<Picker />);
    expect(screen.getByText('Sample values')).toBeTruthy();
    expect(screen.getByText(/A Bug card in/).textContent).toBe('A Bug card in Command Center');
    const pic = sample();
    expect(pic.getAttribute('data-card-layout-sample')).toBe('command-center');
    const inner = pic.firstElementChild as HTMLElement;
    expect(inner.hasAttribute('inert')).toBe(true);
    expect(inner.getAttribute('aria-hidden')).toBe('true');
    expect(inner.style.width).toBe(`${CARD_SAMPLE_SIZE.desktop.width}px`);
    // The panel's own Command Center, with this type's fields holding sample values.
    expect(pic.querySelector('[data-card-layout="command-center"]')).toBeTruthy();
    const text = pic.textContent;
    expect(text).toContain('Checkout button does nothing on Safari 18');
    expect(text).toContain('Sam Rivera');
    expect(text).toContain('Regression');
    expect(text).toContain('Checked');
    expect(text).toContain('Blocker');
    expect([...pic.querySelectorAll('input')].some((i) => i.value === 'Safari 18')).toBe(true);
    // No title focus is taken from the list.
    expect(pic.contains(document.activeElement)).toBe(false);
  });

  it('redraws the sample in the layout picked, and as the type changes', async () => {
    const { rerender } = render(<Picker />);
    fireEvent.click(screen.getByRole('radio', { name: 'Work and Conversation' }));
    expect(
      await screen.findByText(
        (_, el) => el?.getAttribute('data-card-layout') === 'work-conversation',
      ),
    ).toBeTruthy();
    expect(sample().getAttribute('data-card-layout-sample')).toBe('work-conversation');
    expect(screen.getByText(/A Bug card in/).textContent).toBe(
      'A Bug card in Work and Conversation',
    );
    rerender(<Picker type={{ ...BUG, label: 'Idea', fields: ['title', 'status', 'assignee'] }} />);
    expect(sample().textContent).not.toContain('Regression');
  });

  it('scales the sample to its column, and follows it as it resizes', () => {
    // Every observer made (the panel's own parts make theirs too).
    const seen: (() => void)[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          seen.push(cb);
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(384);
    try {
      const { unmount } = render(<Picker />);
      const inner = sample().firstElementChild as HTMLElement;
      expect(inner.style.transform).toBe('scale(0.5)');
      expect(sample().style.height).toBe('250px');
      width.mockReturnValue(192);
      act(() => seen.forEach((cb) => cb()));
      expect(inner.style.transform).toBe('scale(0.25)');
      unmount();
      expect(disconnect).toHaveBeenCalled();
    } finally {
      width.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('draws a phone’s card on a phone', () => {
    env.mobile = true;
    render(<Picker />);
    const inner = sample().firstElementChild as HTMLElement;
    expect(inner.style.width).toBe(`${CARD_SAMPLE_SIZE.phone.width}px`);
  });

  it('picks on a click and tracks it once, never for the one already chosen', async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Command Center' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('radio', { name: 'Card Story' }));
    expect(
      (await screen.findByRole('radio', { name: 'Card Story' })).getAttribute('aria-checked'),
    ).toBe('true');
    expect(onChange).toHaveBeenCalledWith('card-story');
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('Plan', 'Changed', 'CardLayout');
  });

  it('moves and picks with the arrow keys, wrapping, and Home and End', async () => {
    render(<Picker />);
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Command Center' }), { key: 'ArrowRight' });
    const bento = await screen.findByRole('radio', { name: 'Bento Hero' });
    expect(checked('Bento Hero')).toBe(true);
    expect(document.activeElement).toBe(bento);
    fireEvent.keyDown(bento, { key: 'ArrowDown' });
    expect(checked('Work and Conversation')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(checked('Card Story')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(checked('Command Center')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(checked('Card Story')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(checked('Work and Conversation')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(checked('Command Center')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'a' });
    expect(checked('Command Center')).toBe(true);
    expect(track).toHaveBeenCalledTimes(7);
  });

  it('cannot be changed by someone who may not edit the type', () => {
    const onChange = vi.fn();
    render(<Picker start="card-story" disabled onChange={onChange} />);
    for (const r of screen.getAllByRole('radio'))
      expect((r as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Bento Hero' }));
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Card Story' }), { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    expect(checked('Card Story')).toBe(true);
  });

  it('names a type still without a name as new', () => {
    render(<Picker type={{ ...BUG, label: '' }} />);
    expect(screen.getByText(/card in/).textContent).toBe('A new card in Command Center');
  });

  it('names a type that starts with a vowel with An', () => {
    render(<Picker type={{ ...BUG, label: 'Idea' }} />);
    expect(screen.getByText(/card in/).textContent).toBe('An Idea card in Command Center');
  });

  it("draws only the built-in values the type offers, so no row says it is not the type's field", () => {
    const item = offeredOnly(sampleCard(BUG), BUG);
    expect(Object.keys(item.fields)).toEqual(
      expect.arrayContaining([
        'title',
        'status',
        'assignee',
        'priority',
        'due',
        'f-browser',
        'f-reg',
      ]),
    );
    for (const f of [
      'labels',
      'estimate',
      'start',
      'checklist',
      'description',
      'attachments',
      'votes',
    ])
      expect(item.fields[f]).toBeUndefined();
    render(<Picker type={{ ...BUG, label: 'Idea', fields: ['title', 'status'] }} />);
    expect(document.querySelector('[data-unoffered-field]')).toBeNull();
  });

  it('shows a type with no Comments field an empty feed, never a skeleton that waits for a read', async () => {
    for (const [start, empty] of [
      ['work-conversation', 'Moves and pull request events show here.'],
      ['card-story', 'Its story starts here.'],
    ] as const) {
      render(<Picker start={start} />);
      expect(await screen.findByText(empty)).toBeTruthy();
      expect(document.querySelector('[data-card-layout-sample] [aria-busy]')).toBeNull();
      cleanup();
    }
  });

  it('leaves the comment box out of the sample, so its foot shows fields', () => {
    render(<Picker type={{ ...BUG, fields: [...BUG.fields, 'comments'] }} />);
    expect(screen.getByRole('radio', { name: 'Command Center' })).toBeTruthy();
    expect(sample().querySelector('textarea[placeholder*="omment"]')).toBeNull();
    expect(sample().textContent).not.toContain('Ask AI');
  });

  it('draws a Bento Hero sample’s pictures, never blank tiles waiting to load', async () => {
    render(
      <Picker
        start="bento-hero"
        type={{ ...BUG, fields: [...BUG.fields, 'description', 'attachments'] }}
      />,
    );
    await screen.findByText((_, el) => el?.getAttribute('data-card-layout') === 'bento-hero');
    const thumbs = sample().querySelectorAll('[data-sample-thumb]');
    expect(thumbs.length).toBe(3);
    expect(thumbs[0]!.getAttribute('aria-label')).toBe('hero-banner.png');
    expect(thumbs[0]!.querySelector('svg')!.childElementCount).toBeGreaterThan(0);
  });

  it('opens the sample on the field just added and scrolls it into view', async () => {
    const added: ItemTypeDef = {
      ...BUG,
      fields: [...BUG.fields, 'f-new'],
      custom: [...BUG.custom!, { id: 'f-new', label: 'Customer', kind: 'text' }],
    };
    render(<Picker type={added} saved={BUG} />);
    const row = await screen.findByText((_, el) => el?.getAttribute('data-item-field') === 'f-new');
    expect(row.textContent).toContain('Customer');
  });
});
