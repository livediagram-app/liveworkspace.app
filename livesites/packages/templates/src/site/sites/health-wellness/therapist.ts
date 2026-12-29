// A counselling psychologist in private practice (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@drmayaokafor.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960274' };

export const THERAPIST_SITE: SiteTemplate = {
  id: 'therapist',
  name: 'Dr Maya Okafor',
  label: 'Therapist or counsellor',
  blurb:
    'A therapist’s or counsellor’s practice: how sessions work, who it helps, fees, an about page and a gentle first enquiry.',
  category: 'Health & Wellness',
  keywords: [
    'therapist',
    'counsellor',
    'psychologist',
    'counselling',
    'therapy',
    'mental health',
    'private practice',
  ],
  theme: templateTheme({
    type: themeType('cormorant-garamond', 'work-sans', 600, 1.36, {
      headingTracking: -0.01,
      baseSize: 18,
    }),
    palette: {
      background: '#f5ede6',
      surface: '#fbf6f1',
      text: '#2e2420',
      muted: '#5f4f47',
      accent: '#9a5a43',
      'accent-ink': '#fffaf5',
    },
    // An evening room: warm umber, the clay lifted to a soft terracotta.
    dark: {
      background: '#1e1815',
      surface: '#2a221e',
      text: '#f3e9e1',
      muted: '#c9b8ad',
      accent: '#e0a184',
      'accent-ink': '#1e1815',
    },
    shape: 'round',
    motion: 'calm',
  }),
  look: 'Soft Clay',
  description:
    'Dr Maya Okafor is an HCPC-registered counselling psychologist in York, offering therapy for anxiety, low mood, grief and burnout, in person and online.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Dr Maya Okafor',
      buttons: [{ text: 'Get in Touch', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'Dr Maya Okafor',
      body: 'Counselling psychologist, HCPC registered (PYL04812). Therapy in York and online.',
      note: '© 2026 Dr Maya Okafor · This is not an emergency service. If you are in crisis, call 999 or Samaritans on 116 123.',
      items: [
        { title: 'Practice', text: 'Room 3, 14 Gillygate\nYork YO31 7EQ' },
        { title: 'Sessions', text: 'Monday to Thursday\n9am to 7pm' },
        { title: 'Contact', text: 'hello@drmayaokafor.co.uk\n01632 960 274' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Therapy with Dr Maya Okafor, a counselling psychologist in York. Support for anxiety, low mood, grief, burnout and life changes, in person or online.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Counselling psychologist, York and online',
            heading: 'A steady place to talk, at a pace that suits you.',
            body: 'I work with adults who feel stuck, anxious, worn down or simply not themselves. Therapy with me is unhurried and collaborative, and you are always the one who decides what we talk about.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('contact') },
              { text: 'How I Work', link: pageLink('how') },
            ],
            image: {
              art: 'leaf',
              alt: 'A quiet therapy room with two armchairs, a lamp and a window onto Gillygate',
            },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Who I help',
            heading: 'People come to me with all sorts, often more than one thing at once.',
            body: 'You do not need to know exactly what is wrong before you get in touch. Many people start with “I just do not feel right”, and that is plenty.',
            items: [
              {
                icon: 'heart',
                title: 'Anxiety and worry',
                text: 'Racing thoughts, panic, health worries, or a constant hum of dread that makes ordinary days feel heavy.',
              },
              {
                icon: 'leaf',
                title: 'Low mood and depression',
                text: 'When getting out of bed takes everything, or the things you used to enjoy have gone flat.',
              },
              {
                icon: 'flower',
                title: 'Grief and loss',
                text: 'The death of someone close, a miscarriage, a relationship ending, or a loss nobody else seems to see.',
              },
              {
                icon: 'zap',
                title: 'Burnout and work stress',
                text: 'For teachers, NHS staff, carers and anyone who has given more than they have had to give.',
              },
              {
                icon: 'compass',
                title: 'Life changes',
                text: 'Becoming a parent, coming out, retiring, moving country or turning a corner you did not choose.',
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'A note before you decide',
            heading: 'Reaching out is often the hardest part.',
            body: 'If you are reading this, you may have been thinking about therapy for a while. That is very normal. Most people wait months, sometimes years, before they send the first email.\n\nThere is no pressure in a first call. We talk for fifteen minutes, you ask me anything you like, and then you go away and think about it. If I am not the right person for you, I will help you find someone who is.\n\nWarmly, Maya',
            buttons: [{ text: 'Send a Message', link: pageLink('contact') }],
            image: {
              art: 'portrait',
              alt: 'Dr Maya Okafor smiling, sitting by the window of her practice room',
            },
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Registered and accountable',
            heading: 'Qualifications and memberships',
            items: [
              { title: 'HCPC registered practitioner psychologist' },
              { title: 'Chartered Member, British Psychological Society' },
              { title: 'BACP registered member' },
              { title: 'DPsych Counselling Psychology' },
              { title: 'EMDR Association UK, accredited' },
            ],
          },
        },
        {
          variant: 'testimonials.centred',
          content: {
            eyebrow: 'In clients’ words',
            heading: 'Shared with permission',
            items: [
              {
                text: 'I came in convinced I was broken. Maya never once made me feel that way, and six months later I can honestly say I like my life again.',
                title: 'A client, 34',
                meta: 'Anxiety and burnout, 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Start with a free fifteen-minute call.',
            body: 'No forms to fill in first and nothing to prepare. Just a chance to see whether we would work well together.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('contact') },
              { text: 'See Fees', link: pageLink('fees') },
            ],
          },
        },
      ],
    },
    {
      key: 'how',
      title: 'How I Work',
      route: '/how-i-work',
      description:
        'How therapy with Dr Maya Okafor works: the approaches she uses, what a first session is like, how long therapy lasts and how confidentiality works.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'How I work',
            heading: 'Gentle, practical and led by you.',
            body: 'I draw on a few well-researched approaches and fit them to the person in front of me, rather than the other way round.',
            buttons: [
              { text: 'Ask a Question', link: pageLink('contact') },
              { text: 'About Me', link: pageLink('about') },
            ],
            image: { art: 'blob', alt: 'Soft afternoon light across a cushion and a cup of tea' },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Getting started',
            heading: 'From first email to first session',
            body: 'Usually about a week, sometimes sooner.',
            items: [
              {
                title: 'A free call',
                text: 'Fifteen minutes by phone or video to say a little about what brings you, and to ask me anything.',
              },
              {
                title: 'An assessment session',
                text: 'Fifty minutes to understand your story and what you want from therapy. You decide afterwards whether to carry on.',
              },
              {
                title: 'A plan together',
                text: 'We agree what we will focus on, how often we meet, and when we will look back at how it is going.',
              },
              {
                title: 'Regular sessions',
                text: 'Usually weekly at the same time, which gives the work a rhythm you can rely on.',
              },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Approaches',
            heading: 'What we might use',
            body: 'You do not need to choose. I will explain anything we try, and we drop what does not help.',
            items: [
              {
                icon: 'lightbulb',
                title: 'Cognitive behavioural therapy',
                text: 'Practical, structured work on the thoughts and habits that keep anxiety and low mood going.',
              },
              {
                icon: 'heart',
                title: 'Compassion-focused therapy',
                text: 'For the harsh inner critic, shame, and the feeling that you are never quite enough.',
              },
              {
                icon: 'layers',
                title: 'EMDR',
                text: 'A recognised treatment for trauma and distressing memories, recommended by NICE.',
              },
              {
                icon: 'message',
                title: 'Person-centred talking',
                text: 'Sometimes what helps most is room to think out loud with someone who is fully listening.',
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Your first session',
            heading: 'What the first hour is actually like',
            body: 'You arrive at Gillygate (or log in to a private video link), I make you a tea if you would like one, and we sit down. I will ask about what brings you, your life now and a little about your past, but you choose how much to say.\n\nMany people feel nervous beforehand and relieved afterwards. Some cry, some laugh, most do both. There is a box of tissues on the table and no wrong way to do it.',
            buttons: [{ text: 'Book an Assessment', link: pageLink('contact') }],
            image: {
              art: 'arches',
              alt: 'Two armchairs angled towards each other beside a low table',
            },
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Questions',
            heading: 'Things people often ask',
            items: [
              {
                title: 'How many sessions will I need?',
                text: 'For a single, clear difficulty, often eight to twelve. For longer-standing patterns, six months or more. We review every six sessions so you are never in it without knowing why.',
              },
              {
                title: 'Is what I say confidential?',
                text: 'Yes. The only exceptions are if I believe you or someone else is at serious risk of harm, and I would always try to talk with you first. My notes are stored securely and you can ask to see them.',
              },
              {
                title: 'Do you see couples or children?',
                text: 'I work with adults over eighteen, individually. I am happy to suggest colleagues in York who work with couples and young people.',
              },
              {
                title: 'Can I have sessions online?',
                text: 'Yes, by secure video, anywhere in the UK. Around half of my clients see me online all or some of the time.',
              },
              {
                title: 'What if I need help urgently?',
                text: 'I am not a crisis service. If you are at risk, call 999, go to A&E, or call Samaritans free on 116 123, any time of day or night.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'fees',
      title: 'Fees',
      route: '/fees',
      description:
        'Fees for therapy with Dr Maya Okafor in York: the free first call, assessment, individual sessions, reduced-fee places and insurance.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Fees',
            heading: 'Clear fees, agreed before we start.',
            body: 'Sessions are fifty minutes. You pay after each session by bank transfer, and there are no packages to commit to.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('contact') },
              { text: 'How I Work', link: pageLink('how') },
            ],
            image: { art: 'leaf', alt: 'A potted fern on the windowsill of the practice room' },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Sessions',
            heading: 'What each session costs',
            body: 'The same fee whether we meet in person or online.',
            items: [
              {
                title: 'Introductory call',
                meta: 'Free',
                text: 'Fifteen minutes by phone or video, with no obligation.',
              },
              {
                title: 'Assessment session',
                meta: '£85',
                text: 'Fifty minutes to understand what you need, with a written summary if you would like one.',
              },
              {
                title: 'Individual therapy',
                meta: '£85',
                text: 'Fifty minutes, usually weekly or fortnightly.',
              },
              {
                title: 'EMDR session',
                meta: '£110',
                text: 'Eighty minutes, which gives room to process and settle before you leave.',
              },
              {
                title: 'Reduced-fee place',
                meta: '£50',
                text: 'Four places held for students, carers and people on low incomes. Just ask; no proof needed.',
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'The practical side',
            heading: 'Paying, cancelling and insurance',
            body: 'Nothing hidden, nothing in small print.',
            items: [
              {
                icon: 'calendar',
                title: '48 hours’ notice',
                text: 'Cancel or move a session with two days’ notice at no charge. Later than that, the full fee is due.',
              },
              {
                icon: 'shield',
                title: 'Health insurance',
                text: 'I am registered with AXA Health, Bupa and Vitality. Check your policy for an authorisation code first.',
              },
              {
                icon: 'check',
                title: 'Pay as you go',
                text: 'An invoice by email after each session, paid within seven days by bank transfer.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Not sure you can afford it? Let’s talk anyway.',
            body: 'I would rather find a way than have you go without.',
            buttons: [{ text: 'Email Maya', link: email }],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'About Dr Maya Okafor: her training, registration with the HCPC and BPS, her experience in the NHS and why she became a counselling psychologist.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'About me',
            heading: 'Hello, I’m Maya.',
            body: 'I have worked as a psychologist for fourteen years, first in NHS talking therapy services across Leeds and York, and in private practice since 2019.',
            buttons: [
              { text: 'Get in Touch', link: pageLink('contact') },
              { text: 'See Fees', link: pageLink('fees') },
            ],
            image: {
              art: 'portrait',
              alt: 'Dr Maya Okafor, a woman in her forties in a green cardigan',
            },
          },
        },
        {
          variant: 'text.prose',
          content: {
            eyebrow: 'Why this work',
            heading: 'I became a therapist because someone once listened to me properly.',
            body: 'In my twenties I went through a hard few years after my father died, and a counsellor at university helped me find my feet again. I have never forgotten how much it mattered to be taken seriously.\n\nI trained in counselling psychology at the University of Manchester, then spent ten years in the NHS working with people from every walk of life. I still bring that grounded, practical outlook into my room on Gillygate.\n\nOutside work I sing (badly) in a community choir, walk the city walls with my dog, Juniper, and read far too many crime novels.',
            buttons: [],
            image: { art: 'portrait', alt: 'Maya walking her dog along York’s city walls' },
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'Experience',
            heading: 'Training and practice',
            items: [
              { title: '14 years', text: 'As a qualified psychologist' },
              { title: '10 years', text: 'In NHS talking therapy services' },
              { title: 'DPsych', text: 'Counselling Psychology, University of Manchester' },
              { title: 'Monthly', text: 'Clinical supervision, as my registration requires' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Wondering if we would get on?',
            body: 'The only way to know is to talk. The first call is free and there is no obligation at all.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('contact') },
              { text: 'How I Work', link: pageLink('how') },
            ],
          },
        },
      ],
    },
    {
      key: 'contact',
      title: 'Get in Touch',
      route: '/contact',
      description:
        'Get in touch with Dr Maya Okafor to book a free introductory call. Therapy at 14 Gillygate, York, or online anywhere in the UK.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Get in touch',
            heading: 'A few lines is enough.',
            body: 'Tell me as much or as little as you like. I reply to every message personally within two working days.',
            buttons: [
              { text: 'Email Maya', link: email },
              { text: 'Call 01632 960 274', link: phone },
            ],
            image: { art: 'sun', alt: 'Morning light through the practice room window' },
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Enquiry',
            heading: 'Ask for a free call',
            body: 'Your message comes only to me and is never shared. Please do not include anything you would not want in an email.',
            items: [
              { icon: 'map', title: 'Practice', text: 'Room 3, 14 Gillygate, York YO31 7EQ' },
              { icon: 'clock', title: 'Sessions', text: 'Monday to Thursday, 9am to 7pm' },
              { icon: 'mail', title: 'Email', text: 'hello@drmayaokafor.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 274 (voicemail is checked daily)' },
            ],
            fields: [
              { title: 'Your first name', meta: 'text', text: 'Just your first name is fine' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              {
                title: 'In person or online?',
                meta: 'select',
                text: 'In person, online, or either',
              },
              { title: 'Best times for a call', meta: 'text', text: 'Weekday evenings, say' },
              {
                title: 'Anything you would like me to know',
                meta: 'textarea',
                text: 'Optional. A sentence or two about what brings you is plenty.',
              },
            ],
            buttons: [{ text: 'Send Message' }],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Finding the room',
            heading: 'Getting to Gillygate',
            body: 'The practice is on the first floor of a quiet building just outside Bootham Bar.',
            items: [
              {
                icon: 'compass',
                title: 'On foot',
                text: 'Five minutes from York Minster and fifteen from the station.',
              },
              {
                icon: 'car',
                title: 'Parking',
                text: 'Pay and display on Union Terrace, two minutes’ walk away.',
              },
              {
                icon: 'home',
                title: 'A private waiting room',
                text: 'Shared only with one other therapist, with no reception desk to pass.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Need help right now?',
            body: 'Call Samaritans free on 116 123, any time, or NHS 111 and choose the mental health option.',
            buttons: [
              {
                text: 'Visit Samaritans',
                link: { kind: 'url', url: 'https://www.samaritans.org' },
              },
            ],
          },
        },
      ],
    },
  ],
};
