import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createContext, use, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App } from '@liveworkspace/index-client';
import { FOURTEEN_APPS } from '@liveworkspace/sites/fourteen-apps-testing';
import { HeaderScope } from './HeaderScope';

// The header's Which Apps (liveworkspace/docs/specs/004-index/one-explorer.md "Which Apps, by category").
vi.mock('./context', () => ({ useExplorer: () => use(Given) }));
const Given = createContext<Record<string, unknown>>({});

function Host({
  start,
  from,
  ...props
}: {
  start: readonly App[] | null;
  from: App | null;
  sites?: typeof FOURTEEN_APPS;
}) {
  const [apps, setApps] = useState(start);
  const given = {
    apps,
    setApps,
    app: from ?? 'livediagram',
    inApp: from !== null,
    renderAppLogo: (app: string) => <i data-logo={app} />,
  };
  return (
    <Given value={given}>
      <HeaderScope {...props} />
    </Given>
  );
}

const button = () => screen.getByRole('button', { name: /^Which apps:/ });
const label = () => button().getAttribute('aria-label')!.replace('Which apps: ', '');
async function openOn(
  start: readonly App[] | null,
  from: App | null = null,
  sites?: typeof FOURTEEN_APPS,
) {
  render(<Host start={start} from={from} {...(sites ? { sites } : {})} />);
  fireEvent.click(button());
  await screen.findByRole('checkbox', { name: 'All Apps' });
}
const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const shown = () =>
  document.querySelector<HTMLElement>('[data-list-group]:not([inert])')!.dataset['listGroup'];
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Which Apps, by category', () => {
  it('ticks a category’s apps and names it on the button', async () => {
    await openOn(null);
    expect(box('All Apps').checked).toBe(true);
    expect(screen.getByRole('button', { name: 'Work 0 of 3' })).toBeTruthy();
    fireEvent.click(box('All of Work'));
    expect(label()).toBe('Work');
    expect(button().querySelectorAll('[data-logo]')).toHaveLength(3);
    for (const app of ['livediagram', 'liveplanner', 'livedesign'])
      expect(box(app).checked).toBe(true);
    expect(box('All Apps').checked).toBe(false);
    expect(screen.getByRole('button', { name: 'Work 3 of 3' })).toBeTruthy();
    fireEvent.click(box('All of Work'));
    expect(label()).toBe('All Apps');
  });

  it('shows a dash for a part-ticked one, and fills it when pressed', async () => {
    await openOn(['liveplanner']);
    expect(label()).toBe('liveplanner');
    expect(box('All of Work').indeterminate).toBe(true);
    expect(box('All of Work').checked).toBe(false);
    expect(box('All of Knowledge').indeterminate).toBe(false);
    fireEvent.click(box('All of Work'));
    expect(box('All of Work').indeterminate).toBe(false);
    expect(label()).toBe('Work');
  });

  it('only shows a category’s apps when its name is pressed', async () => {
    await openOn(null);
    fireEvent.click(screen.getByRole('button', { name: /^People/ }));
    expect(shown()).toBe('people');
    expect(label()).toBe('All Apps');
  });

  it('clears the rest with All Apps, and is All Apps once everything is ticked', async () => {
    await openOn(['livediagram', 'livesites']);
    expect(label()).toBe('2 Apps');
    fireEvent.click(box('All Apps'));
    expect(label()).toBe('All Apps');
    expect(screen.getByRole('button', { name: 'Knowledge 0 of 3' })).toBeTruthy();
    for (const name of ['Work', 'Knowledge', 'People']) fireEvent.click(box(`All of ${name}`));
    expect(label()).toBe('All Apps');
    expect(box('All of Work').checked).toBe(false);
  });

  it('opens on what is ticked, else the app the person came from, else Work', async () => {
    await openOn(['livemanage'], 'livediagram');
    expect(shown()).toBe('people');
    cleanup();
    await openOn(null, 'livesites');
    expect(shown()).toBe('knowledge');
    cleanup();
    await openOn(null);
    expect(shown()).toBe('work');
  });

  it('moves with the arrows in and between its columns, and closes with Escape', async () => {
    await openOn(null);
    box('All Apps').focus();
    press('ArrowDown');
    expect(document.activeElement).toBe(box('All of Work'));
    press('ArrowDown');
    expect(document.activeElement).toBe(box('All of Knowledge'));
    expect(shown()).toBe('knowledge');
    press('ArrowRight');
    expect(document.activeElement).toBe(box('livedocuments'));
    press('ArrowDown');
    expect(document.activeElement).toBe(box('liveknowledge'));
    press('ArrowLeft');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Knowledge/ }));
    press('ArrowDown');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^People/ }));
    press('Escape');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('holds fourteen apps, three logos and a count on the button', async () => {
    await openOn(null, null, FOURTEEN_APPS);
    fireEvent.click(box('All of Work'));
    expect(label()).toBe('Work');
    expect(button().querySelectorAll('[data-logo]')).toHaveLength(3);
    expect(button().textContent).toContain('+2');
  });

  it('is a sheet of tabs on a phone, with All of the category first', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.startsWith('(max-width'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    await openOn(null);
    fireEvent.click(screen.getByRole('tab', { name: 'People' }));
    expect(shown()).toBe('people');
    fireEvent.click(box('All of People'));
    expect(label()).toBe('People');
    screen.getByRole('tab', { name: 'People' }).focus();
    press('ArrowDown');
    expect(document.activeElement).toBe(box('All of People'));
    press('ArrowUp');
    press('ArrowUp');
    expect(document.activeElement).toBe(box('All Apps'));
  });
});
