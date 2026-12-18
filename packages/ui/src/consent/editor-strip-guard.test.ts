import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Every editor asks for the cookie choice the same way (liveworkspace/docs/specs/008-telemetry/telemetry.md "The
// cookie choice", owner 2026-12-18): the shared strip first in the page's body, in its flow (no fixed or absolute
// wrapper), the editor's frame giving up its height (consent-frame.css), and an embed's own tab kept quiet.
const repo = fileURLToPath(new URL('../../../../', import.meta.url));
const EDITORS = [
  'livediagram/apps/editor',
  'liveplanner/apps/editor',
  'livedocuments/apps/editor',
  'livedesign/apps/live',
  'livehuddle/apps/editor',
  'liveknowledge/apps/editor',
];
const read = (path: string) => readFileSync(`${repo}${path}`, 'utf8');

describe.each(EDITORS)('the cookie choice in %s', (editor) => {
  it('draws the strip in the body, before the app, in the flow', () => {
    const layout = read(`${editor}/app/layout.tsx`);
    expect(layout).toContain("import { ConsentBar } from '@liveworkspace/ui/consent';");
    const body = layout.slice(layout.indexOf('<body'));
    const strip = body.indexOf('<ConsentBar');
    expect(strip).toBeGreaterThan(0);
    expect(strip).toBeLessThan(body.indexOf('{children}'));
    // Straight in the body: no element of its own around it.
    const between = body.slice(body.indexOf('>') + 1, strip).replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
    expect(between).not.toMatch(/<(div|main|section|span)\b/);
  });

  it("gives the strip's height back from the editor's frame", () => {
    expect(read(`${editor}/app/globals.css`)).toContain(
      "@import '@liveworkspace/ui/consent-frame.css';",
    );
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
    const model = read(`${dir}/settings-model.tsx`);
    expect(model).toMatch(
      /case 'cookieChoice':\s+return \{ \.\.\.row, kind: 'custom', render: \(\) => <CookieChoiceRow row=\{row\} \/> \};/,
    );
  });
});
