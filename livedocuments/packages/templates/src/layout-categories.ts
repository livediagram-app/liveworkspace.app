// The layout catalogues' categories (docs/specs/007-editor/pages-mode.md "Layouts", "Slide layouts", Work Tracker
// 1728): the eleven jobs a page does in a deck or a set of infographics, in the order a deck runs, shared by the slide
// catalogue and the infographic one. Each catalogue files its own layouts under them; a category with none is not
// offered. Pure data.

export type LayoutCategoryId =
  | 'intro'
  | 'agenda'
  | 'content'
  | 'highlights'
  | 'media'
  | 'data'
  | 'steps'
  | 'time'
  | 'design'
  | 'detail'
  | 'closing';

export type LayoutCategory = {
  id: LayoutCategoryId;
  label: string;
  // The job its layouts do, one line: what the spec says, and what an assistant reads to pick a category.
  job: string;
};

export const LAYOUT_CATEGORIES: readonly LayoutCategory[] = [
  {
    id: 'intro',
    label: 'Intro',
    job: 'Open the deck or a part of it: a title, a cover, a speaker, a question',
  },
  {
    id: 'agenda',
    label: 'Agenda',
    job: 'Say what is coming: the running order, contents and objectives',
  },
  { id: 'content', label: 'Content', job: 'Explain in words: points, ideas and columns of text' },
  {
    id: 'highlights',
    label: 'Highlights',
    job: 'Make one thing land: a statement, a quote, proof',
  },
  {
    id: 'media',
    label: 'Media',
    job: 'Let a picture lead: photos with words, and posters and social graphics',
  },
  { id: 'data', label: 'Data', job: 'Show numbers: figures, charts and progress' },
  { id: 'steps', label: 'Steps', job: 'Show how something happens: a process, a funnel, a cycle' },
  { id: 'time', label: 'Time', job: 'Show when: timelines, roadmaps and plans' },
  {
    id: 'design',
    label: 'Design',
    job: 'Show how ideas relate: frameworks and diagrams such as a Venn or a matrix',
  },
  {
    id: 'detail',
    label: 'Detail',
    job: 'Lay out detail to read up close: comparisons, tables and decisions',
  },
  {
    id: 'closing',
    label: 'Closing',
    job: 'End well: a summary, the ask, the team, thanks and questions',
  },
];
