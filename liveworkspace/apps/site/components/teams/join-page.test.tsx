// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JoinPage } from './JoinPage';

// A team's join link (liveworkspace/docs/specs/010-site/site.md "Joining and declining"): the team's name, its
// organisation and how many are in it, before anything else.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../Header', () => ({ Header: () => null }));
vi.mock('../Footer', () => ({ Footer: () => null }));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  window.history.replaceState(null, '', '/join?token=abc');
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            teamId: 't1',
            teamName: 'צוות',
            organisation: '\u202Eevil org',
            memberCount: 3,
            signedIn: true,
            alreadyMember: false,
          }),
          { status: 200 },
        ),
      ),
    ),
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('JoinPage', () => {
  it('calls someone’s My Work a space, never a team, to whoever is joining it', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          teamId: 'my_user_ada',
          teamName: 'Ada’s My Work',
          organisation: null,
          memberCount: 1,
          signedIn: true,
          alreadyMember: false,
        }),
        { status: 200 },
      ),
    );
    act(() => root.render(<JoinPage />));
    await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(container.textContent).toContain('A space is the same in every liveworkspace app');
    expect(container.textContent).not.toContain('A team is the same');
  });

  it('isolates the organisation, so its direction never turns the member count around', async () => {
    act(() => root.render(<JoinPage />));
    await act(async () => new Promise((r) => setTimeout(r, 0)));
    const bdi = container.querySelector('p bdi');
    expect(bdi?.textContent).toBe('\u202Eevil org');
    expect(bdi?.parentElement?.textContent).toBe('\u202Eevil org · 3 members');
  });

  it('lets Join go when Back brings the page out of the browser’s cache', async () => {
    act(() => root.render(<JoinPage />));
    await act(async () => new Promise((r) => setTimeout(r, 0)));
    const join = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.startsWith('Join'),
    )!;
    await act(async () => {
      join.click();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(join.getAttribute('aria-busy')).toBe('true');
    const back = new Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    act(() => void window.dispatchEvent(back));
    expect(join.getAttribute('aria-busy')).not.toBe('true');
  });

  it('breaks a long organisation and team name anywhere, so a name with no spaces wraps inside the card', async () => {
    act(() => root.render(<JoinPage />));
    await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(container.querySelector('p bdi')?.parentElement?.className).toMatch(/\bwrap-anywhere\b/);
    expect(container.querySelector('h1')?.className).toMatch(/\bwrap-anywhere\b/);
    // Join names the team too: its label wraps rather than pushing the card wider than a phone.
    const join = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.startsWith('Join'),
    );
    expect(join?.className).toMatch(/\bwrap-anywhere\b/);
    expect(join?.className).toMatch(/\bmin-w-0\b/);
  });

  it('isolates the team’s name in its heading and on Join, so a right-to-left name keeps the button the right way round', async () => {
    act(() => root.render(<JoinPage />));
    await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(container.querySelector('h1 bdi')?.textContent).toBe('צוות');
    const join = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.startsWith('Join'),
    );
    expect(join?.textContent).toBe('Join \u2068צוות\u2069');
  });

  it('holds its header, card and footer in a column at least the window high, so a short page keeps its footer at the foot', async () => {
    act(() => root.render(<JoinPage />));
    await act(async () => new Promise((r) => setTimeout(r, 0)));
    const shell = container.querySelector('[data-join-shell]')!;
    expect(shell.className).toContain('min-h-dvh');
    expect(shell.className).toContain('flex-col');
    expect(shell.querySelector(':scope > main')?.className).toContain('flex-1');
  });
});
