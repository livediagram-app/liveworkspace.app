// Diagram Check's whole look at a tab (docs/specs/008-canvas/diagram-check.md "How it checks", "Alt text"): the lint's
// findings in people's words, plus what a screen reader cannot read, split into problems (errors and warnings, which
// the icon counts) and suggestions (info, collapsed). Pure: the editor runs it in the browser on the tab it holds.

import { visibleLayerElements, type Element, type Tab } from '@livediagram/document';
import { explainFindings, type CheckFinding } from './explain';
import { lintTab } from './lint';

export type DiagramCheck = {
  /** Nothing on the tab to check. */
  empty: boolean;
  /** Errors, then warnings, in the lint's order; then pictures with no alt text. */
  problems: CheckFinding[];
  /** Info findings, then the tab's own missing description. */
  suggestions: CheckFinding[];
};

const silent = () => {};

// A picture file's ending: an alt text that is only a file name says nothing of the picture.
const IMAGE_FILE_ENDINGS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.svg',
  '.avif',
  '.heic',
  '.bmp',
];

/** Whether an alt text is only a picture's file name ("IMG_2041.jpg"). */
export function isFileNameAlt(alt: string): boolean {
  const line = alt.trim().toLowerCase();
  return !line.includes(' ') && IMAGE_FILE_ENDINGS.some((ending) => line.endsWith(ending));
}

// The pictures on show with nothing a screen reader can say of them.
function pictureFindings(visible: readonly Element[]): CheckFinding[] {
  const out: CheckFinding[] = [];
  for (const el of visible) {
    if (el.type !== 'image' || !el.imageId) continue;
    const alt = (el.alt ?? '').trim();
    if (alt && !isFileNameAlt(alt)) continue;
    out.push({
      key: `image-alt:${el.id}`,
      kind: 'image-alt',
      severity: 'warning',
      text: alt
        ? `A picture is described only by its file name, "${alt}".`
        : 'A picture has no alt text.',
      subject: alt ? `A picture described as "${alt}"` : 'A picture with no alt text',
      elementIds: [el.id],
      fix: null,
      alt: { target: 'image', elementId: el.id, current: alt },
    });
  }
  return out;
}

/** Checks a tab: the lint, the alt text, in people's words. */
export function checkTab(
  tab: Pick<Tab, 'elements' | 'layers' | 'theme' | 'description'> &
    Partial<Pick<Tab, 'opensIn' | 'kind'>>,
): DiagramCheck {
  const visible = visibleLayerElements(tab.elements, tab.layers);
  if (visible.length === 0) return { empty: true, problems: [], suggestions: [] };
  const report = lintTab(tab, { log: silent });
  const explained = explainFindings(tab, report.findings);
  const problems = [
    ...explained.filter((f) => f.severity === 'error'),
    ...explained.filter((f) => f.severity === 'warning'),
    ...pictureFindings(visible),
  ];
  const suggestions = explained.filter((f) => f.severity === 'info');
  if (!(tab.description ?? '').trim())
    suggestions.push({
      key: 'tab-description',
      kind: 'tab-description',
      severity: 'info',
      text: 'This tab has no description for people using a screen reader.',
      subject: 'This tab',
      elementIds: [],
      fix: null,
      alt: { target: 'tab' },
    });
  return { empty: false, problems, suggestions };
}

/** The count on the icon: problems only (errors and warnings), never suggestions. */
export const problemCount = (check: DiagramCheck | null): number => check?.problems.length ?? 0;
