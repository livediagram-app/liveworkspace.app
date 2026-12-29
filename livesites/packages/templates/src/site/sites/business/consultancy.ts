// A strategy consultancy in London (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'partners@meridianadvisory.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960271' };

export const CONSULTANCY_SITE: SiteTemplate = {
  id: 'consultancy',
  name: 'Meridian Advisory',
  label: 'Strategy consultancy',
  blurb:
    'A strategy consultancy with its services, a way of working, case studies, insights and a first conversation.',
  category: 'Business',
  keywords: ['consultancy', 'consultant', 'strategy', 'advisory', 'management consulting', 'board'],
  theme: templateTheme({
    type: themeType('playfair-display', 'work-sans', 600, 1.36, {
      headingTracking: -0.015,
      baseSize: 17,
    }),
    palette: {
      background: '#f7f4ee',
      surface: '#ebe5d8',
      text: '#14213d',
      muted: '#4b5163',
      accent: '#8a6420',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#0c1528',
      surface: '#152139',
      text: '#efe9dc',
      muted: '#b4ae9f',
      accent: '#d4b06a',
      'accent-ink': '#0c1528',
    },
    shape: 'square',
    motion: 'calm',
  }),
  look: 'Navy & Brass',
  description:
    'Meridian Advisory is a strategy consultancy in Clerkenwell, London, working with the boards of mid-sized and family-owned firms on growth, succession and change.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Meridian Advisory',
      buttons: [{ text: 'Start a Conversation', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Meridian Advisory',
      body: 'Fewer slides, better decisions, and the people who did the thinking still in the room when it is done.',
      note: '© 2026 Meridian Advisory LLP · Registered in England and Wales, OC421907 · 41 St John Street, London EC1M 4AN',
      items: [
        { title: 'Office', text: '41 St John Street\nClerkenwell\nLondon EC1M 4AN' },
        { title: 'Talk to Us', text: 'partners@meridianadvisory.co.uk\n01632 960 271' },
        { title: 'Read', text: 'Insights\nThe Quarterly Note' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Meridian Advisory helps the boards of mid-sized and family-owned firms decide where to grow, what to stop and who leads next. A partner-led strategy consultancy in Clerkenwell.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Strategy consultancy, Clerkenwell',
            heading: 'Clear decisions for boards that have outgrown their old plan.',
            body: 'We work with owner-managed and mid-sized firms, usually between £20m and £250m in turnover, on the questions that decide the next ten years: where to grow, what to sell, and who leads when the founder steps back.',
            buttons: [
              { text: 'Start a Conversation', link: pageLink('contact') },
              { text: 'How We Work', link: pageLink('approach') },
            ],
            image: {
              art: 'grid',
              alt: 'Two partners talking at a long table in a Georgian meeting room',
            },
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Recent clients',
            heading: 'Boards we have sat beside since 2019',
            items: [
              { title: 'Ashcombe Foods' },
              { title: 'Pennine Freight' },
              { title: 'Hollis & Grey' },
              { title: 'Tamar Housing Group' },
              { title: 'Oakwell Engineering' },
              { title: 'The Brightwater Trust' },
              { title: 'Calloway Interiors' },
              { title: 'Northmoor Dairies' },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'What we do',
            heading: 'Four kinds of work, all of it at board level.',
            body: 'We keep our offer narrow on purpose. If a question is better answered by someone else, we will tell you who.',
            items: [
              {
                icon: 'compass',
                title: 'Growth strategy',
                text: 'Which markets, products and acquisitions are worth your capital, with the numbers that prove it.',
              },
              {
                icon: 'users',
                title: 'Succession and governance',
                text: 'Planning the handover from a founder or family, and building a board that can hold the next leader to account.',
              },
              {
                icon: 'layers',
                title: 'Operating model',
                text: 'Structures, roles and decision rights for a firm that has doubled in size and still runs like a start-up.',
              },
              {
                icon: 'shield',
                title: 'Turnaround',
                text: 'A twelve-week plan when margins, a lender or a market have turned against you, owned by your own team.',
              },
            ],
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Case studies',
            heading: 'What changed, and what it was worth',
            body: 'Each client agreed to be named. The figures are theirs, checked by their finance directors.',
            items: [
              {
                title: 'Ashcombe Foods: from one customer to five',
                meta: 'Growth strategy · 2025',
                text: 'Sixty per cent of sales went to one supermarket. Eighteen months after our review, no customer is more than a quarter of turnover and margin is up four points.',
                image: { art: 'grid', alt: 'A packing line at a Somerset food producer' },
              },
              {
                title: 'Hollis & Grey: a founder hands over',
                meta: 'Succession · 2024',
                text: 'We ran a two-year succession for a 40-year-old furniture maker: a new chief executive chosen from inside, two independent directors and a family charter.',
                image: {
                  art: 'portrait',
                  alt: 'The founder and new chief executive in the workshop',
                },
              },
              {
                title: 'Pennine Freight: twelve weeks to stable',
                meta: 'Turnaround · 2023',
                text: 'A lost contract left a £3.1m hole. The plan we built with the management team closed it in three quarters, without a single depot closure.',
                image: { art: 'peaks', alt: 'Lorries lined up at a depot below the Pennines' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'From a client',
            heading: 'Why boards come back',
            items: [
              {
                text: 'They asked the question nobody on our board wanted to ask, then stayed long enough to help us answer it. Two years on, we still use their paper as our plan.',
                title: 'Catherine Hollis',
                meta: 'Chair, Hollis & Grey',
                image: { art: 'portrait', alt: 'Catherine Hollis, chair of Hollis & Grey' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Bring us the question your board keeps putting off.',
            body: 'A first meeting is an hour with a partner, free of charge, and you leave it with a clearer question even if you never hire us.',
            buttons: [
              { text: 'Book a First Meeting', link: pageLink('contact') },
              { text: 'Read Our Insights', link: pageLink('insights') },
            ],
          },
        },
      ],
    },
    {
      key: 'services',
      title: 'Services',
      route: '/services',
      description:
        'Growth strategy, succession and governance, operating model and turnaround work for mid-sized and family-owned firms, with typical scope, length and fees.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Services',
            heading: 'We take on six engagements at a time, so a partner leads every one.',
            body: 'Most of our work is one of four kinds. Each starts with a short diagnostic, so you know what you are buying before you commit to the rest.',
            buttons: [
              { text: 'Talk to a Partner', link: pageLink('contact') },
              { text: 'See Our Approach', link: pageLink('approach') },
            ],
            image: { art: 'stripes', alt: 'Board papers marked up in pencil on a table' },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'In detail',
            heading: 'What each engagement looks like',
            body: 'Lengths are typical. We agree the scope in writing before any work begins.',
            items: [
              {
                icon: 'compass',
                title: 'Growth strategy, 10 to 14 weeks',
                text: 'Market sizing, customer interviews and a hard look at your own numbers, ending in a board paper with three costed options and our recommendation.',
                image: { art: 'peaks', alt: 'A partner presenting options to a board' },
              },
              {
                icon: 'users',
                title: 'Succession and governance, 6 to 24 months',
                text: 'From a founder’s first conversation to a new leader’s first year: candidate assessment, board design, family charters and a handover plan with dates.',
                image: { art: 'portrait', alt: 'A family business’s directors around a table' },
              },
              {
                icon: 'layers',
                title: 'Operating model, 8 to 12 weeks',
                text: 'Who decides what, who reports to whom and what the leadership team should stop doing, tested in workshops with the people who will live with it.',
                image: { art: 'grid', alt: 'Sticky notes mapping roles on a meeting room wall' },
              },
              {
                icon: 'shield',
                title: 'Turnaround, 12 weeks',
                text: 'A cash forecast you can trust, a plan your lender will back, and a weekly meeting that keeps it on track. We work alongside your finance director, never around them.',
                image: { art: 'stack', alt: 'A thirteen-week cash forecast pinned to a board' },
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Fees',
            heading: 'What our work usually costs',
            body: 'Fixed fees for a fixed scope, invoiced in stages. Expenses at cost. VAT is added at 20%.',
            items: [
              {
                title: 'Diagnostic',
                meta: '£18,000',
                text: 'Three weeks. Interviews, numbers and a board session that frames the real question.',
                points: ['Up to 15 interviews', 'A written diagnosis', 'Half-day board session'],
                button: { text: 'Ask About a Diagnostic', link: pageLink('contact') },
              },
              {
                title: 'Engagement',
                meta: 'from £65,000',
                text: 'Ten to fourteen weeks, led by a partner with a team of two or three.',
                points: [
                  'Everything in the diagnostic',
                  'Costed options and a plan',
                  'Monthly board updates',
                ],
                button: { text: 'Discuss a Project', link: pageLink('contact') },
              },
              {
                title: 'Board adviser',
                meta: '£4,500 a month',
                text: 'A partner at your board and on the phone between meetings, for a year at a time.',
                points: [
                  'Every board meeting',
                  'Papers read and challenged',
                  'Two hours a week on call',
                ],
                button: { text: 'Ask About Retainers', link: pageLink('contact') },
              },
            ],
            note: 'We sometimes take part of a fee in shares for a charity or social enterprise. Ask us.',
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Questions',
            heading: 'What clients ask before they sign',
            items: [
              {
                title: 'Do you work with firms smaller than £20m?',
                text: 'Sometimes, usually for a diagnostic or a succession plan. Below about £5m turnover a good non-executive director is often better value than us, and we will say so.',
              },
              {
                title: 'Who will actually do the work?',
                text: 'The partner you meet leads it and is in every board session. They are supported by two or three of our consultants, all named in the proposal.',
              },
              {
                title: 'Do you implement, or just recommend?',
                text: 'Both. Every plan names who on your team owns each step, and we stay for the first ninety days of delivery at no extra charge.',
              },
              {
                title: 'Can we keep the work confidential?',
                text: 'Always. We sign your NDA or ours before the first interview, and we only name clients who have agreed in writing.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Not sure which kind of work you need?',
            body: 'Most clients are not, at first. That is what the first hour is for.',
            buttons: [
              { text: 'Book a First Meeting', link: pageLink('contact') },
              { text: 'Call 01632 960 271', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'approach',
      title: 'Approach',
      route: '/approach',
      description:
        'How Meridian Advisory works: four stages from diagnosis to delivery, partner-led throughout, and the people who will be in the room with your board.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Our approach',
            heading: 'We work with your team, in your building, on your numbers.',
            body: 'No slide factory in another city. We spend most of an engagement at your offices, talking to the people who know where the problems are.',
            buttons: [
              { text: 'Book a First Meeting', link: pageLink('contact') },
              { text: 'Our Services', link: pageLink('services') },
            ],
            image: {
              art: 'grid',
              alt: 'A consultant and a factory manager walking the shop floor',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Four stages',
            heading: 'How an engagement runs',
            body: 'Each stage ends with a board decision, so you can stop at any point and keep what you have paid for.',
            items: [
              {
                icon: 'lightbulb',
                title: 'Diagnose',
                text: 'Interviews, data and a short paper on the question behind the question.',
              },
              {
                icon: 'chart',
                title: 'Test',
                text: 'Options costed and checked with customers, lenders and your own managers.',
              },
              {
                icon: 'check',
                title: 'Decide',
                text: 'A board session that ends with a choice, minuted, and a named owner for it.',
              },
              {
                icon: 'rocket',
                title: 'Deliver',
                text: 'Ninety days alongside your team, then a review six months later.',
              },
            ],
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'What we believe',
            heading: 'A strategy is a list of things you will stop doing.',
            body: 'Most plans we are asked to review add work and take nothing away. Ours always end with the projects, products or markets you should let go, because that is where the money and the time for the new plan come from.',
            buttons: [],
            image: { art: 'stripes', alt: 'A marked-up plan with lines struck through' },
          },
        },
        {
          variant: 'team.feature',
          content: {
            eyebrow: 'The partners',
            heading: 'Four partners, each leading one engagement at a time',
            body: 'Between us, sixty years in boardrooms, family firms and the occasional crisis.',
            items: [
              {
                title: 'Eleanor Marsh',
                meta: 'Managing partner',
                text: 'Twelve years advising family businesses after running her own family’s textile firm in Macclesfield. Chairs our succession work.',
                image: { art: 'portrait', alt: 'Eleanor Marsh, managing partner' },
              },
              {
                title: 'Rajiv Sethi',
                meta: 'Partner, growth and acquisitions',
                text: 'Former corporate development director at a FTSE 250 manufacturer.',
                image: { art: 'portrait', alt: 'Rajiv Sethi' },
              },
              {
                title: 'Ffion Pritchard',
                meta: 'Partner, operating model',
                text: 'Ran operations for two scale-ups before joining us in 2020.',
                image: { art: 'portrait', alt: 'Ffion Pritchard' },
              },
              {
                title: 'Tom Achterberg',
                meta: 'Partner, turnaround',
                text: 'Fellow of the Institute of Chartered Accountants, fifteen years in restructuring.',
                image: { art: 'portrait', alt: 'Tom Achterberg' },
              },
            ],
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'Since 2019',
            heading: 'Small on purpose',
            body: 'We would rather do six engagements well than twenty quickly.',
            items: [
              { title: '74', text: 'Engagements completed' },
              { title: '6', text: 'Running at any one time' },
              { title: '81%', text: 'Of clients who hire us again' },
              { title: '0', text: 'Junior-only teams' },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'See whether we are the right fit, in an hour.',
            body: 'No charge, no pitch deck, just a partner and your question.',
            buttons: [{ text: 'Book a First Meeting', link: pageLink('contact') }],
          },
        },
      ],
    },
    {
      key: 'insights',
      title: 'Insights',
      route: '/insights',
      description:
        'Essays from the Meridian Advisory partners on growth, succession, boards and turnaround, and The Quarterly Note for directors of mid-sized firms.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Insights',
            heading: 'Notes for directors, written by people who sit on boards.',
            body: 'Short essays on the decisions mid-sized and family firms find hardest. No gated downloads; read what you like.',
            buttons: [
              { text: 'Get The Quarterly Note', link: email },
              { text: 'Talk to the Author', link: pageLink('contact') },
            ],
            image: { art: 'stack', alt: 'A stack of printed board papers and a fountain pen' },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Latest',
            heading: 'Recent essays',
            body: 'One a month, usually from whichever partner has just had the hardest week.',
            items: [
              {
                title: 'The founder’s last job',
                meta: 'November 2026 · Succession',
                text: 'Why the most useful thing a founder can do is choose their own exit date, and say it out loud.',
                image: { art: 'portrait', alt: 'A founder at the head of a boardroom table' },
              },
              {
                title: 'Your biggest customer is a risk, not an asset',
                meta: 'October 2026 · Growth',
                text: 'What a 40% customer does to your valuation, and five ways firms have reduced it.',
                image: {
                  art: 'rings',
                  alt: 'A sales chart with one customer far larger than the rest',
                },
              },
              {
                title: 'Thirteen weeks of cash',
                meta: 'September 2026 · Turnaround',
                text: 'The one spreadsheet every board should see monthly, and how to build it in an afternoon.',
                image: { art: 'grid', alt: 'A cash forecast printed on a single sheet' },
              },
              {
                title: 'Independent directors for family firms',
                meta: 'July 2026 · Governance',
                text: 'Where to find them, what to pay them and how to stop them becoming another family member.',
                image: { art: 'arches', alt: 'An empty boardroom with chairs around a table' },
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'From the essays',
            heading: 'Eleanor Marsh, managing partner',
            body: 'The hardest board meeting is the one where you agree what you will no longer do. Every good plan we have seen started there.',
            buttons: [],
            image: { art: 'portrait', alt: 'Eleanor Marsh speaking at a directors’ breakfast' },
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'The Quarterly Note',
            body: 'Four emails a year for chairs and directors: one essay, one case study and one question to take to your next board. Unsubscribe in one click.',
            buttons: [
              { text: 'Ask to Subscribe', link: email },
              { text: 'Our Services', link: pageLink('services') },
            ],
          },
        },
      ],
    },
    {
      key: 'contact',
      title: 'Contact',
      route: '/contact',
      description:
        'Book a free first meeting with a Meridian Advisory partner at our Clerkenwell office or yours. Tell us the question, and we reply within two working days.',
      sections: [
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Contact',
            heading: 'Start with an hour and a question',
            body: 'Tell us a little about your firm and what is on the board’s mind. A partner replies within two working days to arrange a time, here or at your offices.',
            items: [
              { icon: 'map', title: 'Office', text: '41 St John Street, London EC1M 4AN' },
              { icon: 'mail', title: 'Email', text: 'partners@meridianadvisory.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 271' },
              { icon: 'clock', title: 'Hours', text: 'Monday to Friday, 8:30am to 6pm' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Jo Bannerman' },
              { title: 'Work email', meta: 'email', text: 'you@yourfirm.co.uk' },
              { title: 'Firm and role', meta: 'text', text: 'Bannerman Group, finance director' },
              { title: 'Turnover', meta: 'select', text: 'Under £20m, £20m–£100m, over £100m' },
              {
                title: 'The question',
                meta: 'textarea',
                text: 'What the board is weighing up, and by when',
              },
            ],
            buttons: [{ text: 'Request a Meeting' }],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'What happens next',
            heading: 'From your message to a proposal',
            body: 'Nothing is charged until you have a written proposal and have said yes to it.',
            items: [
              {
                icon: 'mail',
                title: 'A partner replies',
                text: 'Within two working days, never an automated sequence or a sales team.',
              },
              {
                icon: 'calendar',
                title: 'An hour together',
                text: 'At our office, yours or on a call. We listen more than we talk.',
              },
              {
                icon: 'pen',
                title: 'A short proposal',
                text: 'Two pages within a week: the question, the work, the people and a fixed fee.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Before you get in touch',
            heading: 'Practical questions',
            items: [
              {
                title: 'Do you travel outside London?',
                text: 'Most of our clients are outside it. We work anywhere in the UK and Ireland, and travel is charged at cost.',
              },
              {
                title: 'Can we meet without our chair?',
                text: 'Yes. A first meeting is often with a chief executive or finance director thinking aloud.',
              },
              {
                title: 'Do you work for private equity?',
                text: 'Only on the company’s side, after an investment, never on due diligence for a buyer.',
              },
              {
                title: 'Is the first meeting really free?',
                text: 'Yes, and so is the proposal that follows it.',
              },
            ],
          },
        },
      ],
    },
  ],
};
