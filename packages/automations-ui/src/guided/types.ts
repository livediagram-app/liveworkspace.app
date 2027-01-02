// What an app's kit gives a gallery that suggests (liveworkspace/docs/specs/018-automations/automations.md "A gallery
// that suggests"; blueprint ui.md "The suggesting gallery"). All of it is optional: a kit without `templates.guided`
// has the gallery of chips and tiles it always had. Types only.

import type { ComponentType } from 'react';
import type { ItemPart, ItemQuestion, ItemRuleBody } from '@liveworkspace/automations/item';
import type { SceneTone } from '@liveworkspace/ui/tile-picker/tile-scene';
import type { GlyphType } from '../kit';

export type { ItemQuestion } from '@liveworkspace/automations/item';

/** One thing a rule does, as its picture draws it: an icon and a word or two. */
export interface PictureStep {
  label: string;
  glyph: GlyphType;
  as: 'trigger' | 'condition' | 'step';
}

/** A template's whole card, as the gallery and its window read it. */
export interface GuidedTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  ai?: boolean;
  words?: readonly string[];
  questions?: readonly ItemQuestion[];
  needs?: readonly string[];
}

/** A question's control: it is handed the part of the rule the question is about, and changes it. */
export interface QuestionFieldProps {
  question: ItemQuestion;
  part: ItemPart;
  onPart: (next: ItemPart) => void;
  body: ItemRuleBody;
  /** The item as rules read it (the kit's own outline). */
  outline: unknown;
  /** The zone the rule is saved in. */
  timeZone: string;
}

/** Something a template needs that isn't there, and the way to it. */
export interface NeedView {
  /** At the foot of a card: "Needs a Form". */
  badge: string;
  title: string;
  line: string;
  /** What is pressed. `href` opens beside this page; `run` is the app's own, the screen closed first. */
  action: { label: string; href?: string; run?: () => void };
}

export interface GuidedTemplates {
  /** The list's first entry: "For This Site". */
  here: string;
  /** Each group's icon and colour, by its id. */
  groups: Readonly<Record<string, { glyph: GlyphType; tone: SceneTone }>>;
  /** A hook: what to show first, given which templates are on and which may be shown. */
  useSuggested: (o: { on: ReadonlySet<string>; offered: (id: string) => boolean }) => {
    /** "Suggested for a Bakery". */
    heading: string;
    /** "Picked for the kind of site this is." */
    line: string;
    ids: readonly string[];
  };
  search: {
    placeholder: string;
    /** People also look for. */
    also: readonly string[];
    /** Words for what the app can't do yet, each with what is said of it. */
    cannot: Readonly<Record<string, string>>;
  };
  /** Words the app gives its own kinds and icons, for the picture; any kind left out is drawn by its name. */
  picture: (body: ItemRuleBody) => readonly PictureStep[];
  /** The app's own questions' controls, by kind, beside the shared ones. */
  fields?: Readonly<Record<string, ComponentType<QuestionFieldProps>>>;
  /** A hook: the app's own needs, by id, and whether each is there. */
  useNeeds?: () => Readonly<Record<string, { ready: boolean; view: NeedView }>>;
  /** A hook: a template's rule with what can be guessed from the item filled in (the button that books). */
  useGuess?: () => (id: string, body: ItemRuleBody) => ItemRuleBody;
  /** The template in a window of the app's own: true once it has opened it, and the screen closes. */
  open?: (id: string, body: ItemRuleBody) => boolean;
  /** An email in place of a message step, for someone with no channel. */
  emailInstead?: (step: ItemPart, body: ItemRuleBody) => ItemPart;
}
