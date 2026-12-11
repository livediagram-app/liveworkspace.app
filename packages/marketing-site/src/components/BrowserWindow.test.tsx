// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrowserWindow, workAddress } from './BrowserWindow';

describe('workAddress', () => {
  it('writes the site, the route and a ten-character id made from the name', () => {
    const address = workAddress('livediagram.app', 'document', 'Sign-up flow');
    expect(address).toMatch(/^livediagram\.app\/document\/[a-km-zA-HJ-NP-Z2-9]{10}$/);
  });

  it('gives a name the same id every time, and different names different ids', () => {
    expect(workAddress('a.app', 'd', 'Launch')).toBe(workAddress('a.app', 'd', 'Launch'));
    expect(workAddress('a.app', 'd', 'Launch')).not.toBe(workAddress('a.app', 'd', 'Launch plan'));
  });
});

describe('BrowserWindow', () => {
  it('shows the host strong and the path faint, drawn from attributes, around the screen it is given', () => {
    const { container, getByText } = render(
      <BrowserWindow address="liveplanner.app/project/abc" label="A launch plan's board">
        <p>The board</p>
      </BrowserWindow>,
    );
    const host = container.querySelector('[data-mock="liveplanner.app"]')!;
    const path = container.querySelector('[data-mock="/project/abc"]')!;
    expect(host.className).toContain('font-medium');
    expect(host.className).toContain('before:content-[attr(data-mock)]');
    expect(path.className).toContain('text-slate-400');
    // Drawn by CSS: none of the address is the page's text.
    expect(container.textContent).not.toContain('liveplanner.app');
    expect(getByText('The board')).toBeTruthy();
  });

  // Work Tracker 1689: a window is one picture, named by its label, with nothing inside it read out.
  it('is one image named by its label, everything inside hidden and kept out of snippets', () => {
    const { getByRole, getByText } = render(
      <BrowserWindow
        address="livediagram.app/document/x"
        label="A flowchart, three people editing it"
      >
        <p>Beta launch</p>
      </BrowserWindow>,
    );
    const window = getByRole('img', { name: 'A flowchart, three people editing it' });
    expect(window.hasAttribute('data-nosnippet')).toBe(true);
    expect(getByText('Beta launch').closest('[aria-hidden]')).not.toBeNull();
    expect(window.querySelectorAll(':scope > :not([aria-hidden])')).toHaveLength(0);
  });

  it('shows a bare host with no path', () => {
    const { container } = render(
      <BrowserWindow address="livedesign.app" label="A logo" className="extra">
        <span />
      </BrowserWindow>,
    );
    expect(container.querySelector('[data-mock="livedesign.app"]')).toBeTruthy();
    expect(container.querySelectorAll('[data-mock]')).toHaveLength(1);
  });
});
