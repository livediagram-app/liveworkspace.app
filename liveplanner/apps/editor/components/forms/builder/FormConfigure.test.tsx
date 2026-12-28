// @vitest-environment jsdom
// Configure Form (docs/specs/026-plan/configure.md, docs/specs/030-forms/forms.md "Responses Go To and Settings"): its
// presets over a Fine-Tune tile per part, opened on the part asked for, once.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { FormDefinition } from '@liveplanner/forms';
import { createShape, type Tab } from '@liveplanner/project';
import type { FormLinkState } from '@/hooks/forms/useFormLink';
import { requestOpenOn } from '@/lib/settings-open-on';
import { FormBuilderContext, type FormBuilderValue } from './form-builder-context';
import { FormConfigure } from './FormConfigure';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
const track = vi.fn();
vi.mock('@/components/plan/track-board-setup', () => ({
  trackSetup: (p: string) => {
    track(p);
  },
}));
const relaunch = vi.fn();
vi.mock('@/lib/form-tour', () => ({
  requestFormTourRelaunch: () => {
    relaunch();
  },
}));
// The parts are tested where they live; here, only where each shows.
vi.mock('./DestinationPicker', () => ({ DestinationPicker: () => <p>Picker</p> }));
vi.mock('./FormSettingsParts', () => ({
  FormTakingResponses: () => <p>Taking</p>,
  FormLayoutSettings: () => <p>Width</p>,
  FormMessages: () => <p>Your Messages</p>,
}));
afterEach(() => {
  cleanup();
  track.mockReset();
  relaunch.mockReset();
});

const board = (id: string, name: string, status: string): Tab => ({
  id,
  name,
  kind: 'board',
  elements: [
    {
      ...createShape('plan-board', 0, 0),
      planBoard: {
        title: name,
        columns: [{ id: status, status, name: status }],
        swimlaneBy: 'none',
        cardFields: [],
        hideWriting: false,
      },
    },
  ],
});
const TABS = [board('b1', 'Bugs', 'new'), board('b2', 'Triage', 'triage')];

const BUG = { id: 'bug', label: 'Bug', fields: ['title', 'status'] };

function show(form: Partial<FormDefinition> = {}, link: Partial<FormLinkState> = {}) {
  let current = { v: 1, sections: [], ...form } as FormDefinition;
  const changeForm = vi.fn((f: (d: FormDefinition) => FormDefinition) => {
    current = f(current);
  });
  const onClose = vi.fn();
  const value = {
    form: current,
    types: [BUG],
    actions: { changeForm },
  } as unknown as FormBuilderValue;
  render(
    <FormBuilderContext.Provider value={value}>
      <FormConfigure tabs={TABS} link={link as FormLinkState} onClose={onClose} />
    </FormBuilderContext.Provider>,
  );
  return { changeForm, onClose, now: () => current };
}
const tile = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

describe('Configure Form', () => {
  it('says how each part stands, nothing open at first', () => {
    show({
      destination: { tabId: 'b1', typeId: 'bug', status: 'new' },
      width: 'wide',
      confirmation: 'Thanks',
    } as Partial<FormDefinition>);
    expect(screen.getByRole('dialog', { name: 'Configure Form' })).toBeTruthy();
    expect(tile('Responses Go To').textContent).toContain('Bugs');
    expect(tile('Taking Responses').textContent).toContain('Not published yet');
    expect(tile('Layout').textContent).toContain('Wide');
    expect(tile('Messages').textContent).toContain('Your own messages');
    for (const name of ['Responses Go To', 'Taking Responses', 'Layout', 'Messages'])
      expect(tile(name).getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(tile('Messages'));
    expect(screen.getByText('Your Messages')).toBeTruthy();
  });

  it('names the board its cards show on now, not the one they were last seen on', () => {
    show({ destination: { tabId: 'b1', typeId: 'bug', status: 'triage' } });
    expect(tile('Responses Go To').textContent).toContain('Triage');
  });

  it('opens on the part its press asked for, once', () => {
    requestOpenOn('form', 'destination');
    show();
    expect(tile('Responses Go To').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Picker')).toBeTruthy();
    expect(tile('Responses Go To').textContent).toContain('Not chosen yet');
    cleanup();
    show();
    expect(tile('Responses Go To').getAttribute('aria-expanded')).toBe('false');
  });

  it('applies a preset to its settings only, as one change', () => {
    const s = show({
      sections: [{ id: 'q', questions: [] }],
    } as unknown as Partial<FormDefinition>);
    fireEvent.click(screen.getByRole('button', { name: /^Sign-Up Sheet/ }));
    expect(s.changeForm).toHaveBeenCalledOnce();
    expect(s.now()).toMatchObject({ limit: 50, sections: [{ id: 'q' }] });
    expect(track).toHaveBeenCalledWith('Preset.Form.sign-up');
  });

  it('runs the Forms tour again from Show Me Around, closing first', () => {
    const s = show();
    fireEvent.click(screen.getByRole('button', { name: 'Show Me Around' }));
    expect(s.onClose).toHaveBeenCalled();
    expect(relaunch).toHaveBeenCalled();
  });
});
