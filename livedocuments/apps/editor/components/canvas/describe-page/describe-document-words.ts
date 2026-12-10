// Describe a Document's words for each kind (docs/specs/007-editor/describe-a-document.md "Kinds", "The dialog"): its
// name, the switch's two sides, a row's noun, the build button, the examples and the toast. One table, so the start's
// tile, the switch, the dialog and the toast name the kind alike.
import type { DocumentDraftKind } from '@livedocuments/api-schema';
import type { DescribeExample } from '@liveworkspace/automations-ui/DescribePrompt';

type DescribeDocumentWords = {
  // "Describe a Deck": the dialog's title and the start tile's.
  title: string;
  // The switch: "One Slide" and "Whole Deck".
  one: string;
  whole: string;
  // What it does, as a guest's sign-in gate says it (describe-a-document.md "Who").
  explain: string;
  // A row of the outline, one and many: "slide", "slides".
  row: string;
  rows: string;
  placeholder: string;
  examples: readonly DescribeExample[];
};

export const DESCRIBE_DOCUMENT_WORDS: Record<DocumentDraftKind, DescribeDocumentWords> = {
  slide: {
    title: 'Describe a Deck',
    one: 'One Slide',
    whole: 'Whole Deck',
    explain:
      'AI makes every page from your words: say what it is about, or paste your notes, and it writes an outline, then each page.',
    row: 'slide',
    rows: 'slides',
    placeholder:
      'A 10-slide pitch for our budgeting app to small-business owners: the problem, how it works, pricing and next steps. Or paste your notes.',
    examples: [
      {
        label: 'Team Update',
        text: 'A quarterly all-hands deck: how the quarter went in numbers, what customers told us, the plan for next quarter and what we need from everyone.',
      },
      {
        label: 'Product Launch',
        text: 'Launch slides for Jot, a notes app that files your notes for you: the problem, four ideas behind it, beta numbers, how it works and how to get it.',
      },
      {
        label: 'Training',
        text: 'Ten minutes of security training for office staff: phishing, strong passwords, two-factor, and what to do when something looks wrong.',
      },
    ],
  },
  infographic: {
    title: 'Describe an Infographic',
    one: 'One Page',
    whole: 'Whole Infographic',
    explain:
      'AI makes every page from your words: say what it is about, or paste your notes, and it writes an outline, then each page.',
    row: 'page',
    rows: 'pages',
    placeholder:
      'An infographic on recycling at home: a surprising fact, the numbers, and tips to do it better. Or paste your notes.',
    examples: [
      {
        label: 'Fact Sheet',
        text: 'An infographic about coffee: how much the world drinks, instant against filter, and four myths and facts.',
      },
      {
        label: 'Survey Results',
        text: 'Our staff survey results: 87% answered, 78% would recommend us, what people liked and what they want changed.',
      },
      {
        label: 'Our Values',
        text: 'Our six company values as a poster, and the ideas board from the workshop where we chose them.',
      },
    ],
  },
  article: {
    title: 'Describe an Article',
    one: 'One Section',
    whole: 'Whole Article',
    explain:
      'AI makes every page from your words: say what it is about, or paste your notes, and it writes an outline, then each page.',
    row: 'section',
    rows: 'sections',
    placeholder:
      'An article for the staff newsletter on our four-day week trial: why, how it works, what we measure and what happens next. Or paste your notes.',
    examples: [
      {
        label: 'Newsletter',
        text: 'A newsletter article on our four-day week trial: why we are trying it, how it works, what we will measure, common worries and what happens next.',
      },
      {
        label: 'How-To Guide',
        text: 'A guide for managers on running a new starter’s first week well: before day one, day one, the rest of the week, and after.',
      },
      {
        label: 'Policy',
        text: 'Our expenses policy, written plainly: what it covers, what you can claim, what you cannot, and how to claim.',
      },
    ],
  },
};

// The line under the title, and the start tile's.
export const DESCRIBE_DOCUMENT_LINE =
  'Say what it is about, or paste your notes, and AI makes every page.';

/** "10 slides", "1 section". */
export const countOf = (kind: DocumentDraftKind, n: number) =>
  `${n} ${n === 1 ? DESCRIBE_DOCUMENT_WORDS[kind].row : DESCRIBE_DOCUMENT_WORDS[kind].rows}`;

const capital = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;

/** "Build 10 Slides". */
export const buildLabel = (kind: DocumentDraftKind, n: number) =>
  `Build ${n} ${capital(n === 1 ? DESCRIBE_DOCUMENT_WORDS[kind].row : DESCRIBE_DOCUMENT_WORDS[kind].rows)}`;

/** The toast: "Made 10 slides with AI", "Made an article with AI". */
export const madeToast = (kind: DocumentDraftKind, n: number) =>
  kind === 'article' ? 'Made an article with AI' : `Made ${countOf(kind, n)} with AI`;

/** "Making slide 3 of 10". */
export const makingLine = (kind: DocumentDraftKind, at: number, of: number) =>
  `Making ${DESCRIBE_DOCUMENT_WORDS[kind].row} ${at} of ${of}`;

// The fixed words the dialog says for itself.
export const DESCRIBE_DOCUMENT_SAID = {
  failed: 'That didn’t work. Check your connection and try again.',
  notAdded:
    'The pages couldn’t be added: the tab is locked, now holds another kind of page, or has no room for them.',
  tooMany: (room: number, kind: DocumentDraftKind) =>
    `This tab has room for ${countOf(kind, room)} more. Remove some rows to build.`,
  slow: 'Still working. A model that thinks first can take up to a minute.',
} as const;
