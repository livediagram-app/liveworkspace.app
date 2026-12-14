// @vitest-environment jsdom
// The Explorer's links keep the app on the address as `?from=` (Work Tracker 1681): moving between its pages and
// reloading a later one stays in that app's Explorer, with its Which apps switch.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { explorerPath, linkKeeping } from './explorer-link';

afterEach(cleanup);

describe('explorerPath', () => {
  it("answers the Explorer's own addresses on this origin, and nothing else", () => {
    expect(explorerPath('/explorer/all?q=x#top')).toBe('/explorer/all?q=x#top');
    expect(explorerPath('/explorer')).toBe('/explorer');
    expect(explorerPath(`${window.location.origin}/explorer/recent`)).toBe('/explorer/recent');
    expect(explorerPath('/explorers')).toBeNull();
    expect(explorerPath('/plan/p1')).toBeNull();
    expect(explorerPath('https://elsewhere.example/explorer')).toBeNull();
  });
});

describe('linkKeeping', () => {
  it("carries the app on every link to the Explorer's own pages", () => {
    const Link = linkKeeping('liveplanner');
    render(
      <>
        <Link href="/explorer/folder?id=f1">Folder</Link>
        <Link href={`${window.location.origin}/explorer/recent`}>Recent</Link>
        <Link href="/explorer/all?from=liveplanner">Files</Link>
        <Link href="https://liveplanner.app/plan/p1">Plan</Link>
      </>,
    );
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
    expect(href('Folder')).toBe('/explorer/folder?id=f1&from=liveplanner');
    expect(href('Recent')).toBe('/explorer/recent?from=liveplanner');
    expect(href('Files')).toBe('/explorer/all?from=liveplanner');
    // An item opens in its app: left as it is.
    expect(href('Plan')).toBe('https://liveplanner.app/plan/p1');
  });

  it('adds nothing in no app, or on the app’s own address', () => {
    const Link = linkKeeping(null);
    render(<Link href="/explorer/folder?id=f1">Folder</Link>);
    expect(screen.getByRole('link', { name: 'Folder' }).getAttribute('href')).toBe(
      '/explorer/folder?id=f1',
    );
  });
});
