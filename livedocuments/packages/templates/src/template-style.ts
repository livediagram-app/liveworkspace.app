// Each template's style (docs/specs/011-theme/style-guide.md "Templates"): the page design, typeface and finish it
// opens in, chosen from the style guide for what the template is for, so a template lands dressed rather than plain.
// The theme stays the document's (a design draws in the theme's colours, so it follows a theme change). Text-heavy
// templates wear quiet designs; decks take rhythm (bold on title and section slides, quieter on the rest). The
// designed deliverables (poster, résumé, recipe, card, plans) carry their own art and are left as they are.
import type { Finish, PageDesign, Tab } from '@livedocuments/document';
import type { TemplateKind } from './templates';

type TemplateStyle = { design?: PageDesign; font?: string; finish?: Finish };

const d = (id: PageDesign['id'], extra: Omit<PageDesign, 'id'> = {}): PageDesign => ({
  id,
  ...extra,
});
// A deck's design: bold on its title and section slides, quieter between.
const deck = (id: PageDesign['id']) => d(id, { rhythm: true });

const STYLES: Partial<Record<TemplateKind, TemplateStyle>> = {
  // Decks
  'slide-deck': { design: deck('soft-mesh'), font: 'poppins', finish: 'flexible' },
  'launch-keynote': { design: deck('aurora'), font: 'space-grotesk', finish: 'flexible' },
  // Its brackets at 0.7 of their scale, clear of the eyebrow in the top-left corner (Work Tracker 1735).
  'quarterly-review': {
    design: { ...deck('corner-accents'), scale: 0.7 },
    font: 'inter',
    finish: 'professional',
  },
  'board-update': { design: deck('side-rail'), font: 'inter', finish: 'professional' },
  'team-welcome': { design: deck('blobs'), font: 'poppins', finish: 'flexible' },
  'workshop-kickoff': { design: deck('dots'), font: 'nunito', finish: 'sketch' },
  'class-lesson': { design: deck('torn-paper'), font: 'nunito', finish: 'flexible' },
  // Flashcards
  'talk-flashcards': { design: d('edge-bands'), font: 'inter', finish: 'flexible' },
  'wedding-toast': { design: d('radial-glow'), font: 'lora', finish: 'flexible' },
  'pitch-flashcards': { design: d('soft-mesh'), font: 'poppins', finish: 'flexible' },
  'class-presentation': { design: d('waves'), font: 'nunito', finish: 'flexible' },
  // Written documents: quiet designs that leave the words room, drawn only at the page's edges (a rail or a band), so
  // none runs behind the writing: a grain, a weave, a grid's filled cells or soft blobs behind words and tables read as
  // smudges (template-quality.md).
  article: { design: d('side-rail'), font: 'inter', finish: 'professional' },
  'working-backwards': { design: d('side-rail'), font: 'inter', finish: 'professional' },
  'meeting-notes': { design: d('edge-bands'), font: 'inter', finish: 'flexible' },
  'lesson-plan': { design: d('side-rail'), font: 'nunito', finish: 'flexible' },
  'business-proposal': { design: d('side-rail'), font: 'inter', finish: 'professional' },
  'design-doc': { design: d('edge-bands'), font: 'inter', finish: 'professional' },
  'status-report': { design: d('edge-bands'), font: 'inter', finish: 'professional' },
  // A letter is plain paper: bands or a rail made it read as a newsletter.
  'cover-letter': { font: 'lora', finish: 'professional' },
  'product-one-pager': { design: d('side-rail'), font: 'poppins', finish: 'flexible' },
  'research-report': { design: d('side-rail'), font: 'lora', finish: 'professional' },
  newsletter: { design: d('edge-bands'), font: 'poppins', finish: 'flexible' },
  'case-study': { design: d('side-rail'), font: 'inter', finish: 'professional' },
  'onboarding-handbook': { design: d('side-rail'), font: 'nunito', finish: 'flexible' },
  // Infographic documents built from layouts: a finish and type that suit them, art left to their own pages.
  'data-story': { font: 'space-grotesk', finish: 'professional' },
  'how-it-works': { font: 'poppins', finish: 'flexible' },
  versus: { font: 'poppins', finish: 'flexible' },
  // Print templates: their own art, a serif for the words (their display lines set their own face).
  certificate: { font: 'lora', finish: 'professional' },
  invitation: { font: 'lora', finish: 'professional' },
  'restaurant-menu': { font: 'lora', finish: 'professional' },
};

/** A template's style as tab settings (templateCanvasOverrides): its design, typeface and finish. */
export function templateStyleOverrides(kind: TemplateKind): Partial<Tab> {
  const style = STYLES[kind];
  if (!style) return {};
  return {
    ...(style.design ? { pageDesign: style.design } : {}),
    ...(style.font ? { font: style.font } : {}),
    ...(style.finish ? { finish: style.finish } : {}),
  };
}
