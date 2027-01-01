import type { ComparisonRow, DeepDiveSection, Faq } from '@liveworkspace/comparisons';
import { PRICE, PRO } from './plan';

// livepeople's side of the rows its comparisons share, written once so the pages can't drift apart
// (packages/comparisons/README.md "livepeople"). Each is what a spec under livepeople/docs/specs says.
export const US = {
  price: PRICE,
  open: 'Yes, MIT-licensed',
  timeline:
    'One file for each person: catchups, performance, meetings and comments on one timeline, newest first',
  catchup:
    'Last time’s notes, themes and open actions beside the new one, with how it felt, headed sections and reminders',
  actions:
    'Each has someone to do it and a due date, and one list covers every person you can open',
  reviews:
    'Optional. Pulls in every record from the period, with a rating from 1 to 5 and pinned highlights',
  other:
    'Not involved. livepeople doesn’t tell the person or give them a way in; an optional summary email holds only agreed actions and parts you marked',
  privacy: 'Only you, until you share the file. Links need sign-in, and there is no public link',
  ai: 'Drafts when you press a button, with built-in AI or your own key. Also an MCP server and a CLI, with your own access, marked on everything they add',
};

export const row = (label: string, us: string, them: string): ComparisonRow => ({
  label,
  us,
  them,
});

export const FREE_FAQ: Faq = {
  q: 'Is livepeople free?',
  a: PRO
    ? 'It is MIT-licensed open source, and the hosted version is free for any number of people, records and actions. The free plan holds two performance reviews for each person. Pro, the liveworkspace subscription, lifts that and lets you change the rating scale. Keeping people in your account is free too. Someone kept only in your browser needs no account.'
    : 'It is MIT-licensed open source, and the hosted version is free to use. An account is free too, and someone kept only in your browser needs none.',
};

export const MOVE_FAQ = (name: string, how: string): Faq => ({
  q: `Can I move my ${name} notes to livepeople?`,
  a: `There is no ${name} importer. ${how} Many people start fresh with the next catchup and bring over only the last one or two.`,
});

export const PERSON_FAQ: Faq = {
  q: 'Will the person know I keep a file on them?',
  a: 'livepeople doesn’t tell them, and it gives them no way to open the file unless you share it with them. You are responsible for what you record and for the rules where you work, which may give someone the right to see what is written about them. Write as if they will read it one day.',
};

export const PRIVATE_SECTION: DeepDiveSection = {
  heading: 'Whose file it is',
  paragraphs: [
    'A person in your own space can be opened by you and no one else. Search and the Explorer know their name, how many records there are and when the file last changed, and nothing that was written.',
    'If you do share a file, or move it to a team, livepeople first says how many records will become visible and to whom. Every link needs signing in.',
  ],
};
