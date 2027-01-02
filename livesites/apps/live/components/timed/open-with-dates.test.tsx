// @vitest-environment jsdom
// The three ready-made rules with dates open in the timed changes' window (docs/specs/013-workspace/automations.md "The
// screen"), and no other does.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SITE_TEMPLATES } from '@livesites/design/automations';
import { openWithDates } from './open-with-dates';
import { closeTimed, useTimedOpen, type TimedOpen } from './timed-store';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
afterEach(() => {
  cleanup();
  closeTimed();
});
let opened: TimedOpen | null;
function Opened() {
  opened = useTimedOpen(); // oxlint-disable-line react/globals -- a probe
  return null;
}
const body = (id: string) =>
  SITE_TEMPLATES.find((t) => t.id === id)!.build({ tabs: [], people: [], timeZone: 'UTC' }).body;

describe('a template with dates', () => {
  it.each([
    ['holidays', { form: 'holidays', name: 'Closed for the Holidays' }],
    ['sale', { form: 'holidays', name: 'Sale or Offer' }],
    ['summer-hours', { form: 'part', name: 'Summer Opening Hours', hours: expect.any(String) }],
  ])('%s opens there, its parts left to the page', (id, want) => {
    render(<Opened />);
    act(() => expect(openWithDates(id, body(id))).toBe(true));
    expect(opened).toMatchObject({ kind: 'form', ...want, start: { parts: [] } });
  });

  it('no other does', () => {
    render(<Opened />);
    for (const t of SITE_TEMPLATES)
      if (!['holidays', 'sale', 'summer-hours'].includes(t.id))
        expect(openWithDates(t.id, body(t.id)), t.id).toBe(false);
    expect(opened).toBeNull();
  });
});
