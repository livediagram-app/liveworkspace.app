import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// liveworkspace/docs/specs/004-index/dialog-hero-header.md: every modal wears the illustrated hero header, with art of
// its own, never a plain title row (owner, 2026-11-23; Work Tracker 1695: liveknowledge's AI Settings opened on one).
// This scans every app's and package's source for a modal that heads itself without it:
// - the plain `DialogHeader`, which the spec keeps only for a dialog drawn inline inside Tools (and
//   HeroDialogHeader draws that inline row itself), anywhere outside its own file;
// - the shared `Dialog` shell rendered by a file that names no hero header and hands no art to a frame that draws one.
// A file that must keep its own head is listed below with why. A modal never waits on the list for art: the last nine
// that did got their own in Work Tracker 1706, and a new one ships with its own.

const ROOT = join(__dirname, '..', '..', '..', '..', '..');
const SCANNED = [
  'packages',
  'liveworkspace/apps',
  ...[
    'livediagram',
    'liveplanner',
    'livedocuments',
    'livedesign',
    'livehuddle',
    'liveknowledge',
    'livesites',
    'livemanage',
  ].map((p) => `${p}/apps`),
];
// The help centre's illustrations draw pictures of dialogs, not dialogs.
const SKIP_DIR = new Set([
  'node_modules',
  '.next',
  '.next-dev',
  'out',
  'dist',
  '.wrangler',
  'e2e',
  'illustrations',
]);

const PLAIN = /<DialogHeader\b/;
const DIALOG_IMPORT = /import\s*\{[^}]*\bDialog\b[^}]*\}\s*from\s*'[^']+'/;
const DIALOG_USE = /<Dialog[\s>]/;
// A hero header, or art handed to a frame that draws one (OrganiseDialogFrame, a movable panel's `hero`).
const HERO = /HeroDialogHeader|\bart=\{|\bhero=\{|[A-Za-z]HeroArt\b/;

// Files that draw a modal without the hero header, each with why.
const ALLOWED: Readonly<Record<string, string>> = {
  // Their header is drawn by a part in another file that wears the hero.
  'packages/explorer/src/library/HistoryDialog.tsx':
    'its header is HistoryParts’ HistoryHeader, which wears the hero',
  'livemanage/apps/editor/components/settings/SettingsDialog.tsx':
    'its header is settings-ui’s SettingsView, which wears the hero',
  'packages/workbench/src/components/dialogs/EditorSettingsDialog.tsx':
    'its header is settings-ui’s SettingsView, which wears the hero',
  'packages/automations-ui/src/guided/TemplateWindow.tsx':
    'its head is the template’s own picture, its steps drawn large, with the name under it',
  // Not one of the apps' screens: a quick question, a popover, a drawer, a menu, a page or a view of its own.
  'packages/workbench/src/components/dialogs/DeleteAccountDialog.tsx':
    'a confirm: a quick question with no close, as ConfirmDialog is',
  'livesites/apps/live/components/timed/PickWindow.tsx':
    'the page alone, to press a part of: its bar says what to press, and a hero would take the page’s room',
  'packages/subscription-ui/src/provider/SubscribedNotice.tsx':
    'the “You’re on Pro” card, kept as it was designed: its badge and title are its head (subscription.md “Back from the checkout”)',
  'liveknowledge/apps/editor/components/ask/AskGate.tsx':
    'a gate: a short message saying why Ask is closed, with its one way on, as a confirm is',
  'liveknowledge/apps/editor/components/required-reading/ReadingSetupPanel.tsx':
    'Required Reading’s popover body, centred from the page menu; a popover’s head, not a modal’s',
  'liveknowledge/apps/editor/components/knowledge/approval/PageHealthApproval.tsx':
    'Approval’s popover body put away as a sheet; a popover’s head, not a modal’s',
  'packages/ui/src/ResponsivePopover.tsx':
    'a popover under its anchor from `sm`, the shared sheet on a phone; not a modal',
  'packages/explorer/src/ui/ChoiceSheet.tsx': 'a phone’s pick-one sheet: a menu’s choices',
  'packages/explorer/src/search/SearchPanel.tsx': 'Search: the field is its head',
  'packages/automations-ui/src/RuleDrawer.tsx': 'a drawer beside the rules, headed by the rule',
  'packages/automations-ui/src/StepDrawer.tsx': 'a drawer beside the rule, headed by the step',
  'packages/workbench/src/components/gate/GateDialog.tsx':
    'the Sync and Sign In screens: their brand panel is the head (sync-and-sign-in-screens.md)',
  'packages/automations-ui/src/ValueInsertMenu.tsx':
    'Insert a Value: a popover menu, a sheet on a phone',
  'liveworkspace/apps/site/components/community/forum/ForumFilterSheet.tsx':
    'the forum’s filters as a phone sheet: a menu’s choices',
  'livediagram/apps/editor/components/compare/CompareView.tsx':
    'Compare Versions: a screen over the editor with its own toolbar, not a modal',
  'liveplanner/apps/editor/components/roadmap/public/RoadmapDialogShell.tsx':
    'the public roadmap page’s dialogs, in that page’s own look for its visitors',
  'livemanage/apps/editor/components/new/NewPerson.tsx':
    'New Person: its head is the person’s own banner, the approved design (Work Tracker 2004)',
  'liveplanner/apps/editor/components/plan/ItemPanel.tsx':
    'the card itself: its title is the card’s title field',
  'liveplanner/apps/editor/components/card-photo/CardPhotoDialog.tsx':
    'Add from Photo: the photo is its header and drop zone (Direction 3, Photo First, approved for Work Tracker 1825)',
};

function* sources(dir: string): Generator<string> {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (!SKIP_DIR.has(e.name)) yield* sources(join(dir, e.name));
    } else if (e.name.endsWith('.tsx') && !e.name.includes('.test.')) yield join(dir, e.name);
  }
}

/** Why a file's modal lacks the hero header, or null when it wears it (or draws no modal). */
function missingHero(path: string, text: string): string | null {
  if (path.endsWith('/dialog/DialogHeader.tsx')) return null;
  if (PLAIN.test(text)) return 'renders the plain DialogHeader';
  if (DIALOG_IMPORT.test(text) && DIALOG_USE.test(text) && !HERO.test(text))
    return 'renders a Dialog with no hero header';
  return null;
}

describe('the hero header guard', () => {
  it('flags the plain title row and a bare Dialog, and passes a hero', () => {
    const imp = "import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';\n";
    expect(missingHero('a/X.tsx', '<DialogHeader title="AI Settings" />')).toMatch(/plain/);
    expect(missingHero('a/X.tsx', `${imp}<Dialog open>\n<h2>AI Settings</h2></Dialog>`)).toMatch(
      /no hero/,
    );
    expect(
      missingHero('a/X.tsx', `${imp}<Dialog open><HeroDialogHeader art={a} /></Dialog>`),
    ).toBeNull();
    expect(
      missingHero('a/X.tsx', `${imp}<Dialog open><Frame art={mapHeroArt} /></Dialog>`),
    ).toBeNull();
    // A picture of a dialog, its own component named Dialog, imports none.
    expect(missingHero('a/X.tsx', '<Dialog x={1}>')).toBeNull();
    expect(missingHero('packages/ui/src/dialog/DialogHeader.tsx', '<DialogHeader')).toBeNull();
  });

  it('every modal wears the hero header, or is listed with why', () => {
    const found: string[] = [];
    const seen = new Set<string>();
    for (const top of SCANNED) {
      for (const file of sources(join(ROOT, top))) {
        const path = relative(ROOT, file);
        const why = missingHero(path, readFileSync(file, 'utf8'));
        if (!why) continue;
        seen.add(path);
        if (!(path in ALLOWED)) found.push(`${path}: ${why}`);
      }
    }
    expect(found, 'give these HeroDialogHeader with art of their own').toEqual([]);
    // A listed file that now wears the hero (or is gone) comes off the list.
    expect(Object.keys(ALLOWED).filter((p) => !seen.has(p))).toEqual([]);
  });
});
