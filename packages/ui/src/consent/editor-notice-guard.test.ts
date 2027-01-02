import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Every editor asks for the cookie choice the same way (liveworkspace/docs/specs/008-telemetry/telemetry.md "The
// cookie choice", owner 2026-12-18: "tiny and at the bottom"): the shared notice in the body, placed for an editor
// (fixed in the bottom-left corner, lifted clear of the tab bar and the corner's row), with no wrapper or frame trick
// of its own, and an embed's own tab kept quiet.
const repo = fileURLToPath(new URL('../../../../', import.meta.url));
const EDITORS = [
  'livediagram/apps/editor',
  'liveplanner/apps/editor',
  'livedocuments/apps/editor',
  'livedesign/apps/live',
  'livehuddle/apps/editor',
  'liveknowledge/apps/editor',
  'livesites/apps/live',
];
// The editors whose start sheet is a component of their own.
const START_SHEETS: Readonly<Record<string, string>> = {
  'liveplanner/apps/editor': 'components/plan/start/StartPlanning.tsx',
  'livesites/apps/live': 'components/site/StartSiteDialog.tsx',
};
const read = (path: string) => readFileSync(`${repo}${path}`, 'utf8');

describe.each(EDITORS)('the cookie choice in %s', (editor) => {
  it('draws the notice in the body, placed for an editor, with nothing around it', () => {
    const layout = read(`${editor}/app/layout.tsx`);
    expect(layout).toContain("import { ConsentNotice } from '@liveworkspace/ui/consent';");
    const body = layout.slice(layout.indexOf('<body'));
    const notice = body.indexOf('<ConsentNotice placement="editor" />');
    expect(notice).toBeGreaterThan(0);
    expect(notice).toBeLessThan(body.indexOf('{children}'));
    const between = body.slice(body.indexOf('>') + 1, notice).replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
    expect(between).not.toMatch(/<(div|main|section|span)\b/);
  });

  it('keeps no trace of the old in-flow strip: the frame gives up no height', () => {
    const css = read(`${editor}/app/globals.css`);
    expect(css).not.toContain('consent-frame.css');
    expect(css).not.toContain('--lw-consent');
  });

  // Its start sheet lives inside the editor root's stacking context, so the notice must step aside while it is up:
  // the sheet says so through the shared signal, which marks <html> (covered.ts).
  it('tells the shared signal while its start sheet is up', () => {
    const start = START_SHEETS[editor] ?? 'components/start/StartFromTemplates.tsx';
    const source = read(`${editor}/${start}`);
    expect(source).toContain('setStartPanelOpen(true);');
    expect(source).toContain('return () => setStartPanelOpen(false);');
  });

  it('keeps an embed opened in its own tab quiet', () => {
    expect(read(`${editor}/app/pre-hydration-scripts.ts`)).toContain(
      'quietPaths: /^\\/embed(?:\\/|$)/',
    );
  });

  // Once someone chooses in the editor, its Settings must let them change it (Work Tracker 1946 rework).
  it('offers Cookie Choice in Settings › Privacy, drawn by the shared row', () => {
    const dir = `${editor}/components/dialogs/settings`;
    const catalogue = read(`${dir}/settings-catalogue.ts`);
    const privacy = catalogue.slice(catalogue.indexOf("id: 'privacy'"));
    const rows = privacy.slice(0, privacy.indexOf('\n  },\n'));
    expect(rows).toContain("{ kind: 'cookieChoice', ...COOKIE_CHOICE_ROW_TEXT }");
    // The model is the shared one in every editor, and draws the row with the one Cookie Choice row.
    expect(read(`${dir}/settings-model.tsx`)).toContain('createSettingsModel<');
    const model = read('packages/workbench/src/components/dialogs/settings/settings-model.tsx');
    expect(model).toMatch(
      /case 'cookieChoice':\s+return custom\(row, \(\) => <CookieChoiceRow row=\{row\} \/>\);/,
    );
  });
});
