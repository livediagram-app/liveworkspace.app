// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { FormLinkResponse } from '@liveplanner/api-schema';
import type { FormLinkState } from '@/hooks/forms/useFormLink';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));

import { FormStatusBar } from './FormStatusBar';

// docs/specs/030-forms/forms.md "Hearing about responses": a published form taking no responses shows an Editor the
// red Not Taking Responses after the count, saying why and opening where it is fixed; Participants and Viewers see
// the state pill alone.

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const state = (data: Partial<FormLinkResponse> | null): FormLinkState =>
  ({
    status: 'ready',
    link: data && {
      link: { code: 'c', open: false, createdAt: 0 },
      responses: 0,
      unseen: 0,
      suspendedAt: null,
      canPublish: true,
      ...data,
    },
  }) as unknown as FormLinkState;

const warning = () => screen.queryByText('Not Taking Responses');

describe('FormStatusBar, Not Taking Responses', () => {
  it('shows an Editor why, in the state place, and opens Share Form for the switch', () => {
    const onNotTaking = vi.fn();
    render(
      <FormStatusBar
        link={state({})}
        problem={null}
        canEdit
        onFix={() => {}}
        onNotTaking={onNotTaking}
      />,
    );
    const button = screen.getByRole('button', { name: /^Not Taking Responses\. Accepting/ });
    // In the state's place, before the count, inside the same bar, and never beside Closed.
    const bar = button.closest('[data-form-status]')!;
    expect(bar.textContent.indexOf('Not Taking Responses')).toBeLessThan(
      bar.textContent.indexOf('responses'),
    );
    expect(bar.textContent).not.toContain('Closed');
    expect(button.className).toContain('text-red-700');
    expect(button.className).toContain('dark:text-red-300');
    fireEvent.click(button);
    expect(onNotTaking).toHaveBeenCalledWith('share');
    expect(track).toHaveBeenCalledWith('Form', 'Opened', 'NotTakingSwitchedOff');
  });

  it('opens Settings past Close On', () => {
    const onNotTaking = vi.fn();
    render(
      <FormStatusBar
        link={state({ link: { code: 'c', open: true, createdAt: 0 } })}
        problem={null}
        closedBy="closes_at"
        canEdit
        onFix={() => {}}
        onNotTaking={onNotTaking}
      />,
    );
    // The switch is on but the time has passed: one red state says so, not Closed beside it.
    expect(screen.queryByText('Closed')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Close On time has passed/ }));
    expect(onNotTaking).toHaveBeenCalledWith('settings');
  });

  it('warns of a suspended link too', () => {
    render(
      <FormStatusBar
        link={state({ link: null, suspendedAt: 5 })}
        problem={null}
        canEdit
        onFix={() => {}}
        onNotTaking={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: /suspended after reports/ })).toBeTruthy();
  });

  it('only says, with nothing to open, for a full project with no responses tab', () => {
    render(
      <FormStatusBar
        link={state({ link: { code: 'c', open: true, createdAt: 0 } })}
        problem={null}
        full
        canEdit
        onFix={() => {}}
        onNotTaking={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /Not Taking Responses/ })).toBeNull();
    expect(screen.getByRole('status', { name: /holds as many cards/ })).toBeTruthy();
  });

  it('says nothing while taking responses, unpublished, or to someone who may not edit', () => {
    const bar = (data: Partial<FormLinkResponse> | null, canEdit = true) =>
      render(
        <FormStatusBar
          link={state(data)}
          problem={null}
          canEdit={canEdit}
          onFix={() => {}}
          onNotTaking={vi.fn()}
        />,
      );
    bar({ link: { code: 'c', open: true, createdAt: 0 } });
    expect(warning()).toBeNull();
    cleanup();
    bar({ link: null });
    expect(warning()).toBeNull();
    cleanup();
    bar({}, false);
    expect(warning()).toBeNull();
    expect(screen.getByText('Closed')).toBeTruthy();
  });
});

describe('FormStatusBar, the count', () => {
  // docs/specs/004-interface-design/touch-targets.md: the count is a 20px line of text that opens the responses, so
  // on a touch screen its tap area reaches 44px tall.
  it("takes a finger's tap area when it opens the responses", () => {
    render(
      <FormStatusBar
        link={state({ responses: 3 })}
        problem={null}
        canEdit
        onFix={() => {}}
        onOpenResponses={() => {}}
      />,
    );
    const count = screen.getByRole('button', { name: /3 responses/ });
    expect(count.className.split(' ')).toEqual(
      expect.arrayContaining(['relative', 'touch-target-y']),
    );
  });
});

// docs/specs/030-forms/forms.md "The Summary": its switch sits after the count, for whoever reaches the responses.
describe('FormStatusBar, Summary', () => {
  it('shows the switch only where there is a Summary, pressed while it shows', () => {
    const toggle = vi.fn();
    const { rerender } = render(
      <FormStatusBar link={state({})} problem={null} canEdit={false} onFix={() => {}} />,
    );
    expect(screen.queryByRole('button', { name: 'Summary' })).toBeNull();
    rerender(
      <FormStatusBar
        link={state({})}
        problem={null}
        canEdit={false}
        onFix={() => {}}
        summary={{ on: false, toggle }}
      />,
    );
    const button = screen.getByRole('button', { name: 'Summary' });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(button);
    expect(toggle).toHaveBeenCalledTimes(1);
    rerender(
      <FormStatusBar
        link={state({})}
        problem={null}
        canEdit={false}
        onFix={() => {}}
        summary={{ on: true, toggle }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Summary' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });
});

// docs/specs/030-forms/forms.md "Hearing about responses" (Work Tracker 1805): on a phone an Editor's bar is two rows,
// so nothing is cut off at 390 or 320 px and every action is in reach.
describe('FormStatusBar on a phone', () => {
  const phone = (
    over: Partial<Parameters<typeof FormStatusBar>[0]['phoneActions'] & object> = {},
  ) => ({
    preview: false,
    togglePreview: vi.fn(),
    published: true,
    onShare: vi.fn(),
    ...over,
  });

  it('puts the state and count on one row and Summary, Preview, Share Form and Settings on the next', () => {
    const actions = phone();
    const toggle = vi.fn();
    render(
      <FormStatusBar
        link={state({ link: { code: 'c', open: true, createdAt: 0 }, responses: 1 })}
        problem={null}
        canEdit
        onFix={() => {}}
        summary={{ on: false, toggle }}
        controls={<button type="button">Settings</button>}
        phoneActions={actions}
      />,
    );
    const bar = document.querySelector('[data-form-status]')!;
    expect(bar.className).toContain('flex-col');
    const row = bar.querySelector('[data-form-phone-actions]')!;
    // The first row wraps rather than swiping or cutting off, and holds no action.
    const first = bar.firstElementChild!;
    expect(first.className).toContain('flex-wrap');
    expect(first.className).not.toContain('overflow-x-auto');
    expect(first.textContent).toContain('Accepting Responses');
    expect(first.textContent).toContain('1 response');
    expect(first.querySelector('button[aria-pressed]')).toBeNull();
    // Every action, in order, in the second row, each named whole.
    const names = Array.from(row.querySelectorAll('button')).map(
      (b) => b.getAttribute('aria-label') ?? b.textContent,
    );
    expect(names).toEqual(['Summary', 'Preview', 'Share Form', 'Settings']);
    fireEvent.click(screen.getByRole('button', { name: 'Summary' }));
    expect(toggle).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(actions.togglePreview).toHaveBeenCalledTimes(1);
    const share = screen.getByRole('button', { name: 'Share Form' });
    expect(share.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(share);
    expect(actions.onShare).toHaveBeenCalledTimes(1);
    // Below 380 px the glyphs stand alone, their words kept for screen readers; never clipped, so no descender is cut.
    const words = row.querySelectorAll('span.whitespace-nowrap');
    expect(words.length).toBe(3);
    for (const word of words) {
      expect(word.className).toContain('max-[379px]:sr-only');
      expect(word.className).not.toContain('truncate');
    }
    // Equal quarters: a grid, not padded flex items beside an unpadded cog wrapper.
    expect(row.className).toContain('auto-cols-fr');
  });

  it('reads Edit Form while previewing, pressed, with no Settings', () => {
    const actions = phone({ preview: true, published: false });
    render(
      <FormStatusBar
        link={state(null)}
        problem={null}
        canEdit
        onFix={() => {}}
        phoneActions={actions}
      />,
    );
    const edit = screen.getByRole('button', { name: 'Edit Form' });
    expect(edit.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Share Form' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    expect(screen.queryByRole('button', { name: 'Summary' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Settings/ })).toBeNull();
  });

  it('keeps one row on a desktop, or for someone who may not edit', () => {
    render(
      <FormStatusBar
        link={state({})}
        problem={null}
        canEdit={false}
        onFix={() => {}}
        summary={{ on: false, toggle: vi.fn() }}
      />,
    );
    const bar = document.querySelector('[data-form-status]')!;
    expect(bar.className).not.toContain('flex-col');
    expect(bar.querySelector('[data-form-phone-actions]')).toBeNull();
    expect(bar.firstElementChild!.className).toContain('overflow-x-auto');
    expect(screen.getByRole('button', { name: 'Summary' })).toBeTruthy();
  });
});
