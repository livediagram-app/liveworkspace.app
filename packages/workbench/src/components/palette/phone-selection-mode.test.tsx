// @vitest-environment jsdom
// The selection mode in the phone's Apps drawer (liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md "The app's
// section"; Work Tracker 1989): listed only while a drawer is offered on a phone and the strip offers a picker, only the
// modes the person can enter now (nothing disabled), after the app's own section, the current one checked, a press
// switching and closing the drawer.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Fragment } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const viewport = vi.hoisted(() => ({ phone: true }));
vi.mock('../../hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => viewport.phone,
}));

import {
  PhoneAppsSectionClose,
  resetPhoneAppsSectionForTests,
  usePhoneAppsSection,
  usePhoneAppsSectionNodes,
  usePublishPhoneAppsDrawer,
} from '../chrome/phone-apps/phone-apps-section';
import type { PaletteDropdownOption } from './PaletteDropdown';
import { phoneSelectionChoices, usePhoneSelectionModeSection } from './phone-selection-mode';

const glyph = <svg />;
const opt = (id: string, label: string, extra: Partial<PaletteDropdownOption> = {}) => ({
  id,
  label,
  icon: glyph,
  ...extra,
});
// An empty canvas's options: only Select and Hand may be entered; Zen acts.
const EMPTY: PaletteDropdownOption[] = [
  opt('select', 'Select'),
  opt('pan', 'Hand'),
  opt('eraser', 'Eraser', { disabled: true }),
  opt('laser', 'Laser', { disabled: true }),
  opt('zen', 'Zen'),
];
// A Participant's set (the palette's PARTICIPANT_CANVAS_TOOLS), on a canvas with content.
const PARTICIPANT: PaletteDropdownOption[] = [
  opt('select', 'Select'),
  opt('pan', 'Hand'),
  opt('laser', 'Laser'),
];

const close = vi.fn();
const onChange = vi.fn();

function Strip(props: {
  options: PaletteDropdownOption[];
  value: string;
  offered?: boolean;
  drawer?: boolean;
}) {
  usePublishPhoneAppsDrawer(props.drawer ?? true);
  const said = usePhoneSelectionModeSection({
    options: props.options,
    value: props.value,
    onChange,
    offered: props.offered ?? true,
    actions: ['zen'],
  });
  return (
    <>
      <span data-testid="said" data-said={String(said)} />
      {said ? null : <button type="button">Selection mode</button>}
    </>
  );
}
function AppSection() {
  usePhoneAppsSection(<p>Editor mode</p>, true);
  return null;
}
function Drawer() {
  return (
    <div data-testid="drawer">
      {usePhoneAppsSectionNodes().map((node, i) => (
        <PhoneAppsSectionClose key={i} value={close}>
          <Fragment>{node}</Fragment>
        </PhoneAppsSectionClose>
      ))}
    </div>
  );
}

beforeEach(() => {
  viewport.phone = true;
  close.mockReset();
  onChange.mockReset();
});
afterEach(() => {
  cleanup();
  act(() => resetPhoneAppsSectionForTests());
});

const group = () => screen.queryByRole('radiogroup', { name: 'Selection mode' });

describe('the selection mode in the Apps drawer', () => {
  it('lists only the modes that can be entered now, nothing disabled, Zen as a button', () => {
    render(
      <>
        <Strip options={EMPTY} value="select" />
        <Drawer />
      </>,
    );
    expect(screen.getByTestId('said').dataset.said).toBe('true');
    expect(screen.queryByRole('button', { name: 'Selection mode' })).toBeNull();
    const radios = within(group()!).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['Select', 'Hand']);
    expect(radios[0]!.getAttribute('aria-checked')).toBe('true');
    expect(radios[1]!.getAttribute('aria-checked')).toBe('false');
    const zen = within(group()!).getByRole('button', { name: 'Zen' });
    expect(zen.hasAttribute('aria-checked')).toBe(false);
    expect(within(group()!).queryByText('Eraser')).toBeNull();
    expect(group()!.querySelector('[disabled], [aria-disabled]')).toBeNull();
  });

  it('lists a Participant’s modes alone', () => {
    render(
      <>
        <Strip options={PARTICIPANT} value="laser" />
        <Drawer />
      </>,
    );
    const radios = within(group()!).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['Select', 'Hand', 'Laser']);
    expect(radios[2]!.getAttribute('aria-checked')).toBe('true');
  });

  it('switches straight away and closes the drawer; the current one does nothing', () => {
    render(
      <>
        <Strip options={PARTICIPANT} value="select" />
        <Drawer />
      </>,
    );
    fireEvent.click(within(group()!).getByRole('radio', { name: 'Hand' }));
    expect(close).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('pan');
    fireEvent.click(within(group()!).getByRole('radio', { name: 'Select' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('comes after the app’s own section (Editor mode first)', () => {
    render(
      <>
        <Strip options={PARTICIPANT} value="select" />
        <AppSection />
        <Drawer />
      </>,
    );
    const drawer = screen.getByTestId('drawer');
    const editor = within(drawer).getByText('Editor mode');
    expect(
      editor.compareDocumentPosition(group()!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('follows the options as they change: something drawn offers the rest', () => {
    const { rerender } = render(
      <>
        <Strip options={EMPTY} value="select" />
        <Drawer />
      </>,
    );
    rerender(
      <>
        <Strip options={EMPTY.map((o) => ({ ...o, disabled: false }))} value="pan" />
        <Drawer />
      </>,
    );
    const radios = within(group()!).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['Select', 'Hand', 'Eraser', 'Laser']);
    expect(radios[1]!.getAttribute('aria-checked')).toBe('true');
  });

  type Case = { phone?: boolean; drawer?: boolean; offered?: boolean };
  it.each<[string, Case]>([
    ['off a phone', { phone: false }],
    ['with no drawer offered (a frame’s Back in its place)', { drawer: false }],
    ['where the strip offers no picker (an event-storming board)', { offered: false }],
  ])('stays on the strip %s', (_, c) => {
    viewport.phone = c.phone ?? true;
    render(
      <>
        <Strip options={PARTICIPANT} value="select" offered={c.offered} drawer={c.drawer} />
        <Drawer />
      </>,
    );
    expect(screen.getByTestId('said').dataset.said).toBe('false');
    expect(group()).toBeNull();
    expect(screen.getByRole('button', { name: 'Selection mode' })).toBeTruthy();
  });

  it('draws no empty section when nothing can be entered', () => {
    render(
      <>
        <Strip options={[opt('eraser', 'Eraser', { disabled: true })]} value="select" />
        <Drawer />
      </>,
    );
    expect(group()).toBeNull();
  });
});

describe('phoneSelectionChoices', () => {
  it('drops the disabled and marks the actions', () => {
    expect(phoneSelectionChoices(EMPTY, ['zen']).map((c) => [c.id, !!c.action])).toEqual([
      ['select', false],
      ['pan', false],
      ['zen', true],
    ]);
    expect(phoneSelectionChoices([{ id: 'x', label: 'X' }])[0]!.icon).toBeNull();
  });
});
