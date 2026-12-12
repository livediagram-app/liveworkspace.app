// The Explainers layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each
// filed by its job: pages that teach or explain one thing. Pure builders on the shared kit
// (page-layout-kit.ts), laid out in proportions of the page's content box so each fits every size
// and orientation, in the tab's theme. The builders live in three files by kind: diagrams,
// reference sheets and lessons.
import type { PageLayout } from './page-layouts';
import {
  buildAnatomy,
  buildHowItWorks,
  buildKeyConcepts,
} from './page-layouts-set-explainers-diagrams';
import {
  buildFactFile,
  buildFormula,
  buildLessonSummary,
} from './page-layouts-set-explainers-lessons';
import {
  buildCheatSheet,
  buildGlossary,
  buildMythsFacts,
} from './page-layouts-set-explainers-reference';

export type ExplainersSetLayoutId =
  | 'explain-how-it-works'
  | 'explain-anatomy'
  | 'explain-key-concepts'
  | 'explain-cheat-sheet'
  | 'explain-glossary'
  | 'explain-myths-facts'
  | 'explain-fact-file'
  | 'explain-lesson-summary'
  | 'explain-formula';

export const EXPLAINERS_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'explain-how-it-works',
    category: 'steps',
    label: 'How It Works',
    description: 'An image with numbered hotspots, a key to each step and the figure that sells it',
    whenToUse:
      'A picture with numbered hotspots and a key; use to explain how a product or system works.',
    build: buildHowItWorks,
  },
  {
    id: 'explain-anatomy',
    category: 'design',
    label: 'Anatomy',
    description: 'An image down the middle, six parts named either side on leader lines',
    whenToUse: 'A picture with six parts named on leader lines; use to label the parts of a thing.',
    build: buildAnatomy,
  },
  {
    id: 'explain-key-concepts',
    category: 'content',
    label: 'Key Concepts',
    description: 'One big idea in a hub, the six ideas behind it round it',
    whenToUse:
      'One big idea and the six ideas behind it; use to teach how parts of a topic connect.',
    build: buildKeyConcepts,
  },
  {
    id: 'explain-cheat-sheet',
    category: 'content',
    label: 'Cheat Sheet',
    description: 'Four groups of shortcuts, the keys on keycaps beside what they do',
    whenToUse:
      'A quick reference of shortcuts or commands in four groups; use for things people look up.',
    build: buildCheatSheet,
  },
  {
    id: 'explain-glossary',
    category: 'content',
    label: 'Glossary',
    description: 'Eight terms A to Z, each under its letter with a plain definition',
    whenToUse:
      'Eight terms explained in plain words, A to Z; use when a topic has jargon to unpick.',
    build: buildGlossary,
  },
  {
    id: 'explain-myths-facts',
    category: 'content',
    label: 'Myths and Facts',
    description: 'Four myths, each led by an arrow to the fact that corrects it',
    whenToUse: 'Four myths each set right by a fact; use to correct what people wrongly believe.',
    build: buildMythsFacts,
  },
  {
    id: 'explain-fact-file',
    category: 'content',
    label: 'Fact File',
    description: 'An image, a table of six key facts and one surprising one',
    whenToUse: 'A fact sheet about one thing: a picture, six key facts and one surprising one.',
    build: buildFactFile,
  },
  {
    id: 'explain-lesson-summary',
    category: 'content',
    label: 'Lesson Summary',
    description: 'What you can now do, key points, key words and a quiz question',
    whenToUse:
      'The end of a lesson: what learners can now do, key points, key words and a quiz question.',
    build: buildLessonSummary,
  },
  {
    id: 'explain-formula',
    category: 'design',
    label: 'Formula Explained',
    description: 'A rule set large, each term led to its meaning, and a worked example',
    whenToUse: 'A formula set large, each term explained, and a worked example.',
    build: buildFormula,
  },
];
