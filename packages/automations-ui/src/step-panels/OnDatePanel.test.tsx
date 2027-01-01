// @vitest-environment jsdom
// On a Date's panel (automations.md "Triggers every app has"): its day and time, an end only where the app has a step
// its opposite undoes, and what it says of a day past or an end before its start.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AutomationOnDate } from '@liveworkspace/automations';
import { onDatePanel } from './OnDatePanel';

afterEach(cleanup);

const DAY: AutomationOnDate = { kind: 'on_date', on: '2099-01-14', at: '09:00' };
function show(ends: boolean, trigger: AutomationOnDate = DAY) {
  const onChange = vi.fn();
  const Panel = onDatePanel(ends);
  render(
    <Panel
      trigger={trigger}
      onChange={onChange}
      outline={null}
      timeZone="Europe/London"
      conditions={0}
    />,
  );
  return onChange;
}

describe('On a Date', () => {
  it('sets the day and the time, and names whose time it is', () => {
    const onChange = show(false);
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '2099-02-01' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...DAY, on: '2099-02-01' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Time' }), {
      target: { value: '17:15' },
    });
    expect(onChange).toHaveBeenLastCalledWith({ ...DAY, at: '17:15' });
    expect(screen.getByText('Times are Europe/London.')).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByText('It runs once, on that day.')).toBeTruthy();
  });

  it('takes an end where the app has one, two weeks on until it is picked, and lets it go', () => {
    const onChange = show(true);
    fireEvent.click(screen.getByRole('switch', { name: /Has an End/ }));
    const until = { on: '2099-01-28', at: '09:00' };
    expect(onChange).toHaveBeenLastCalledWith({ ...DAY, until });
    cleanup();
    const again = show(true, { ...DAY, until });
    expect(screen.getByText('It runs twice: at the start and at the end.')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: /Has an End/ }));
    expect(again).toHaveBeenLastCalledWith(DAY);
  });

  it('says when an end comes before the start, and when the day has passed', () => {
    show(true, { ...DAY, until: { on: '2099-01-13', at: '09:00' } });
    expect(screen.getByText('The end comes before the start.')).toBeTruthy();
    cleanup();
    show(false, { ...DAY, on: '2020-01-01' });
    expect(screen.getByText('That day has passed.')).toBeTruthy();
  });
});

describe('every year', () => {
  const repeats = () => screen.getByRole('combobox', { name: 'Repeats' });
  it('is offered in every app, and goes again when set to once', () => {
    const onChange = show(false);
    fireEvent.change(repeats(), { target: { value: 'year' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...DAY, yearly: true });
    cleanup();
    const again = show(false, { ...DAY, yearly: true });
    expect(screen.getByText('It runs once a year, on that day.')).toBeTruthy();
    fireEvent.change(repeats(), { target: { value: 'once' } });
    expect(again).toHaveBeenLastCalledWith(DAY);
  });

  it('warns of an end that runs into the next year’s start', () => {
    show(true, { ...DAY, yearly: true, until: { on: '2100-01-14', at: '09:00' } });
    expect(screen.getByText('The end runs into next year’s start.')).toBeTruthy();
  });
});
