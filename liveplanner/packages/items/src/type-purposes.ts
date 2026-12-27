// What a card type is for, in plain words (docs/specs/026-plan/item-types.md "A type says what it is for", Work
// Tracker 1644): where a person picks a type to add, each type reads its purpose rather than a field count. Every
// type liveplanner makes (the default types, the ready-made types and every template's own) has a line here, by id,
// read while the type keeps the name it was made with; any other type reads one made from its fields. Nothing is
// stored on the type. Pure data and one function; a guard test keeps one entry per type liveplanner makes.
import type { ItemTypeDef } from './item-types';

// The longest a purpose line may be: one short sentence under a type's name in a menu.
export const TYPE_PURPOSE_MAX = 60;

type Purpose = { label: string; purpose: string };

export const TYPE_PURPOSES: Readonly<Record<string, Purpose>> = {
  // The default types.
  project: { label: 'Project', purpose: 'A larger piece of work with dates and its own tasks' },
  task: { label: 'Task', purpose: 'A piece of work with an owner and a due date' },
  note: { label: 'Note', purpose: 'Something to write down and share, no owner needed' },
  idea: { label: 'Idea', purpose: 'A suggestion people can vote on' },
  action: { label: 'Action', purpose: 'A follow-up someone owns, with a checklist' },
  // The ready-made types a board preset brings.
  bug: { label: 'Bug', purpose: 'Something broken to find, fix and check' },
  story: { label: 'Story', purpose: 'A feature told from the user’s side, with points' },
  request: { label: 'Request', purpose: 'Something someone has asked for' },
  content: { label: 'Content', purpose: 'A piece to write, review and publish' },
  role: { label: 'Role', purpose: 'A job you are hiring for' },
  candidate: { label: 'Candidate', purpose: 'A person moving through your hiring steps' },
  'onboarding-task': { label: 'Onboarding Task', purpose: 'A step to get someone new started' },
  objective: { label: 'Objective', purpose: 'A goal for the quarter, measured by key results' },
  'key-result': { label: 'Key Result', purpose: 'A measurable result that shows a goal is met' },
  milestone: { label: 'Milestone', purpose: 'A date that marks a stage of the work' },
  'launch-check': { label: 'Launch Check', purpose: 'Something to confirm before you launch' },
  deal: { label: 'Deal', purpose: 'A sale in progress, with its value and contact' },
  ticket: { label: 'Ticket', purpose: 'A customer’s question or problem to resolve' },
  // Product Planning.
  'pp-initiative': { label: 'Initiative', purpose: 'A big outcome the product is working toward' },
  'pp-story': { label: 'User Story', purpose: 'A feature told from the user’s side, with points' },
  'pp-task': { label: 'Task', purpose: 'A piece of work with an owner and a due date' },
  'pp-bug': { label: 'Bug', purpose: 'Something broken to find, fix and check' },
  // Kanban.
  'kb-work-item': { label: 'Work Item', purpose: 'A piece of work moving across the board' },
  'kb-request': { label: 'Request', purpose: 'Something someone has asked the team for' },
  // Bug Tracker.
  'bt-bug': { label: 'Bug', purpose: 'Something broken, with its severity and where it was found' },
  // Sprint Board.
  'sb-story': { label: 'Story', purpose: 'A feature told from the user’s side, with points' },
  'sb-task': { label: 'Task', purpose: 'A piece of sprint work with an owner' },
  'sb-bug': { label: 'Bug', purpose: 'Something broken to fix this sprint' },
  // Content Calendar.
  'cc-post': { label: 'Post', purpose: 'A piece of content with a channel and publish date' },
  'cc-task': {
    label: 'Production Task',
    purpose: 'A step in making a post: write, design, review',
  },
  // Editorial.
  'ed-article': { label: 'Article', purpose: 'A piece to write, edit and publish' },
  'ed-task': { label: 'Production Task', purpose: 'A step in making an article ready' },
  // Hiring Pipeline.
  'hp-role': { label: 'Role', purpose: 'A job you are hiring for' },
  'hp-candidate': { label: 'Candidate', purpose: 'A person moving through your hiring steps' },
  'hp-onboarding': { label: 'Onboarding Step', purpose: 'A step to get a new hire started' },
  // Product Launch.
  'pl-workstream': { label: 'Workstream', purpose: 'One area of the launch, with an owner' },
  'pl-task': {
    label: 'Launch Task',
    purpose: 'A piece of launch work with an owner and a due date',
  },
  'pl-check': { label: 'Launch Check', purpose: 'Something to confirm before you launch' },
  // Feedback.
  'fb-feedback': { label: 'Feedback', purpose: 'What a customer told you, to sort and act on' },
  'fb-task': { label: 'Delivery Task', purpose: 'Work that answers a piece of feedback' },
  // Event Planning.
  'ev-workstream': { label: 'Workstream', purpose: 'One area of the event, with an owner' },
  'ev-task': { label: 'Event Task', purpose: 'A piece of event work with an owner and a due date' },
  // Sales Pipeline.
  'crm-deal': { label: 'Deal', purpose: 'A sale in progress, with its value and contact' },
  // Help Desk.
  'hd-ticket': { label: 'Ticket', purpose: 'A customer’s question or problem to resolve' },
  'hd-article': { label: 'Help Article', purpose: 'An answer to write once and share often' },
  // Client Onboarding.
  'co-client': { label: 'Client', purpose: 'A client you are bringing on board' },
  'co-task': { label: 'Onboarding Task', purpose: 'A step to get a client set up' },
  // Retrospective.
  'rt-note': { label: 'Retro Note', purpose: 'Something that went well or could go better' },
  'rt-idea': { label: 'Idea to Try', purpose: 'A change to try next time, to vote on' },
  'rt-action': { label: 'Action Item', purpose: 'A follow-up someone owns after the retro' },
  // Meeting Agenda.
  'ma-topic': { label: 'Agenda Topic', purpose: 'Something to talk about, with who leads it' },
  'ma-action': { label: 'Action Item', purpose: 'A follow-up someone owns after the meeting' },
  // Weekly Planner.
  'wk-todo': { label: 'To-Do', purpose: 'Something to get done this week' },
  'wk-errand': { label: 'Errand', purpose: 'A quick job out and about' },
  'wk-note': { label: 'Note', purpose: 'Something to remember, no due date needed' },
  // OKRs.
  'okr-objective': {
    label: 'Objective',
    purpose: 'A goal for the quarter, measured by key results',
  },
  'okr-key-result': {
    label: 'Key Result',
    purpose: 'A measurable result that shows a goal is met',
  },
  // Personal Goals.
  'pg-goal': { label: 'Goal', purpose: 'Something you want to achieve' },
  'pg-milestone': { label: 'Milestone', purpose: 'A step on the way to a goal' },
  // Study Planner.
  'sp-assignment': { label: 'Assignment', purpose: 'Coursework with a due date' },
  'sp-topic': { label: 'Revision Topic', purpose: 'A subject to revise, with how ready you feel' },
  // Trip Planner.
  'tr-idea': { label: 'Thing to Do', purpose: 'A place to see or something to do on the trip' },
  'tr-note': { label: 'Travel Note', purpose: 'Something to remember for the trip' },
  'tr-booking': { label: 'Booking', purpose: 'A flight, stay or ticket, with its dates' },
  'tr-item': { label: 'Packing Item', purpose: 'Something to pack' },
  // Reminders, Shopping List and Bucket List.
  'rm-reminder': { label: 'Reminder', purpose: 'Something to remember, with when it is due' },
  'sh-item': { label: 'Item', purpose: 'Something to buy, with its aisle and how many' },
  'bk-idea': { label: 'Idea', purpose: 'Something to do one day' },
};

// The fields a made-up purpose names, in order, by the words it uses for each.
const PURPOSE_FIELDS: readonly (readonly [field: string, words: string])[] = [
  ['assignee', 'an owner'],
  ['due', 'a due date'],
  ['start', 'a start date'],
  ['checklist', 'a checklist'],
  ['priority', 'a priority'],
  ['estimate', 'an estimate'],
  ['votes', 'votes'],
  ['labels', 'labels'],
];
// How many of them a made-up purpose names.
const PURPOSE_FIELDS_NAMED = 3;

// "a", "a and b", "a, b and c".
function inWords(parts: readonly string[]): string {
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

// What a type is for: its catalogue line while it keeps the name it was made with, else one made from its fields.
export function typePurpose(type: Pick<ItemTypeDef, 'id' | 'label' | 'fields'>): string {
  const known = Object.hasOwn(TYPE_PURPOSES, type.id) ? TYPE_PURPOSES[type.id] : undefined;
  if (known && known.label.toLowerCase() === type.label.trim().toLowerCase()) return known.purpose;
  const named = PURPOSE_FIELDS.filter(([field]) => type.fields.includes(field))
    .slice(0, PURPOSE_FIELDS_NAMED)
    .map(([, words]) => words);
  return named.length ? `A card with ${inWords(named)}` : 'A card with a title and notes';
}
