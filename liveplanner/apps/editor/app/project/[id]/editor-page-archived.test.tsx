// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { writeThisBrowser } from '@liveworkspace/explorer/this-browser';

// The editor at an archived plan's address (liveworkspace/docs/specs/004-index/one-explorer.md "Archived"): one this
// browser holds archived, or one the index refused as archived, shows the Plan Archived card in place of the editor,
// and hands it what it needs to bring that plan back (the card is the workbench's, tested there). Anything else opens.

const harness = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  refusal: null as string | null,
}));
vi.mock('./useEditorState', () => ({ useEditorState: () => harness.state }));
vi.mock('@/lib/api/plan-grants', () => ({
  planGrantRefusal: () => harness.refusal,
  planGrantRefusalDomains: () => null,
}));
vi.mock('./EditorView', () => ({ EditorView: () => <p>the editor</p> }));
vi.mock('@/components/dialogs/ConversionHandoff', () => ({ ConversionHandoff: () => null }));
vi.mock('@/components/chrome/EditorHeader', () => ({
  EditorHeader: () => <header />,
}));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@liveworkspace/workbench/lib/icon-registry', () => ({
  ensureCoreIconCatalogs: async () => {},
}));
vi.mock('@liveworkspace/workbench/lib/idle-prefetch', () => ({
  prefetchWhenIdle: () => undefined,
}));
// Every lazy status card: what the archived card was handed, the rest named alone.
vi.mock('next/dynamic', () => ({
  default: () =>
    function Lazy(props: { archived?: object }) {
      return <p>{props.archived ? JSON.stringify(props.archived) : 'a status card'}</p>;
    },
}));

const { default: LivePage } = await import('./editor-page');

const plan = (id: string, archivedAt: number | null) => ({
  id,
  title: id,
  createdAt: 1,
  updatedAt: 1,
  lastOpenedAt: null,
  trashedAt: null,
  archivedAt,
});

const handed = () => JSON.parse(screen.getByText(/^\{/).textContent) as unknown;

beforeEach(() => {
  harness.state = {
    projectName: 'Plan',
    projectNotFound: false,
    loadError: null,
    sharePasswordGate: null,
    loadingProject: false,
    projectTrashed: { trashed: false },
    commentMentions: null,
    commentReactions: null,
  };
  harness.refusal = null;
  document.title = '';
  vi.stubGlobal('location', {
    ...window.location,
    pathname: '/project/p1',
    origin: 'https://liveplanner.app',
    host: 'liveplanner.app',
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('the editor at an archived plan', () => {
  it('shows the archived card for one this browser holds archived', () => {
    writeThisBrowser('liveplanner', [plan('p1', 5)]);
    render(<LivePage />);
    expect(document.title).toContain('Plan Archived');
    expect(screen.queryByText('the editor')).toBeNull();
    expect(handed()).toEqual({ app: 'liveplanner', id: 'p1', here: true, framed: false });
  });

  it('shows it for one the index refused as archived', () => {
    harness.state = { ...harness.state, projectNotFound: true };
    harness.refusal = 'archived';
    render(<LivePage />);
    expect(document.title).toContain('Plan Archived');
    expect(handed()).toEqual({ app: 'liveplanner', id: 'p1', here: false, framed: false });
  });

  it('says it is in a frame in someone else’s page', () => {
    writeThisBrowser('liveplanner', [plan('p1', 5)]);
    render(<LivePage surface="embed" />);
    expect(handed()).toMatchObject({ id: 'p1', framed: true });
  });

  it('opens one that isn’t archived, here or at the index', () => {
    writeThisBrowser('liveplanner', [plan('p1', null), plan('p2', 5)]);
    render(<LivePage />);
    expect(screen.getByText('the editor')).toBeTruthy();
    expect(document.title).not.toContain('Plan Archived');
  });
});
