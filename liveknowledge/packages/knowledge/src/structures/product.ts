// The Product structures (setup-structures.ts, docs/specs/030-knowledgebase/describe-to-set-up.md "The start
// screen"): what the product does, what is learned about its users and how projects run.
import { p, way, type SetupStructure } from './shape';

export const PRODUCT_STRUCTURES: readonly SetupStructure[] = [
  {
    id: 'product-docs',
    name: 'Product Docs',
    line: 'What the product does and how to use it: guides, features and what changed.',
    group: 'product',
    pages: [
      way('Introduction', 'What the product is, and who it is for.', [
        ['What It Does', 'What the product helps people do, in two or three sentences.'],
        ['Who It Is For', 'The people the product is made for, and the jobs they bring to it.'],
      ]),
      p(
        'Getting Started',
        'The first steps with the product.',
        [],
        [
          p('Quick Start', 'From signing up to the first result in a few minutes.', [
            'Sign Up',
            'First Steps',
          ]),
          p('Key Concepts', 'The ideas the rest of the docs rely on.', ['Concepts']),
        ],
      ),
      p(
        'Guides',
        'Step by step help for the things people do most.',
        ['Finding a Guide'],
        [
          p('Inviting Your Team', 'Adding people, and choosing what each of them can do.', [
            'Inviting People',
            'Roles and Permissions',
          ]),
          p('Importing Your Data', 'Bringing work in from the tools you used before.', [
            'Supported Formats',
            'Running an Import',
          ]),
          p('Settings', 'Every setting, and what it changes.', ['Account', 'Workspace']),
        ],
      ),
      p('Integrations', 'Connecting the product to other tools.', [
        'Available Integrations',
        'Setting Up',
      ]),
      p('Release Notes', 'What changed in each release.', ['Latest Release']),
    ],
  },
  {
    id: 'research-library',
    name: 'Research Library',
    line: 'Every study in one place, what they add up to, and how research is done here.',
    group: 'product',
    pages: [
      way('About This Library', 'What is kept here, and how to find a study.', [
        [
          'Finding a Study',
          'Search by product area, method or date; each study page says what it found.',
        ],
        [
          'Adding a Study',
          'Copy a study page, fill in the question, method and findings, and file it under Studies.',
        ],
      ]),
      p(
        'Studies',
        'Each study: its question, its method and what it found.',
        ['How to Write Up a Study'],
        [
          p('Interviews', 'Interview studies, one page each.', ['Recent Interviews']),
          p('Usability Tests', 'Usability tests, and what they showed.', ['Recent Tests']),
          p('Surveys', 'Surveys, their questions and their results.', ['Recent Surveys']),
        ],
      ),
      p(
        'Insights',
        'What the research adds up to, across studies.',
        [],
        [
          p('Key Findings', 'The findings that hold across several studies.', ['Findings']),
          p('Personas', 'Who the users are, and what they need.', [
            'Who They Are',
            'What They Need',
          ]),
          p('Open Questions', 'What is not known yet, and how it could be learned.', ['Questions']),
        ],
      ),
      p(
        'Methods',
        'How research is done here.',
        [],
        [
          p('Planning a Study', 'Writing the question, choosing a method and recruiting.', [
            'The Question',
            'Choosing a Method',
            'Recruiting',
          ]),
          p('Consent and Data', 'Consent, recordings and how long data is kept.', [
            'Consent',
            'Storing Data',
          ]),
        ],
      ),
      p('Participants', 'Who has taken part, and how to reach new people.', [
        'The Panel',
        'Finding Participants',
      ]),
    ],
  },
  {
    id: 'project-hub',
    name: 'Project Hub',
    line: 'One project from start to finish: its plan, its decisions, its meetings and how it went.',
    group: 'product',
    pages: [
      way('Overview', 'What the project is for, who is on it and where it stands.', [
        ['Goals', 'What the project must achieve, and how we will know it has.'],
        ['Team', 'Who is on the project, and what each person owns.'],
        ['Status', 'Where the project stands this week: on track, at risk or blocked.'],
      ]),
      p(
        'Planning',
        'What will be done, and when.',
        [],
        [
          p('Scope', 'What is in the project, and what is not.', ['In Scope', 'Out of Scope']),
          p('Roadmap', 'The milestones, and their dates.', ['Milestones']),
          p('Risks', 'What could go wrong, and what is being done about it.', ['Risk Log']),
        ],
      ),
      p('Decisions', 'Each decision taken, with its reasons.', ['Decision Log']),
      p(
        'Meetings',
        'Notes from the project’s meetings, newest first.',
        [],
        [
          p('Kickoff', 'The first meeting: goals, roles and ways of working.', ['Goals', 'Roles']),
          p('Weekly Updates', 'What happened this week, and what is next.', [
            'This Week',
            'Next Week',
          ]),
        ],
      ),
      p('Status Reports', 'Regular reports for the people the project answers to.', [
        'Latest Report',
      ]),
      p('Retrospective', 'What went well, what did not and what to change next time.', [
        'What Went Well',
        'What to Change',
      ]),
    ],
  },
  {
    id: 'product-strategy',
    name: 'Product Strategy',
    line: 'Where the product is going and why: its vision, its roadmap, the bets and how they are measured.',
    group: 'product',
    pages: [
      way('Vision', 'What the product will be, and for whom.', [
        ['Where We Are Going', 'Where the product will be in three years, in a sentence or two.'],
        [
          'Who It Is For',
          'The people the product serves first, and the problem it solves for them.',
        ],
      ]),
      p(
        'Strategy',
        'How the product gets there.',
        [],
        [
          p('Market', 'The market, the customers in it and the competition.', [
            'The Market',
            'Competitors',
          ]),
          p('Principles', 'The rules product decisions follow.', ['Our Principles', 'Using Them']),
          p('Bets', 'The big bets for this year, and why each one.', ['This Year']),
        ],
      ),
      p('Roadmap', 'What is being built now, next and later.', ['Now', 'Next', 'Later']),
      p('Launches', 'Each launch: what shipped, and how it was announced.', [
        'Recent Launches',
        'Announcing a Launch',
      ]),
      p('Metrics', 'How success is measured, and the numbers today.', ['Key Metrics', 'Targets']),
      p('Decisions', 'Product decisions taken, with their reasons.', ['Decision Log']),
    ],
  },
];
