// A career and leadership coach in Brighton: coaching for people, programmes for teams, an about page and a free
// chemistry call (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@hanabrooks.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960615' };

export const COACH_SITE: SiteTemplate = {
  id: 'coach',
  name: 'Hana Brooks Coaching',
  label: 'Coach or mentor',
  blurb:
    'A career and leadership coach with packages and prices, coaching for teams, credentials, and a free chemistry call to book.',
  category: 'Business',
  keywords: [
    'coach',
    'life coach',
    'career coach',
    'executive coach',
    'leadership coaching',
    'mentor',
    'icf',
  ],
  theme: templateTheme({
    type: themeType('instrument-serif', 'dm-sans', 400, 1.36, {
      headingTracking: -0.01,
      baseSize: 18,
    }),
    // Warm sand paper and a blue-black ink.
    palette: {
      background: '#f2e9dc',
      surface: '#faf5ee',
      text: '#1a1c24',
      muted: '#57545e',
      accent: '#27346b',
      'accent-ink': '#faf5ee',
    },
    // Ink by night: the page goes inkwell dark and the sand becomes the accent.
    dark: {
      background: '#15171e',
      surface: '#1f222b',
      text: '#f2eadf',
      muted: '#beb6a9',
      accent: '#e0bf8f',
      'accent-ink': '#15171e',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Sand & Ink',
  description:
    'Hana Brooks is an ICF-accredited career and leadership coach in Brighton, working with people at a crossroads, new managers and leadership teams, online or in person.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Hana Brooks',
      buttons: [{ text: 'Book a Call', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Hana Brooks Coaching',
      body: 'Better decisions about the work you do next.',
      note: '© 2026 Hana Brooks Coaching Ltd · ICF Professional Certified Coach · Registered in England no. 12874531',
      items: [
        { title: 'Studio', text: 'Studio 4, 21 St George’s Road\nKemptown, Brighton BN2 1ED' },
        { title: 'Sessions', text: 'Monday to Thursday, 8am to 6pm\nOnline or in person' },
        { title: 'Contact', text: 'hello@hanabrooks.co.uk\n01632 960 615' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Hana Brooks, career and leadership coach in Brighton and online. Coaching for career change, new managers and senior leaders, with clear prices and a free chemistry call.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Career and leadership coach, Brighton',
            heading: 'Clearer thinking about the work you do next.',
            body: 'I help people who are good at their jobs work out what they want from them: a change of direction, a first team to lead, or a senior role that has started to feel too heavy.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('book') },
              { text: 'See Coaching', link: pageLink('coaching') },
            ],
            image: {
              art: 'portrait',
              alt: 'Hana Brooks, a coach in her forties, sitting by a window in her Kemptown studio',
            },
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Clients',
            heading: 'Coaching paid for by people and by their employers',
            items: [
              { title: 'Seafield Press', image: { mark: 'bloom' } },
              { title: 'Kestrel Software', image: { mark: 'orbit' } },
              { title: 'Palmeira Health', image: { mark: 'tide' } },
              { title: 'Downland Housing', image: { mark: 'summit' } },
              { title: 'Westgate Bank', image: { mark: 'strata' } },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Who I work with',
            heading: 'Most people arrive at a turning point',
            body: 'You do not need a clear goal to start. Working one out is often the first few sessions.',
            items: [
              {
                icon: 'compass',
                title: 'At a crossroads',
                text: 'Ten years in, wondering whether to stay, retrain, go freelance or go part-time.',
              },
              {
                icon: 'users',
                title: 'Leading a team for the first time',
                text: 'Promoted for being good at the work, now asked to do a different job altogether.',
              },
              {
                icon: 'briefcase',
                title: 'Senior and stretched',
                text: 'Heads of and directors carrying a lot, who want a place to think out loud.',
              },
              {
                icon: 'heart',
                title: 'Coming back',
                text: 'Returning after parental leave, illness or a career break, on your own terms.',
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Coaching',
            heading: 'Three ways to work together',
            body: 'Sessions are online or at my studio in Kemptown. Prices include VAT for individuals.',
            items: [
              {
                title: 'Clarity session',
                meta: '£180',
                text: 'One 90-minute session for a single decision.',
                points: ['A written summary after', 'A follow-up email two weeks on'],
                button: { text: 'Book a Call', link: pageLink('book') },
              },
              {
                title: 'Career change',
                meta: '£1,050',
                text: 'Six sessions over three months.',
                points: [
                  'Values and strengths work',
                  'CV and LinkedIn review',
                  'Email support between',
                ],
                button: { text: 'Book a Call', link: pageLink('book') },
              },
              {
                title: 'New leader',
                meta: '£1,800',
                text: 'Eight sessions over four months.',
                points: [
                  'A 360 feedback review',
                  'A first 90 days plan',
                  'Often paid by employers',
                ],
                button: { text: 'Book a Call', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How it works',
            heading: 'From first call to last session',
            body: 'You can stop at any point, with no fee for sessions not used.',
            items: [
              {
                title: 'A chemistry call',
                text: 'Thirty minutes, free, to see if we would work well together.',
              },
              {
                title: 'A first session',
                text: 'Where you are, what you want, and what would count as progress.',
              },
              {
                title: 'Sessions and practice',
                text: 'Every two or three weeks, with things to try in between.',
              },
              {
                title: 'A review',
                text: 'Looking back at what changed, and what you will keep doing.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Clients',
            heading: 'What people say afterwards',
            items: [
              {
                text: 'Three sessions in, I stopped asking whether to leave and started planning how.',
                title: 'Rachel Moore',
                meta: 'Now a garden designer, formerly in finance',
                image: { art: 'portrait' },
              },
              {
                text: 'Hana helped me stop being the best engineer on my team and start being its manager.',
                title: 'Dev Raman',
                meta: 'Engineering manager, Kestrel Software',
                image: { art: 'portrait' },
              },
              {
                text: 'Calm, direct and never once told me what to do. I left every session lighter.',
                title: 'Claire Okonjo',
                meta: 'Director of Nursing',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Start with a free chemistry call.',
            body: 'Thirty minutes by video or phone. No pitch, no forms first, and a straight answer if I am not the right coach for you.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('book') },
              { text: 'Email Hana', link: email },
            ],
            image: {
              art: 'waves',
              alt: 'The sea at Brighton on a calm grey morning, from the beach below Kemptown',
            },
          },
        },
      ],
    },
    {
      key: 'coaching',
      title: 'Coaching',
      route: '/coaching',
      description:
        'Coaching with Hana Brooks: career change, stepping up to lead and senior leadership, with every price, how sessions run and what coaching is not.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Coaching for individuals',
            heading: 'Room to think about the questions you keep putting off.',
            body: 'Coaching is a series of focused conversations about where you are and where you want to be, with practical steps between them. I listen, ask the awkward questions, and hold you to what you said you would do.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('book') },
              { text: 'Coaching for Teams', link: pageLink('teams') },
            ],
            image: {
              art: 'peaks',
              alt: 'The South Downs above Brighton, where some sessions happen on foot',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'What we work on',
            heading: 'Three kinds of coaching',
            body: 'Most clients start in one and drift into another, which is fine.',
            items: [
              {
                icon: 'compass',
                title: 'Career change',
                text: 'Working out what you are good at, what you care about and what pays, then testing the options with real conversations before you leap.',
                image: { art: 'arches', alt: 'An open doorway onto a sunlit corridor' },
              },
              {
                icon: 'users',
                title: 'Stepping up',
                text: 'Your first team, or a much bigger one: delegating, hard conversations, giving feedback, and letting go of the work you used to do.',
                image: { art: 'stack', alt: 'Notebooks and a coffee on the studio table' },
              },
              {
                icon: 'lightbulb',
                title: 'Leading well',
                text: 'For senior leaders: decisions, boards, influence and stamina, and somewhere private to think with someone on your side.',
                image: { art: 'sun', alt: 'Morning light over the rooftops of Kemptown' },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Prices',
            heading: 'Every fee, in one place',
            body: 'Pay in full or in monthly instalments, at no extra cost.',
            note: 'Employer-funded programmes are invoiced to the company at the same price plus VAT.',
            items: [
              {
                title: 'Chemistry call',
                meta: 'Free',
                text: 'Thirty minutes by video or phone.',
                points: [],
              },
              {
                title: 'Clarity session',
                meta: '£180',
                text: 'Ninety minutes, with a written summary.',
                points: [],
              },
              {
                title: 'Career change',
                meta: '£1,050',
                text: 'Six sessions over three months.',
                points: ['Values and strengths work', 'CV review'],
              },
              {
                title: 'New leader',
                meta: '£1,800',
                text: 'Eight sessions over four months.',
                points: ['360 feedback', 'First 90 days plan'],
              },
              {
                title: 'Ongoing session',
                meta: '£160',
                text: 'For past clients, booked as you need them.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'Before you decide',
            items: [
              {
                title: 'Is coaching the same as therapy?',
                text: 'No. Coaching looks forward, at work and choices. If something deeper comes up, I will say so and help you find a therapist.',
              },
              {
                title: 'Online or in person?',
                text: 'Either. About two-thirds of my clients meet on video; others come to the studio or walk on the seafront.',
              },
              {
                title: 'Will my employer pay?',
                text: 'Often, from a training or development budget. I can send a short proposal you can forward to your manager.',
              },
              {
                title: 'Is it confidential?',
                text: 'Completely, even when your employer pays. They hear only that sessions happened, unless you choose to share more.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Not sure which kind fits?',
            body: 'That is exactly what the free chemistry call is for.',
            buttons: [{ text: 'Book a Free Call', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'teams',
      title: 'For Teams',
      route: '/for-teams',
      description:
        'Leadership coaching for organisations: one-to-one coaching for managers, a new manager programme and team days, with prices and results from Hana Brooks Coaching.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'For organisations',
            heading: 'Coaching that helps your managers manage.',
            body: 'Most new managers get a promotion and no training. I work with them one-to-one and as a group, so they lead with confidence sooner and you keep them longer.',
            buttons: [
              { text: 'Talk About Your Team', link: pageLink('book') },
              { text: 'Email Hana', link: email },
            ],
            image: {
              art: 'grid',
              alt: 'A team workshop with sticky notes on a long wall',
            },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'What I offer',
            heading: 'Three ways to bring coaching in',
            body: 'Each one starts with a call with whoever owns learning and development.',
            items: [
              {
                icon: 'message',
                title: 'One-to-one leadership coaching',
                text: 'For heads of and directors: eight to twelve sessions with a three-way goals meeting at the start.',
              },
              {
                icon: 'graduation',
                title: 'New manager programme',
                text: 'Six to ten managers, four half-day workshops and three coaching sessions each, over four months.',
              },
              {
                icon: 'users',
                title: 'Team days',
                text: 'A facilitated day for a leadership team: how you decide, disagree and look after each other.',
              },
            ],
          },
        },
        {
          variant: 'stats.cards',
          content: {
            eyebrow: 'Since 2019',
            heading: 'Results clients have measured',
            items: [
              { title: '140', text: 'Managers and leaders coached' },
              { title: '94%', text: 'Would recommend me to a colleague' },
              { title: '18', text: 'Organisations, from charities to banks' },
              { title: '8 in 10', text: 'Still in post two years later' },
            ],
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Prices for organisations',
            heading: 'Plain fees, plus VAT',
            body: 'Travel within Sussex and London is included.',
            items: [
              {
                title: 'Leadership coaching',
                meta: '£2,400',
                text: 'Per person, eight sessions over six months.',
                points: ['Three-way goals meeting', '360 feedback', 'A closing review'],
                button: { text: 'Ask About It', link: pageLink('book') },
              },
              {
                title: 'New manager programme',
                meta: '£9,500',
                text: 'For up to ten managers.',
                points: [
                  'Four half-day workshops',
                  'Three sessions each',
                  'Workbook and resources',
                ],
                button: { text: 'Ask About It', link: pageLink('book') },
              },
              {
                title: 'Team day',
                meta: '£1,650',
                text: 'A full day for up to twelve people.',
                points: ['Interviews beforehand', 'A written follow-up'],
                button: { text: 'Ask About It', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'From HR leaders',
            heading: 'Why they bring me back',
            items: [
              {
                text: 'Our first-time managers stopped firefighting within a term. Two have since been promoted again.',
                title: 'Priya Natarajan',
                meta: 'Head of People, Kestrel Software',
                image: { art: 'portrait' },
              },
              {
                text: 'The team day was the first honest conversation our directors had had in a year.',
                title: 'Mark Ellison',
                meta: 'Chief Executive, Downland Housing',
                image: { art: 'portrait' },
              },
              {
                text: 'Clear proposals, no jargon, and she reports back without breaking anyone’s confidence.',
                title: 'Joanna Price',
                meta: 'L&D Lead, Palmeira Health',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Tell me about your managers.',
            body: 'A thirty-minute call, then a short written proposal within a week.',
            buttons: [
              { text: 'Book a Call', link: pageLink('book') },
              { text: 'Call 01632 960 615', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'About Hana Brooks: fourteen years in publishing and tech, a Director of People turned coach, ICF Professional Certified Coach, based in Kemptown, Brighton.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'About',
            heading: 'Hello, I’m Hana.',
            body: 'Before coaching I spent fourteen years in publishing and software, the last five as Director of People at a 400-person tech company. I trained as a coach in 2018 and have done nothing else since.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('book') },
              { text: 'See Coaching', link: pageLink('coaching') },
            ],
            image: {
              art: 'waves',
              alt: 'Hana walking with a client along Brighton seafront by the old pier',
            },
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'Why coaching',
            heading: 'I watched good people leave jobs they could have loved.',
            body: 'In HR I saw the same thing again and again: talented people promoted, left to sink or swim, and then gone within two years. The ones who stayed had usually had someone to think things through with.\n\nI coach the way I would have wanted to be coached: warm, plain-spoken and practical. I will ask hard questions, and I will also tell you when you are being too hard on yourself.',
            buttons: [{ text: 'How Coaching Works', link: pageLink('coaching') }],
            image: { art: 'portrait', alt: 'Hana Brooks at her desk in the studio' },
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Credentials',
            heading: 'Trained, accredited and supervised',
            items: [
              { title: 'ICF Professional Certified Coach (PCC)' },
              { title: 'Postgraduate Certificate in Coaching and Mentoring' },
              { title: 'CIPD Chartered Member' },
              { title: 'Mental Health First Aider' },
              { title: 'Monthly supervision with an accredited supervisor' },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'In numbers',
            heading: 'Experience behind the sessions',
            items: [
              { title: '1,600', text: 'Hours of coaching since 2018' },
              { title: '14 years', text: 'In publishing and software before that' },
              { title: '5 years', text: 'As a Director of People' },
              { title: '2', text: 'Career changes of my own' },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'What I believe',
            heading: 'A note from Hana',
            body: 'You already know more about what you want than you think. My job is to help you hear it, and then do something about it.',
            buttons: [],
            image: { art: 'portrait', alt: 'Hana Brooks' },
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Let’s see if we would work well together.',
            body: 'The chemistry call is free, takes thirty minutes and commits you to nothing.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('book') },
              { text: 'Email Hana', link: email },
            ],
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book a Call',
      route: '/book-a-call',
      description:
        'Book a free thirty-minute chemistry call with career and leadership coach Hana Brooks, by video or phone, or visit the studio in Kemptown, Brighton.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Book a call',
            heading: 'Thirty minutes, free, and no pitch.',
            body: 'Tell me a little about what is going on, pick a time, and I will send a video link. If coaching is not right for you, I will say so and point you somewhere better.',
            buttons: [
              { text: 'Email Hana', link: email },
              { text: 'Call 01632 960 615', link: phone },
            ],
            image: { art: 'blob', alt: 'Two cups of coffee on a table in the studio' },
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Request a call',
            heading: 'Ask for a chemistry call',
            body: 'I reply within one working day with three times to choose from.',
            items: [
              {
                icon: 'map',
                title: 'Studio',
                text: 'Studio 4, 21 St George’s Road, Brighton BN2 1ED',
              },
              { icon: 'clock', title: 'Sessions', text: 'Monday to Thursday, 8am to 6pm' },
              { icon: 'mail', title: 'Email', text: 'hello@hanabrooks.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 615' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Sam Patel' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              {
                title: 'For you or your team?',
                meta: 'select',
                text: 'For me, or for my organisation',
              },
              {
                title: 'What is on your mind?',
                meta: 'textarea',
                text: 'A sentence or two is plenty',
              },
            ],
            buttons: [{ text: 'Request a Call' }],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'The call',
            heading: 'What to expect',
            items: [
              {
                title: 'Do I need to prepare?',
                text: 'No. Come as you are; a rough sense of what is bothering you is plenty.',
              },
              {
                title: 'Will you try to sell to me?',
                text: 'No. I explain how I work and the fees, then you take as long as you like to decide.',
              },
              {
                title: 'Can I come to the studio?',
                text: 'Yes, ten minutes’ walk from the Palace Pier, with a bus stop outside.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Booking for your organisation?',
            body: 'See programmes and prices for teams first.',
            buttons: [{ text: 'For Teams', link: pageLink('teams') }],
          },
        },
      ],
    },
  ],
};
