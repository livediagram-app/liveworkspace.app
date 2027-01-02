// The journeys someone can be started on (livemanage/docs/specs/006-person/journeys.md), and the job roles that say which to
// suggest. A role is only ever words: what was typed is matched, and nothing is looked up.
import type { Journey } from '@livemanage/people';
import { familiesOf, type RoleFamily } from './families';

const JOURNEY_GROUPS = ['Starting', 'Growing', 'Support', 'Changing'] as const;
type JourneyGroup = (typeof JOURNEY_GROUPS)[number];

export type JourneyTemplate = {
  id: string;
  title: string;
  description: string;
  group: JourneyGroup;
  /** How long it usually takes. */
  lasts: string;
  /** Whose role it is made for. Empty is anyone. */
  families: readonly RoleFamily[];
  phases: readonly { title: string; steps: readonly { title: string; text: string }[] }[];
};

/** "Title | how" is one step. */
const phase = (title: string, ...steps: string[]) => ({
  title,
  steps: steps.map((step) => {
    const [name = '', text = ''] = step.split(' | ');
    return { title: name, text };
  }),
});

export const JOURNEY_TEMPLATES: readonly JourneyTemplate[] = [
  {
    id: 'new-starter',
    title: 'New Starter',
    description: 'From before their first day to settled in, over three months.',
    group: 'Starting',
    lasts: '3 months',
    families: [],
    phases: [
      phase(
        'Before They Start',
        'Order equipment and accounts | Ask early, so everything works on the first morning.',
        'Plan their first week | Leave gaps. A full diary is hard to take in.',
        'Choose a buddy | Someone outside your line, for the questions they won’t ask you.',
        'Tell the team who is joining | Say what they will do and when they start.',
      ),
      phase(
        'First Week',
        'Welcome them and show them round | Cover the practical things first.',
        'Hold the first catchup | Ask how they like to work and what they need from you.',
        'Explain how the team works | Meetings, tools, and who decides what.',
        'Give them one small piece of real work | Something they can finish in the week.',
      ),
      phase(
        'First Month',
        'Agree what good looks like at three months | Write it down together.',
        'Introduce the people they will work with | A short chat with each is enough.',
        'Ask what surprised them | New eyes see what the team has stopped noticing.',
        'Give feedback on their first work | Be specific about what to keep doing.',
      ),
      phase(
        'Settling In',
        'Hand over something they own | Say clearly what is theirs to decide.',
        'Hold a three month review | Go through what you agreed in the first month.',
        'Agree what comes next | Goals for the next quarter and what they want to learn.',
      ),
    ],
  },
  {
    id: 'team-onboarding',
    title: 'Team Onboarding',
    description: 'For someone who knows the company and is new to your team.',
    group: 'Starting',
    lasts: '6 weeks',
    families: [],
    phases: [
      phase(
        'Handing Over',
        'Agree a start date with their current manager | And how any overlap will work.',
        'Ask what they are finishing first | Keep the first two weeks light if it runs over.',
        'Ask how they like to be managed | Their current manager can help with this too.',
      ),
      phase(
        'Learning the Team',
        'Walk through the team’s goals | And where their work fits in them.',
        'Sit in on the regular meetings | Listening only, at first.',
        'Meet everyone one to one | Ask each what they wish they had known.',
      ),
      phase(
        'Joining In',
        'Pair on a first piece of work | With whoever knows it best.',
        'Take over a regular task | One the team already does well.',
        'Agree what they own | Tell the team as well.',
        'Check how it is going at six weeks | What is clear now, and what still isn’t?',
      ),
    ],
  },
  {
    id: 'engineer-ramp-up',
    title: 'Engineer Ramp-Up',
    description: 'From a working setup to owning part of the system.',
    group: 'Starting',
    lasts: '3 months',
    families: ['engineering'],
    phases: [
      phase(
        'Set Up',
        'Get the code running on their machine | They fix the setup guide as they go.',
        'Get access to logs, dashboards and deploys | Ask for it all at once.',
        'Ship a small change | The aim is the whole path to live, not the change.',
      ),
      phase(
        'Learn the System',
        'Walk through the architecture | Then have them explain it back.',
        'Review other people’s changes | Asking questions counts as a review.',
        'Fix three real bugs | In different parts of the system.',
        'Shadow someone on call | If the team has a rota.',
      ),
      phase(
        'Own Something',
        'Design a feature and get it reviewed | Before any of it is built.',
        'Build it and release it | Including how you will know it works.',
        'Join the on-call rota | With someone to ask in the first week.',
        'Take ownership of an area | Agree what that means for both of you.',
      ),
    ],
  },
  {
    id: 'designer-ramp-up',
    title: 'Designer Ramp-Up',
    description: 'From learning the design system to leading a project.',
    group: 'Starting',
    lasts: '3 months',
    families: ['design'],
    phases: [
      phase(
        'Look Around',
        'Use the product as a customer would | Write down every point that is confusing.',
        'Learn the design system | And where it is out of date.',
        'Read the latest customer research | Then watch a session if there is one.',
      ),
      phase(
        'Contribute',
        'Improve one small flow | From the list they made in the first week.',
        'Share work early in a critique | Unfinished is better here.',
        'Pair with an engineer on a build | See what changes between design and live.',
      ),
      phase(
        'Lead',
        'Take a project from problem to release | With a clear measure of success.',
        'Run a round of user testing | Five people will show most of the problems.',
        'Add something to the design system | And tell the team how to use it.',
      ),
    ],
  },
  {
    id: 'product-ramp-up',
    title: 'Product and Project Ramp-Up',
    description: 'From listening to customers to owning a plan.',
    group: 'Starting',
    lasts: '3 months',
    families: ['product'],
    phases: [
      phase(
        'Listen',
        'Talk to five customers | Ask what they do today, not what they want built.',
        'Meet each team you depend on | Learn what slows them down.',
        'Learn the numbers that matter | And where to find them.',
      ),
      phase(
        'Take Part',
        'Run the team’s planning once | With the current owner in the room.',
        'Write up one problem worth solving | Who has it, how often, and what it costs.',
        'Close one open decision | And tell everyone who was waiting on it.',
      ),
      phase(
        'Own the Plan',
        'Set the goals for next quarter | With the team, not for them.',
        'Share the plan with stakeholders | Say what you are not doing as well.',
        'Look back on the first release | What would they do differently?',
      ),
    ],
  },
  {
    id: 'data-ramp-up',
    title: 'Data Ramp-Up',
    description: 'From finding the data to answers people act on.',
    group: 'Starting',
    lasts: '3 months',
    families: ['data'],
    phases: [
      phase(
        'Find Your Way',
        'Get access to the data and tools | Including what each source is for.',
        'Learn the definitions people use | The same word often means two things.',
        'Read how personal data must be handled | Before the first query on it.',
      ),
      phase(
        'Answer Questions',
        'Repeat an existing report from scratch | And explain any difference.',
        'Answer one real question | Ask what will be decided with it first.',
        'Fix one thing nobody trusts | Then tell the people who rely on it.',
      ),
      phase(
        'Lead the Way',
        'Own a dashboard or a model | And the questions that come with it.',
        'Present a finding to the wider team | One message, one chart.',
        'Suggest what to measure next | And why it would change a decision.',
      ),
    ],
  },
  {
    id: 'sales-ramp-up',
    title: 'Sales Ramp-Up',
    description: 'From learning the product to running their own deals.',
    group: 'Starting',
    lasts: '3 months',
    families: ['sales'],
    phases: [
      phase(
        'Learn',
        'Learn the product well enough to demo it | Practise on a colleague.',
        'Listen to five calls | Good ones and ones that went badly.',
        'Learn who buys and why | And who it isn’t for.',
      ),
      phase(
        'Practise',
        'Lead a call with someone beside them | Talk it through straight after.',
        'Handle the three most common objections | In their own words.',
        'Build a first pipeline | Quality before number.',
      ),
      phase(
        'Run It',
        'Run a deal from first call to close | With a check-in each week.',
        'Review a won deal and a lost one | What made the difference?',
        'Agree their target | And what they need to reach it.',
      ),
    ],
  },
  {
    id: 'marketing-ramp-up',
    title: 'Marketing Ramp-Up',
    description: 'From learning the audience to running a campaign.',
    group: 'Starting',
    lasts: '3 months',
    families: ['marketing'],
    phases: [
      phase(
        'Understand',
        'Learn who the audience is | Read what customers say in their own words.',
        'Learn the brand and its voice | Edit an old piece to match it.',
        'Look at what worked last year | And what didn’t.',
      ),
      phase(
        'Make',
        'Publish a first piece | Small, and with feedback before it goes out.',
        'Learn the tools and the calendar | Who approves what, and when.',
        'Meet sales and support | They hear the questions first.',
      ),
      phase(
        'Run',
        'Plan a campaign with a clear goal | One number it should move.',
        'Run it and share the result | Good or bad.',
        'Take over a channel | And agree how you will judge it.',
      ),
    ],
  },
  {
    id: 'support-ramp-up',
    title: 'Customer Support Ramp-Up',
    description: 'From shadowing to handling the hard conversations.',
    group: 'Starting',
    lasts: '2 months',
    families: ['support'],
    phases: [
      phase(
        'Shadow',
        'Use the product from sign-up onwards | Ask a question at every stop.',
        'Sit beside someone for a day | Watch how they find the answer.',
        'Learn what to pass on, and to whom | And how fast.',
      ),
      phase(
        'Answer',
        'Answer simple questions with a check first | Then without one.',
        'Learn the ten most common problems | Improve one of the answers.',
        'Handle an unhappy customer with help nearby | Talk about it afterwards.',
      ),
      phase(
        'Own',
        'Take a full day’s questions alone | With someone to ask.',
        'Report a pattern to the product team | Three examples make it real.',
        'Write or fix a help article | Something they kept explaining.',
      ),
    ],
  },
  {
    id: 'first-month-with-customers',
    title: 'First Month With Customers',
    description: 'For shops, hotels and restaurants: from watching a shift to running one.',
    group: 'Starting',
    lasts: '1 month',
    families: ['hospitality', 'retail'],
    phases: [
      phase(
        'First Shifts',
        'Show them round, front and back | Where things are, and who to call for what.',
        'Go through safety and the opening hours | Exits, first aid, and who holds the keys.',
        'Shadow someone good for a full shift | Watch how they greet people and finish.',
      ),
      phase(
        'Serving People',
        'Serve customers with someone beside them | Talk it through at the end of the shift.',
        'Learn the till or booking system | Practise the awkward cases, such as a refund.',
        'Learn the questions people ask most | And where to find the answer quickly.',
        'Work through a busy time together | Say what to do first when everyone wants something.',
      ),
      phase(
        'On Their Own',
        'Run a quiet shift alone | With someone to call.',
        'Handle a complaint and talk about it after | What they said, and what they could offer.',
        'Open or close on their own | With the list in hand the first time.',
        'Look back on the month | What is easy now, and what still isn’t?',
      ),
    ],
  },
  {
    id: 'hands-on-ramp-up',
    title: 'Hands-On Ramp-Up',
    description: 'For care, teaching, driving and trades: watch, do it together, then alone.',
    group: 'Starting',
    lasts: '3 months',
    families: ['healthcare', 'education', 'trades'],
    phases: [
      phase(
        'Before Working Alone',
        'Check their training and certificates | Note when each has to be renewed.',
        'Go through how to stay safe | For them and for the people around them.',
        'Learn how work is written up | What to record, where, and by when.',
        'Shadow someone experienced | On more than one kind of day.',
      ),
      phase(
        'Together',
        'Do the work with someone watching | Agree what they will look for first.',
        'Talk it through the same day | One thing to keep, and one to change.',
        'Practise what to do when it goes wrong | Who to call, and when to stop.',
      ),
      phase(
        'On Their Own',
        'Agree what they can do unsupervised | Add to it as they are ready.',
        'Take on a full day’s work | With someone to ask.',
        'Watch them work again at two months | Good habits slip quietly.',
        'Agree what they want to learn next | A certificate, a skill or a kind of work.',
      ),
    ],
  },
  {
    id: 'operations-ramp-up',
    title: 'Operations Ramp-Up',
    description: 'For finance, people and office roles: from the calendar to running it.',
    group: 'Starting',
    lasts: '3 months',
    families: ['operations'],
    phases: [
      phase(
        'Learn the Calendar',
        'List what happens every week, month and year | With who relies on each.',
        'Get access to the systems | And learn who approves what.',
        'Read the policies they will look after | Note anything unclear.',
      ),
      phase(
        'Do It Together',
        'Go through a full cycle beside someone | Such as a month end or a hire.',
        'Meet the people who ask for things | Learn what good service means to them.',
        'Write down one process that isn’t written | Then have someone follow it.',
      ),
      phase(
        'Run It',
        'Run a full cycle alone | With a check at the end.',
        'Remove one step nobody needs | Ask before it goes.',
        'Agree what they own | And what is still shared.',
      ),
    ],
  },
  {
    id: 'senior-starter',
    title: 'Senior or Leadership Starter',
    description: 'Their first 90 days: listen, agree, then change things.',
    group: 'Starting',
    lasts: '90 days',
    families: ['leadership'],
    phases: [
      phase(
        'Days 1 to 30: Listen',
        'Agree what they are here to change | And what they should leave alone.',
        'Meet everyone who reports to them | The same few questions to each.',
        'Meet the people they depend on | Ask what has been tried before.',
        'Hold off on big changes | Unless something is unsafe or unfair.',
      ),
      phase(
        'Days 31 to 60: Agree',
        'Share what they have heard | With you first, then the team.',
        'Agree three priorities | And what will wait.',
        'Fix one thing the team has asked for | Early trust is worth a lot.',
      ),
      phase(
        'Days 61 to 90: Act',
        'Start the first priority | With a clear owner and date.',
        'Set how the team will work together | Meetings, decisions, feedback.',
        'Review the first 90 days together | What is working, and what needs your help?',
      ),
    ],
  },
  {
    id: 'first-time-manager',
    title: 'Becoming a Manager',
    description: 'For someone taking on people for the first time.',
    group: 'Growing',
    lasts: '3 months',
    families: [
      'leadership',
      'engineering',
      'design',
      'product',
      'data',
      'sales',
      'support',
      'hospitality',
      'retail',
      'healthcare',
      'education',
      'trades',
    ],
    phases: [
      phase(
        'Getting Ready',
        'Talk about why they want it | And what they will miss.',
        'Agree what work they will hand over | They can’t do both jobs.',
        'Tell the team together | Be clear about what changes and when.',
      ),
      phase(
        'First Month',
        'Hold a first one-to-one with everyone | Mostly listening.',
        'Set a regular rhythm of catchups | And keep to it.',
        'Practise giving feedback | Plan the first hard one with them.',
      ),
      phase(
        'Finding Their Feet',
        'Delegate something they would rather keep | Notice how it feels.',
        'Handle a disagreement in the team | Be there to talk it through.',
        'Ask the team how it is going | Share the themes, never the names.',
        'Agree what to work on next | One habit at a time.',
      ),
    ],
  },
  {
    id: 'promotion',
    title: 'Preparing for Promotion',
    description: 'Find the gaps, fill them and make the case.',
    group: 'Growing',
    lasts: '6 months',
    families: [],
    phases: [
      phase(
        'See the Gap',
        'Read the next level together | Mark what they already do.',
        'Agree two or three gaps | With an example of what filled looks like.',
        'Be honest about the timing | And what isn’t in your hands.',
      ),
      phase(
        'Build the Evidence',
        'Find work that fills each gap | Real work, not extra work.',
        'Give feedback as it happens | Write down what they did.',
        'Ask others what they see | People who work with them closely.',
      ),
      phase(
        'Make the Case',
        'Write it up with examples | Let them read it.',
        'Talk to whoever decides, early | No surprises on the day.',
        'Tell them the result in person | And what happens next either way.',
      ),
    ],
  },
  {
    id: 'new-skill',
    title: 'Learning a New Skill',
    description: 'Choose one thing, practise it on real work and show it.',
    group: 'Growing',
    lasts: '2 months',
    families: [],
    phases: [
      phase(
        'Choose',
        'Pick one skill that matters now | To them and to the team.',
        'Say what being good at it looks like | So you both know when it’s done.',
        'Find a course, a book or a person | One is enough to begin.',
      ),
      phase(
        'Practise',
        'Set aside time each week | And protect it.',
        'Use it on a real piece of work | Low risk at first.',
        'Get feedback from someone who is good at it | Halfway, not at the end.',
      ),
      phase(
        'Show',
        'Teach the team one thing from it | Ten minutes is plenty.',
        'Decide whether to go deeper | Or choose the next thing.',
      ),
    ],
  },
  {
    id: 'mentor',
    title: 'Becoming a Mentor',
    description: 'For someone ready to help others grow.',
    group: 'Growing',
    lasts: '3 months',
    families: [],
    phases: [
      phase(
        'Prepare',
        'Talk about what a mentor does | Asking more than telling.',
        'Match them with someone | Outside their own line if you can.',
        'Agree how often they will meet | And what stays between them.',
      ),
      phase(
        'Meet',
        'Hold the first session | What does the other person want from it?',
        'Check in with you after three sessions | How it feels, not what was said.',
      ),
      phase(
        'Look Back',
        'Ask both how it is going | Separately.',
        'Decide whether to carry on | Ending well is fine too.',
      ),
    ],
  },
  {
    id: 'confidence',
    title: 'Building Confidence',
    description: 'For someone good who holds back.',
    group: 'Support',
    lasts: '3 months',
    families: [],
    phases: [
      phase(
        'Notice',
        'Tell them what you see them do well | With real examples.',
        'Ask where they hold back | And what would make it easier.',
        'Agree one place to start | Small and soon.',
      ),
      phase(
        'Try',
        'Present something to a friendly group | Practise with you first.',
        'Lead a small decision | Back them in front of others.',
        'Write down what went well each week | Read it together.',
      ),
      phase(
        'Stretch',
        'Take on something bigger | With a clear way to ask for help.',
        'Look back at where they started | What changed?',
      ),
    ],
  },
  {
    id: 'back-on-track',
    title: 'Getting Back on Track',
    description: 'Clear expectations and real support when work has slipped.',
    group: 'Support',
    lasts: '2 months',
    families: [],
    phases: [
      phase(
        'Understand',
        'Gather specific examples | What happened, not what you think of them.',
        'Check the rules with HR | Before anything formal.',
        'Talk, and listen first | There may be a reason you don’t know.',
      ),
      phase(
        'Agree',
        'Write down what needs to change | So either of you could judge it.',
        'Agree the help you will give | Time, training or less work.',
        'Set dates to check in | Weekly is usual.',
      ),
      phase(
        'Follow Through',
        'Hold each check-in | Even in a good week.',
        'Say clearly what has improved | And what hasn’t.',
        'Decide what happens next together | Close it properly if it’s done.',
      ),
    ],
  },
  {
    id: 'lighter-load',
    title: 'Easing the Load',
    description: 'For someone stretched or close to burning out.',
    group: 'Support',
    lasts: '6 weeks',
    families: [],
    phases: [
      phase(
        'Talk',
        'Ask how they really are | Somewhere private, with time.',
        'Ask what is taking the most out of them | Don’t guess.',
        'Share what help is available | And that using it is normal.',
      ),
      phase(
        'Take Something Away',
        'Stop or move at least one thing | This week.',
        'Agree hours and time off | And keep to them yourself.',
        'Tell others what has moved | Without saying why.',
      ),
      phase(
        'Keep Watch',
        'Check in every week | Short is fine.',
        'Bring work back slowly | At their pace.',
        'Change what caused it | Or it will come back.',
      ),
    ],
  },
  {
    id: 'career-change',
    title: 'Changing Role',
    description: 'Moving to a different kind of work in the company.',
    group: 'Changing',
    lasts: '4 months',
    families: [],
    phases: [
      phase(
        'Explore',
        'Talk about what draws them to it | And what they want to leave behind.',
        'Meet someone who does the job | For an honest picture.',
        'List what carries over | And what they would need to learn.',
      ),
      phase(
        'Try It',
        'Arrange a small piece of work there | With a clear end.',
        'Find a course or a mentor | For the biggest gap.',
        'Ask how it felt | Would they still choose it?',
      ),
      phase(
        'Move',
        'Agree the move with the other team | Date, level and support.',
        'Hand over their current work | Write down what only they know.',
        'Catch up a month after | Even though they are no longer yours.',
      ),
    ],
  },
  {
    id: 'long-leave',
    title: 'Long Leave and Return',
    description: 'Cover, contact and coming back after parental or other long leave.',
    group: 'Changing',
    lasts: 'Before and after',
    families: [],
    phases: [
      phase(
        'Before',
        'Check the policy together | Dates, pay and who to ask.',
        'Agree who covers what | And start the handover early.',
        'Agree how much contact they want | None is a fine answer.',
      ),
      phase(
        'While They Are Away',
        'Keep to what you agreed | No quick questions.',
        'Note what changes | One page to read when they are back.',
      ),
      phase(
        'Coming Back',
        'Agree how they want to return | Days, hours and a light first week.',
        'Bring them up to date | Start with the one page.',
        'Check in often in the first month | What they need may change.',
      ),
    ],
  },
  {
    id: 'leaving',
    title: 'Leaving the Team',
    description: 'A kind, tidy goodbye with nothing lost.',
    group: 'Changing',
    lasts: '1 month',
    families: [],
    phases: [
      phase(
        'The News',
        'Agree the last day | And what is still to be finished.',
        'Agree how the team will hear | Ask what they would like said.',
        'Tell HR and IT | So nothing is left to the last day.',
      ),
      phase(
        'Handing Over',
        'List everything they own | With a new owner for each.',
        'Write down what only they know | Then have someone try it.',
        'Introduce the new owners | To anyone outside the team.',
      ),
      phase(
        'Goodbye',
        'Ask what you could have done better | And listen.',
        'Thank them properly | In the way they would like.',
        'Return equipment and close accounts | On the last day.',
      ),
    ],
  },
];

export const journeyTemplateOf = (id: string): JourneyTemplate | null =>
  JOURNEY_TEMPLATES.find((template) => template.id === id) ?? null;

/** The journeys made for a role first, then the ones that suit anyone: a new starter's while they are new. */
export function suggestedJourneys(role: string, most = 4): JourneyTemplate[] {
  const families = familiesOf(role);
  const made = JOURNEY_TEMPLATES.filter((t) => t.families.some((f) => families.includes(f)));
  const anyone = JOURNEY_TEMPLATES.filter((t) => t.families.length === 0);
  // New Starter is always one of them.
  const [first, ...rest] = anyone;
  return [...made.slice(0, most - 1), ...(first ? [first] : []), ...rest].slice(0, most);
}

/** A journey from `phases`, starting on `date`. */
export function startedJourney(
  {
    title,
    phases,
  }: {
    title: string;
    phases: readonly { title: string; steps: readonly { title: string; text: string }[] }[];
  },
  date: string,
  newId: () => string,
): Journey {
  return {
    kind: 'journey',
    date,
    title,
    phases: phases.map((p) => ({
      id: newId(),
      title: p.title,
      steps: p.steps.map((step) => ({ id: newId(), ...step, doneOn: null, action: null })),
    })),
    actions: [],
  };
}
