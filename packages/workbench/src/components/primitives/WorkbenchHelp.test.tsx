// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureWorkbench, resetWorkbenchForTests, type WorkbenchTrack } from '../../bindings';
import { testBindings } from '../../lib/testing/bindings';
// The one catalogue, read from its source for this check alone (the workbench never bundles it).
import { allArticles } from '../../../../help-registry/src/catalogue/index';
import {
  WORKBENCH_HELP,
  workbenchHelp,
  workbenchHelpArticle,
  workbenchHelpHref,
  type WorkbenchHelpTopic,
} from './WorkbenchHelp';

const byPath = new Map(allArticles.map((a) => [`${a.categorySlug}/${a.slug}`, a]));
const topics = Object.keys(WORKBENCH_HELP) as WorkbenchHelpTopic[];

describe('WorkbenchHelp', () => {
  it('links only articles the catalogue holds, for apps whose help holds them', () => {
    const wrong = topics.flatMap((topic) =>
      WORKBENCH_HELP[topic].flatMap((a) => {
        const entry = byPath.get(a.path);
        if (!entry) return [`${topic}: ${a.path} is no article`];
        return a.apps
          .filter((app) => !(entry.apps ?? []).includes(app))
          .map((app) => `${topic}: ${a.path} is not in ${app}'s help`);
      }),
    );
    expect(wrong).toEqual([]);
  });

  it('takes the first article that applies to the app on show', () => {
    expect(workbenchHelpArticle('sendToKnowledge', 'livediagram')?.path).toBe(
      'collaboration/send-to-knowledge-base',
    );
    expect(workbenchHelpArticle('sendToKnowledge', 'livedocuments')?.path).toBe(
      'collaboration/send-to',
    );
    expect(workbenchHelpArticle('codeBlocks', 'liveknowledge')?.path).toBe(
      'knowledgebase/writing-on-a-page',
    );
    // None applies: no Help, rather than a link to a page that app's help does not have.
    expect(workbenchHelpArticle('bringFocus', 'liveplanner')?.path).toBe(
      'plan/bring-everyone-here',
    );
    expect(workbenchHelpArticle('bringFocus', 'liveknowledge')).toBeNull();
    expect(workbenchHelp('bringFocus', 'liveknowledge')).toBeNull();
    // livesites is a help scope of its own: its articles, never livedesign's stand-in, and none where it has none.
    expect(workbenchHelpArticle('sendToKnowledge', 'livesites')).toBeNull();
    expect(workbenchHelpArticle('tools', 'livesites')?.path).toBe('user-interface/quick-controls');
  });

  it('links the article in the app’s own help, at its heading where it names one', () => {
    expect(workbenchHelpHref({ ...WORKBENCH_HELP.tools[0] })).toBe(
      '/help/user-interface/quick-controls/',
    );
    expect(workbenchHelpHref(WORKBENCH_HELP.embedFile[0])).toBe(
      '/help/palette/embed-elements/#embed-file',
    );
  });

  it('draws Help’s half of the pill, named for the article', () => {
    render(<>{workbenchHelp('startCall', 'livehuddle')}</>);
    const link = screen.getByRole('link', { name: 'Learn about calls' });
    expect(link.getAttribute('href')).toBe('/help/collaboration/start-a-call/');
    expect(link.hasAttribute('data-header-help')).toBe(true);
  });

  describe('telemetry', () => {
    afterEach(() => resetWorkbenchForTests());

    it('sends one UI·Opened with the article’s help id when opened', () => {
      const track = vi.fn<WorkbenchTrack>();
      configureWorkbench(testBindings({ track }));
      render(<>{workbenchHelp('startCall', 'livehuddle')}</>);
      fireEvent.click(screen.getAllByRole('link', { name: 'Learn about calls' }).at(-1)!);
      expect(track.mock.calls).toEqual([['UI', 'Opened', 'start-a-call']]);
    });

    it('takes the product’s help ids where it binds them', () => {
      const track = vi.fn<WorkbenchTrack>();
      configureWorkbench(
        testBindings({ track, helpPathTelemetryId: (path) => `id-of-${path.replace(/\//g, '-')}` }),
      );
      render(<>{workbenchHelp('tools', 'livediagram')}</>);
      fireEvent.click(screen.getAllByRole('link', { name: 'Learn about Tools' }).at(-1)!);
      expect(track.mock.calls).toEqual([['UI', 'Opened', 'id-of-user-interface-quick-controls']]);
    });
  });
});
