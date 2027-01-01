import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  AppNote,
  AppNotesFold,
  findAppNotes,
  groupNotes,
  notedApps,
  noteApps,
  noteOpenIn,
  SameIn,
  sameApps,
} from './AppNote';
import { cardAppsLabel } from './CategoryCard';
import { AllLabel, AppName, appliesToLine, Cli, Noun, Per, TabWord } from './ScopeWords';
import { lensCss } from './Lens';
import { rowOrder } from './AppMarks';

// liveworkspace/docs/specs/017-help/help-centre.md "Articles and the apps they apply to".

describe('app notes', () => {
  it('reads one app, a comma list or a list, each once', () => {
    expect(noteApps({ app: 'liveplanner' })).toEqual(['liveplanner']);
    expect(noteApps({ app: 'livediagram, liveplanner' })).toEqual(['livediagram', 'liveplanner']);
    expect(noteApps({ apps: ['livedesign', 'livedesign'] })).toEqual(['livedesign']);
    expect(() => noteApps({ app: 'liveworkspace' })).toThrow(/not an app id/);
    expect(() => noteApps({})).toThrow(/names no app/);
  });

  it("opens a note in its apps' helps and under All Apps, and hides it elsewhere", () => {
    expect(noteOpenIn(['livediagram', 'liveplanner'], 'liveplanner')).toBe(true);
    expect(noteOpenIn(['livediagram'], 'all')).toBe(true);
    expect(noteOpenIn(['livediagram'], 'livedesign')).toBe(false);
    const html = (scope: Parameters<typeof AppNote>[0]['scope']) =>
      renderToStaticMarkup(
        <AppNote app="livediagram,liveplanner" scope={scope}>
          <p>Only here.</p>
        </AppNote>,
      );
    // In its own app's help a note is the article's own text: no box, no label.
    expect(html('liveplanner')).toBe(
      '<div data-app-note="livediagram,liveplanner"><p>Only here.</p></div>',
    );
    expect(html('livedesign')).toBe('');
    // Under All Apps, a box with its apps' row, for the lens.
    expect(html('all')).toContain('data-note-group=""');
    expect(html('all')).toContain('data-lens-for="livediagram liveplanner"');
    expect(html('all')).toContain('In livediagram and liveplanner');
  });

  it('puts notes side by side in one box under All Apps, the first showing', () => {
    // As MDX makes a body: the notes as elements, the blank lines between them as text.
    const Note = (props: { app: string; children: string }) => <AppNote scope="all" {...props} />;
    (Note as unknown as Record<string, boolean>).helpAppNote = true;
    const body = [
      <p key="a">Shared.</p>,
      '\n',
      <Note key="b" app="livediagram">
        Diagram.
      </Note>,
      '\n',
      <Note key="c" app="liveplanner">
        Planner.
      </Note>,
      '\n',
      <p key="d">More.</p>,
      <Note key="e" app="livedesign">
        Design.
      </Note>,
    ];
    const html = renderToStaticMarkup(<>{groupNotes(body)}</>);
    expect(html.match(/data-note-group=""/g)).toHaveLength(2);
    expect(html.match(/data-note-panel=""/g)).toHaveLength(3);
    // One panel shown in each box; the two-note box has tabs, the box of one a label.
    expect(html.match(/data-note-shown=""/g)?.length).toBe(2);
    expect(html.match(/role="tab"/g)).toHaveLength(2);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('In livedesign');
    expect(html).toContain('data-lens-for="livediagram liveplanner"');
    expect(html.indexOf('Diagram.')).toBeLessThan(html.indexOf('Planner.'));
  });

  it('finds notes anywhere in the body, and folds the ones for other apps', () => {
    const body = (
      <>
        <p>Shared.</p>
        <ul>
          <li>
            <AppNote app="livedocuments">Docs.</AppNote>
          </li>
        </ul>
        <AppNote app="livediagram,livedesign">Both.</AppNote>
      </>
    );
    const notes = findAppNotes(body);
    expect(notes.map((n) => n.apps)).toEqual([['livedocuments'], ['livediagram', 'livedesign']]);
    expect(notedApps(notes)).toEqual(['livediagram', 'livedocuments', 'livedesign']);
    const fold = renderToStaticMarkup(<AppNotesFold notes={notes} scope="livediagram" />);
    expect(fold).toContain('How this works in livedocuments');
    expect(renderToStaticMarkup(<AppNotesFold notes={notes} scope="liveplanner" />)).toContain(
      'How this works in 3 other apps',
    );
    expect(renderToStaticMarkup(<SameIn apps={['liveplanner', 'livehuddle']} />)).toContain(
      'Works the same in liveplanner and livehuddle.',
    );
  });
});

describe('sameApps', () => {
  it('never says livemanage works as another app does', () => {
    const applies = ['livediagram', 'livedesign', 'liveknowledge', 'livemanage'] as const;
    expect(sameApps(applies, ['livediagram'], 'livediagram')).toEqual([
      'livedesign',
      'liveknowledge',
    ]);
    expect(sameApps(applies, ['livediagram'], 'livemanage')).toEqual([]);
    expect(sameApps(applies, [], 'all')).not.toContain('livemanage');
  });
});

describe('scope words', () => {
  it("names the scope's work and app", () => {
    expect(renderToStaticMarkup(<Noun scope="livedesign" plural capital />)).toBe('Designs');
    // A knowledgebase's tabs are pages (automations.md "Naming"); every other scope's are tabs.
    expect(renderToStaticMarkup(<TabWord scope="liveknowledge" plural capital />)).toBe('Pages');
    expect(renderToStaticMarkup(<TabWord scope="liveknowledge" />)).toBe('page');
    expect(renderToStaticMarkup(<TabWord scope="livedocuments" />)).toBe('tab');
    expect(renderToStaticMarkup(<TabWord scope="all" capital />)).toContain(
      '<span data-lens-all="">Tab</span>',
    );
    expect(renderToStaticMarkup(<AppName scope="livehuddle" />)).toBe('livehuddle');
    expect(renderToStaticMarkup(<Cli scope="liveplanner" />)).toBe('<code>liveplanner</code>');
  });

  it('carries every app word under All Apps, the shared one first and the rest for the lens', () => {
    const all = renderToStaticMarkup(<AppName scope="all" />);
    expect(all).toContain('<span data-lens-all="">liveworkspace</span>');
    expect(all).toContain(
      '<span data-lens-only="liveplanner" data-agent-skip="">liveplanner</span>',
    );
    expect(renderToStaticMarkup(<Cli scope="all" />)).toContain(
      '<span data-lens-all=""><code>liveworkspace</code></span>',
    );
    expect(renderToStaticMarkup(<Noun scope="all" />)).toContain(
      '<span data-lens-all="">file</span>',
    );
  });

  it('writes a word per app once with Per', () => {
    const per = (scope: Parameters<typeof Per>[0]['scope'], extra = {}) =>
      renderToStaticMarkup(
        <Per
          scope={scope}
          livediagram="canvases"
          liveplanner="plans"
          livedesign="designs"
          {...extra}
        />,
      );
    expect(per('liveplanner')).toBe('plans');
    expect(per('all')).toContain('<span data-lens-all="">canvases, plans or designs</span>');
    expect(per('all', { join: 'and' })).toContain('canvases, plans and designs');
    expect(per('all', { all: 'files' })).toContain('<span data-lens-all="">files</span>');
    // An app with no word reads the shared one.
    expect(per('livedocuments', { all: 'files' })).toBe('files');
  });

  it('styles one lens per app', () => {
    const css = lensCss();
    expect(css).toContain(
      'html[data-lens="liveplanner"] [data-lens-only~="liveplanner"]{display:revert}',
    );
    expect(css).toContain(
      'html[data-lens="liveknowledge"] [data-lens-for]:not([data-lens-for~="liveknowledge"]){display:none}',
    );
    // The Explorer's every-app switch: "All" in an app's Explorer, "All Apps" on liveworkspace.app's.
    expect(renderToStaticMarkup(<AllLabel scope="livedocuments" />)).toBe('All');
    expect(renderToStaticMarkup(<AllLabel scope="all" />)).toBe('All Apps');
  });

  it('puts the current app first and says every app for all eight', () => {
    expect(rowOrder(['livediagram', 'livedesign'], 'livedesign')).toEqual([
      'livedesign',
      'livediagram',
    ]);
    expect(appliesToLine(['livediagram', 'livedesign'], 'livedesign')).toBe(
      'livedesign and livediagram',
    );
    expect(
      appliesToLine(
        [
          'livediagram',
          'liveplanner',
          'livedocuments',
          'livedesign',
          'livehuddle',
          'liveknowledge',
          'livesites',
          'livemanage',
        ],
        'all',
      ),
    ).toBe('Every liveworkspace app');
    expect(cardAppsLabel([1, 2])).toBe('2 apps');
    expect(cardAppsLabel([1, 2, 3, 4])).toBe('+1');
    expect(cardAppsLabel([1, 2, 3, 4, 5])).toBe('+2');
    expect(cardAppsLabel([1, 2, 3, 4, 5, 6])).toBe('+3');
    expect(cardAppsLabel([1, 2, 3, 4, 5, 6, 7])).toBe('+4');
    expect(cardAppsLabel([1, 2, 3, 4, 5, 6, 7, 8])).toBe('All apps');
  });
});
