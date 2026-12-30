import type { BlogArticle } from '../types';

// Checked against main: the Business Proposal template (its sections, tables and footnote), exporting to PDF and
// Word, share links, Reader Insights (7 days on every plan, longer with Pro; readers are told) and Request Approval.
// There is no e-signature, and the guide says so.

const TEMPLATE = 'https://www.livedocuments.app/new?template=business-proposal';
const ARTICLES = 'https://www.livedocuments.app/help/pages/articles/';
const EXPORTING = 'https://www.livedocuments.app/help/account-and-data/exporting-documents/';
const INSIGHTS = 'https://www.livedocuments.app/help/collaboration/reader-insights/';
const APPROVAL = '/help/collaboration/sharing/request-approval/';
const SHARING = '/help/collaboration/sharing/';

export const businessProposal: BlogArticle = {
  slug: 'business-proposal',
  title: 'How to Write a Business Proposal That Gets a Yes',
  searchTerm: 'business proposal template',
  description:
    'Write a proposal that is easy to say yes to: their problem first, a clear price and one next step. Section by section, with a worked example and template.',
  lede: 'They already like you, or they wouldn’t have asked. Now make it easy to agree.',
  summary: 'Their problem first, a clear price, and one obvious next step.',
  apps: ['livedocuments'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livedocuments',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'business-proposal.webp',
    alt: 'A business proposal for a new coffee shop website, open on its title page with who it is for, who wrote it and its contents.',
    tint: 'livedocuments',
  },
  answer:
    'Open with the client’s problem in their own words, then say what you will do, when, and for how much. Put the price in a table, with what each part covers. Show one result you have got for someone similar. End with a single next step and a date. Keep it to three or four pages, and talk to them before you send it, so nothing in it is a surprise.',
  sections: [
    {
      id: 'before-you-write',
      title: 'Win It Before You Write It',
      blocks: [
        {
          kind: 'p',
          text: 'A proposal should confirm a conversation, not start one. If you are guessing at the budget, the deadline or who decides, you are writing fiction, and your price will look like it. Ring them first and ask:',
        },
        {
          kind: 'list',
          items: [
            'What happens if you do nothing about this?',
            'What have you already tried?',
            'Who else will read this, and what will they worry about?',
            'What sort of budget did you have in mind? A range is fine.',
            'When would you need it working?',
          ],
        },
        {
          kind: 'p',
          text: 'Write their answers down word for word. The first page of your proposal has just been written for you. If they won’t talk to you for twenty minutes, think hard about spending a day on the document.',
        },
      ],
    },
    {
      id: 'the-sections',
      title: 'Seven Sections, in This Order',
      blocks: [
        {
          kind: 'table',
          head: ['Section', 'What it has to do', 'From the example'],
          rows: [
            [
              'Summary',
              'Say it all in three sentences, price included',
              'A new site in eight weeks for a fixed £24,000',
            ],
            [
              'The problem',
              'Show you listened, with numbers',
              'Checkout takes six steps, and half of people give up',
            ],
            ['Our approach', 'What you will do, in plain steps', 'Discover, design, build, launch'],
            ['Timeline', 'What they get, and when', 'A tested prototype in week four'],
            ['Investment', 'The price, broken into parts', 'Discovery and design, £8,000'],
            [
              'Why us',
              'One result, for someone like them',
              'Raised a bakery’s online orders by 64%',
            ],
            ['Next steps', 'One thing to do, and a date', 'Sign by 30 April to start on 10 May'],
          ],
        },
        {
          kind: 'p',
          text: 'Notice where “why us” is. Most proposals open with it: founded in 2009, passionate about excellence. The reader is waiting to find out whether you understood them. Tell them that first.',
        },
      ],
    },
    { id: 'template', title: 'Start From a Finished Proposal', blocks: [{ kind: 'try' }] },
    {
      id: 'the-price',
      title: 'How to Show the Price',
      blocks: [
        {
          kind: 'p',
          text: 'Never make someone hunt for it. They will flick to it anyway, and if it is hidden they will wonder why. Then make it easy to defend to whoever holds the money:',
        },
        {
          kind: 'list',
          items: [
            'Break it into three or four parts that match your timeline. One big number invites “can you do it for less?” Parts invite “could we do that bit later?”',
            'Say what is not included, such as VAT, photography or changes after sign-off. It feels awkward for a minute and saves you in month two.',
            'Offer a smaller first step if the whole is a big leap. Two weeks of discovery is easier to agree to than six months of trust.',
            'Say when you are paid. “Half on signing, half on launch” is one line.',
          ],
        },
        {
          kind: 'p',
          text: 'If you use a figure as proof, say where it came from. The template puts the source of its 64% in a footnote. A client who checks one number and finds it honest will believe the rest.',
        },
      ],
    },
    {
      id: 'send-it',
      title: 'Send It, Then Follow Up Well',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Get a second pair of eyes',
              body: `Ask a colleague to approve it before it goes, and to check the sums and the client’s name ([Request approval](${APPROVAL})). Every firm has a story about the wrong name.`,
            },
            {
              title: 'Choose how it arrives',
              body: `A PDF is what most finance teams want, and Word suits a client whose lawyer will mark it up ([Exporting](${EXPORTING})). A view-only link means a corrected typo reaches everyone at once ([Sharing](${SHARING})).`,
            },
            {
              title: 'See whether it was read',
              body: `If you sent a link, Reader Insights shows how many times it was opened, how far people got and where they stopped, over the last seven days, or longer with Pro. Readers are told that you can see it was opened ([Reader insights](${INSIGHTS})).`,
            },
            {
              title: 'Ring them in three days',
              body: 'Don’t ask whether they have had a chance to look. Ask which part they would change. It is a much easier question to answer, and a much more useful one to hear.',
            },
          ],
        },
        {
          kind: 'p',
          text: 'If the answer is no, ask why, thank them and write it down. Save the good ones too. By your fifth proposal you will be reusing half of the last four, which is as it should be.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How long should a business proposal be?',
      answer:
        'Three or four pages for most work. If a formal tender asks for more, follow its rules exactly, and still put a one-page summary at the front.',
    },
    {
      question: 'Can clients sign it online?',
      answer:
        'Not inside livedocuments, which has no e-signature. Export the PDF and use the signing tool you already have, or accept a clear “yes, please go ahead” by email if your contract allows it.',
    },
    {
      question: 'What is the difference between a proposal and a quote?',
      answer:
        'A quote is a price for something the client has already defined. A proposal explains what you think they should do and why. If they know precisely what they want, send the quote.',
    },
    {
      question: 'Can I use my own logo and colours?',
      answer: `Yes. Add your logo to the page and set the document’s fonts, colours and headers in its style ([Articles](${ARTICLES})). Keep it plain. It should look like it came from you, not from a brochure.`,
    },
  ],
  try: {
    title: 'Open the Business Proposal',
    body: 'A complete proposal with contents, a timeline and a price table. Write your client’s problem over it.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livedocuments',
    name: 'Business Proposal',
    hint: 'No sign-up needed to start.',
  },
  related: ['project-brief', 'simple-crm', 'client-onboarding'],
};
