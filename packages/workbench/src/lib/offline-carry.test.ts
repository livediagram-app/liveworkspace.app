// @vitest-environment jsdom
// The editors' side of Offline coming along (liveworkspace/docs/specs/004-index/one-explorer.md "Offline comes
// along", Work Tracker 2018): a followed door to the Explorer is rewritten as it is followed, nothing else is.
import { afterEach, describe, expect, it } from 'vitest';
import { writeThisBrowser } from '@liveworkspace/explorer/this-browser';
import { carryToExplorer, startOfflineCarry } from './offline-carry';

const MAP = {
  id: 'm1',
  title: 'Untitled Mind Map',
  createdAt: 1,
  updatedAt: 2,
  lastOpenedAt: 3,
  trashedAt: null,
};

let stop: (() => void) | null = null;
afterEach(() => {
  stop?.();
  stop = null;
  document.body.innerHTML = '';
  localStorage.clear();
});

function link(href: string, attrs: Record<string, string> = {}): HTMLAnchorElement {
  const a = document.createElement('a');
  a.setAttribute('href', href);
  for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
  a.textContent = 'Explorer';
  // Never follow it under jsdom.
  a.addEventListener('click', (e) => e.preventDefault());
  document.body.append(a);
  return a;
}

const follow = (el: Element, init: MouseEventInit & { type?: string } = {}) =>
  el.dispatchEvent(
    new MouseEvent(init.type ?? 'click', { bubbles: true, cancelable: true, button: 0, ...init }),
  );

describe('carryToExplorer', () => {
  it('leaves every address as it is while no app carries', () => {
    expect(carryToExplorer('/explorer')).toBe('/explorer');
  });

  it('carries the app’s list once its boot has started, and sends an Offline item’s door to Offline', () => {
    writeThisBrowser('livediagram', [MAP]);
    stop = startOfflineCarry('livediagram');
    expect(carryToExplorer('/explorer')).toMatch(/\/explorer#lw-offline=/);
    expect(carryToExplorer('/explorer?item=m1')).toBe(
      `${window.location.origin}/explorer/offline?item=m1`,
    );
    stop();
    stop = null;
    expect(carryToExplorer('/explorer')).toBe('/explorer');
  });
});

describe('startOfflineCarry', () => {
  it('rewrites a clicked door as it is followed, with the list as it is then', () => {
    stop = startOfflineCarry('livediagram');
    // Drawn before the item was made.
    const door = link('/explorer?item=m1');
    writeThisBrowser('livediagram', [MAP]);
    follow(door.appendChild(document.createElement('span')));
    expect(door.getAttribute('href')).toBe(`${window.location.origin}/explorer/offline?item=m1`);
    const home = link('/explorer');
    follow(home);
    expect(home.getAttribute('href')).toMatch(/\/explorer#lw-offline=/);
  });

  it('puts the link back once followed, so the next follow reads the list as it is then', async () => {
    stop = startOfflineCarry('livediagram');
    const door = link('/explorer?item=m1');
    writeThisBrowser('livediagram', [MAP]);
    follow(door, { type: 'auxclick', button: 1 });
    expect(door.getAttribute('href')).toBe(`${window.location.origin}/explorer/offline?item=m1`);
    await new Promise((done) => setTimeout(done, 0));
    expect(door.getAttribute('href')).toBe('/explorer?item=m1');
    // Synced since: no longer Offline.
    writeThisBrowser('livediagram', []);
    follow(door);
    expect(door.getAttribute('href')).toMatch(/\/explorer\?item=m1#lw-offline=/);
  });

  it('rewrites a middle click (a new tab) too, but not a right click, a download or another page', () => {
    writeThisBrowser('livediagram', [MAP]);
    stop = startOfflineCarry('livediagram');
    const tab = link('/explorer');
    follow(tab, { type: 'auxclick', button: 1 });
    expect(tab.getAttribute('href')).toMatch(/lw-offline=/);
    const right = link('/explorer');
    follow(right, { type: 'auxclick', button: 2 });
    follow(right, { button: 2 });
    expect(right.getAttribute('href')).toBe('/explorer');
    const download = link('/explorer', { download: '' });
    follow(download);
    expect(download.getAttribute('href')).toBe('/explorer');
    const other = link('/document/m1');
    follow(other);
    expect(other.getAttribute('href')).toBe('/document/m1');
    // A click something else already took.
    const taken = link('/explorer');
    window.addEventListener('click', (e) => e.preventDefault(), { capture: true, once: true });
    follow(taken);
    expect(taken.getAttribute('href')).toBe('/explorer');
  });

  it('ignores a click on no link, and stops listening when stopped', () => {
    stop = startOfflineCarry('livediagram');
    follow(document.body);
    const door = link('/explorer');
    stop();
    stop = null;
    follow(door);
    expect(door.getAttribute('href')).toBe('/explorer');
  });
});

describe('OfflineCarryBoot', () => {
  it('carries while mounted and stops once unmounted', async () => {
    const { render } = await import('@testing-library/react');
    const { createElement } = await import('react');
    const { OfflineCarryBoot } = await import('../components/providers/OfflineCarryBoot');
    writeThisBrowser('livediagram', [MAP]);
    const view = render(createElement(OfflineCarryBoot, { app: 'livediagram' }));
    expect(carryToExplorer('/explorer')).toMatch(/lw-offline=/);
    view.unmount();
    expect(carryToExplorer('/explorer')).toBe('/explorer');
  });
});
