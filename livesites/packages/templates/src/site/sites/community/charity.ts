// A homelessness charity in Bristol: its services, help, giving and volunteering (docs/specs/030-site/site-templates.md).
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const hello = { kind: 'email' as const, email: 'hello@opendoortrust.org.uk' };
const give = { kind: 'email' as const, email: 'giving@opendoortrust.org.uk' };
const volunteer = { kind: 'email' as const, email: 'volunteer@opendoortrust.org.uk' };
const outreach = { kind: 'url' as const, url: 'tel:01632960300' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Old%20Market%20Street%20Bristol',
};

export const CHARITY_SITE: SiteTemplate = {
  id: 'charity',
  name: 'Open Door Trust',
  label: 'Charity',
  blurb:
    'A local charity’s site with its services, help for people who need it now, honest impact figures, donations and volunteering.',
  category: 'Community',
  keywords: [
    'charity',
    'nonprofit',
    'donate',
    'volunteer',
    'homelessness',
    'fundraising',
    'trust',
    'appeal',
  ],
  theme: templateTheme({
    type: themeType('archivo', 'work-sans', 800, 1.33, {
      headingTracking: -0.025,
      baseSize: 18,
    }),
    palette: {
      background: '#fbf6f0',
      surface: '#ffffff',
      text: '#231a14',
      muted: '#5b4b40',
      accent: '#c2410c',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#1c1510',
      surface: '#271e17',
      text: '#fbf1e6',
      muted: '#d2bfae',
      accent: '#fb923c',
      'accent-ink': '#1c1510',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Open Hearth',
  description:
    'Open Door Trust helps people sleeping rough in Bristol into a home of their own and keeps them there: a day centre, street outreach and housing support since 2009.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Open Door Trust',
      buttons: [
        { text: 'Get Help', link: pageLink('help') },
        { text: 'Donate', link: pageLink('donate') },
      ],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Open Door Trust',
      body: 'Helping people out of homelessness in Bristol, and staying with them until home feels like home.',
      note: '© 2027 Open Door Trust · Registered charity in England and Wales no. 1187342 · Company no. 06993120',
      items: [
        { title: 'Day centre', text: '14 Old Market Street\nBristol BS2 0EZ' },
        {
          title: 'Need help tonight?',
          text: 'Outreach line 01632 960 300\n7am to 11pm, every day',
        },
        { title: 'Contact', text: 'hello@opendoortrust.org.uk\n01632 960 301' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Open Door Trust is a Bristol charity helping people sleeping rough into a home of their own: a day centre in Old Market, street outreach and housing support.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Homelessness charity, Bristol, since 2009',
            heading: 'A door that opens, and people who stay.',
            body: 'We find people sleeping rough in Bristol, help them into a home of their own, and keep turning up for as long as it takes for it to stick.',
            buttons: [
              { text: 'Donate', link: pageLink('donate') },
              { text: 'I Need Help', link: pageLink('help') },
            ],
            image: {
              art: 'rings',
              alt: 'The open front door of the day centre on Old Market Street, morning light inside',
            },
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'April 2025 to March 2026',
            heading: 'Last year, honestly counted',
            items: [
              {
                title: '1,140',
                text: 'People we worked with, 412 of them sleeping rough when we met',
              },
              { title: '286', text: 'Moved into a home of their own' },
              {
                title: '81%',
                text: 'Of those still in their home a year later (our target is 85%)',
              },
              { title: '31,900', text: 'Hot meals served at the day centre' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'What we do',
            heading: 'Four things, done properly',
            body: 'Everything is free, confidential and open to anyone over 18 with nowhere safe to sleep.',
            items: [
              {
                icon: 'compass',
                title: 'Street outreach',
                text: 'Two teams out every morning and evening, finding people before a first night becomes a fifth.',
              },
              {
                icon: 'coffee',
                title: 'The day centre',
                text: 'Breakfast, showers, laundry, a GP on Tuesdays and a warm room to sit in.',
              },
              {
                icon: 'home',
                title: 'Finding a home',
                text: 'Caseworkers who chase the council, the landlord and the deposit until there are keys.',
              },
              {
                icon: 'heart',
                title: 'Staying home',
                text: 'Weekly visits for a year: bills, benefits, loneliness, the things that cause a second time.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'In his words',
            heading: 'Darren, housed in 2025',
            items: [
              {
                text: 'Kemi from outreach found me under the M32 three mornings running and never once told me what to do. Eight months later I had a key. I still see her for a brew every other Thursday.',
                title: 'Darren',
                meta: 'Now volunteers at the day centre breakfast',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Funded and supported by',
            heading: 'With thanks to',
            items: [
              { title: 'Avonside Community Fund' },
              { title: 'The Harbourside Foundation' },
              { title: 'Redcliffe Building Society' },
              { title: 'St Werburgh’s Parish' },
              { title: '2,300 monthly donors' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: '£25 a month keeps someone’s caseworker on their side for a week.',
            body: 'Most of our money comes from people in Bristol giving a little every month. It is what lets us promise to stay.',
            buttons: [
              { text: 'Give Monthly', link: pageLink('donate') },
              { text: 'Volunteer', link: pageLink('volunteer') },
            ],
            image: {
              art: 'sun',
              alt: 'A caseworker and a client laughing over tea at the day centre',
            },
          },
        },
      ],
    },
    {
      key: 'what',
      title: 'What We Do',
      route: '/what-we-do',
      description:
        'How Open Door Trust works: street outreach, the Old Market day centre, finding a home and a year of support after, plus where every pound goes.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'What we do',
            heading: 'From the first conversation to the first year in a home.',
            body: 'Most people we meet have been let down by services before. So we keep it simple: the same person, for as long as it takes, and no one is ever turned away for missing an appointment.',
            buttons: [
              { text: 'Support Our Work', link: pageLink('donate') },
              { text: 'Get Help', link: pageLink('help') },
            ],
            image: { art: 'stack', alt: 'Folded towels and wash kits on the day centre shelves' },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'How it works',
            heading: 'Three teams, one plan for each person',
            body: 'Every person we work with has one named caseworker who stays with them throughout.',
            items: [
              {
                icon: 'compass',
                title: 'Outreach finds people',
                text: 'Six workers walk the city centre at 6am and 8pm every day, following up every StreetAlert we receive within 24 hours.',
                image: {
                  art: 'grid',
                  alt: 'Two outreach workers in orange jackets on Broadmead at dawn',
                },
              },
              {
                icon: 'home',
                title: 'Casework finds a home',
                text: 'We help with ID, benefits, the council’s housing register and private landlords, and we pay the first deposit from our own fund.',
                image: { art: 'arches', alt: 'A set of keys handed over in a flat doorway' },
              },
              {
                icon: 'heart',
                title: 'Tenancy support keeps it',
                text: 'A year of weekly visits, a furniture starter pack and a phone number that someone always answers.',
                image: { art: 'leaf', alt: 'A houseplant on a new tenant’s windowsill' },
              },
            ],
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'Where the money goes',
            heading: 'Of every £1 we spent in 2025–26',
            body: 'Our full accounts are filed with the Charity Commission every year, and we are happy to send them to anyone who asks.',
            buttons: [{ text: 'Ask for Our Accounts', link: hello }],
            items: [
              { title: '84p', text: 'On outreach, the day centre and casework' },
              { title: '11p', text: 'On raising the next pound' },
              { title: '5p', text: 'On running the charity well' },
            ],
          },
        },
        {
          variant: 'team.split',
          content: {
            eyebrow: 'The people',
            heading: 'Twenty-six staff, 140 volunteers',
            body: 'A third of our team have been homeless themselves. It is the best training there is.',
            items: [
              { title: 'Sarah Okonjo', meta: 'Chief executive', image: { art: 'portrait' } },
              { title: 'Kemi Adeyemi', meta: 'Outreach lead', image: { art: 'portrait' } },
              { title: 'Phil Hartnell', meta: 'Day centre manager', image: { art: 'portrait' } },
              { title: 'Jo Whitcombe', meta: 'Housing caseworker', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'What people ask us',
            items: [
              {
                title: 'Should I give money to someone begging?',
                text: 'That is your call, and we will never judge it. If you want to help more, tell our outreach line where they are, and we will go and say hello.',
              },
              {
                title: 'Do you take donations of clothes?',
                text: 'Yes: warm coats, men’s jeans (32 to 36 waist), new socks and underwear. Bring them to the day centre between 9am and 3pm.',
              },
              {
                title: 'Are you part of the council?',
                text: 'No. We are an independent charity. The council funds about a fifth of our work through a contract, and the rest comes from donations and grants.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Seen someone sleeping rough? Tell us where.',
            body: 'Our outreach line is open 7am to 11pm, every day of the year.',
            buttons: [{ text: 'Call 01632 960 300', link: outreach }],
          },
        },
      ],
    },
    {
      key: 'help',
      title: 'Get Help',
      route: '/get-help',
      description:
        'If you are homeless or about to be in Bristol, Open Door Trust can help today. Call the outreach line or come to the day centre in Old Market. Free and confidential.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Get help',
            heading: 'Nowhere to sleep tonight? Ring us now.',
            body: 'Call 01632 960 300 between 7am and 11pm and we will come to you. Or walk in to the day centre: no appointment, no ID, nobody asking you to fill in a form first.',
            buttons: [
              { text: 'Call 01632 960 300', link: outreach },
              { text: 'Find the Day Centre', link: map },
            ],
            image: {
              art: 'sun',
              alt: 'The day centre’s orange door with the opening hours painted beside it',
            },
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Ways to reach us',
            heading: 'However suits you',
            body: 'If you are in danger right now, call 999.',
            items: [
              { icon: 'phone', title: 'Outreach line', text: '01632 960 300, 7am to 11pm' },
              { icon: 'home', title: 'Day centre', text: '14 Old Market Street, BS2 0EZ' },
              { icon: 'message', title: 'Text us', text: '07700 900 300, we reply the same day' },
              { icon: 'mail', title: 'Email', text: 'help@opendoortrust.org.uk' },
            ],
            fields: [],
            buttons: [{ text: 'Call Now', link: outreach }],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'At the day centre',
            heading: 'What’s on and when',
            body: 'Monday to Saturday, 8am to 4pm. Everything is free.',
            items: [
              {
                title: 'Breakfast',
                meta: '8 to 10am',
                text: 'Hot, cooked every morning. Vegan and halal options.',
                points: [],
              },
              {
                title: 'Showers and laundry',
                meta: '8am to 2pm',
                text: 'Towels, wash kits and dry clothes while you wait.',
                points: [],
              },
              {
                title: 'Lunch',
                meta: '12 to 1:30pm',
                text: 'Soup, a hot dish and pudding.',
                points: [],
              },
              {
                title: 'GP and nurse',
                meta: 'Tuesdays 10am',
                text: 'No need to be registered anywhere.',
                points: [],
              },
              {
                title: 'Housing advice',
                meta: 'Every day',
                text: 'Drop in, or ask for your caseworker.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Before you come',
            heading: 'You might be wondering',
            items: [
              {
                title: 'Do I need ID or a local connection?',
                text: 'No. We will help anyone. Some housing needs a local connection to Bristol, and we will help you work out what you can get either way.',
              },
              {
                title: 'Can I bring my dog?',
                text: 'Yes. There are bowls, food and a vet who comes once a month. We will never ask you to choose between your dog and a bed.',
              },
              {
                title: 'Will you tell anyone I came?',
                text: 'No, not without your say-so, unless someone is at serious risk of harm. We will always tell you first if that happens.',
              },
              {
                title: 'I am about to lose my home. Is it too late?',
                text: 'It is never too early. Come in as soon as you get a notice, and bring it with you. We stop a lot of evictions.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Worried about someone else?',
            body: 'Tell us where they are and we will go and see them.',
            buttons: [{ text: 'Call the Outreach Line', link: outreach }],
          },
        },
      ],
    },
    {
      key: 'donate',
      title: 'Donate',
      route: '/donate',
      description:
        'Donate to Open Door Trust: give monthly or once, add Gift Aid, give through payroll or leave a gift in your will. What your money pays for in Bristol.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Donate',
            heading: 'Your money keeps someone’s door open.',
            body: 'We do not get paid by results or by headcount. We get paid by people like you, which is why we can stay with someone for a year, not a week.',
            buttons: [
              { text: 'Give Monthly', link: give },
              { text: 'Give Once', link: give },
            ],
            image: {
              art: 'blob',
              alt: 'A starter pack of pans, bedding and a kettle ready for a new flat',
            },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'What it pays for',
            heading: 'Choose an amount',
            body: 'These are real costs from last year. Your gift goes wherever it is needed most.',
            items: [
              {
                title: 'Breakfasts',
                meta: '£10 a month',
                text: 'Breakfast for twenty people.',
                points: ['Hot breakfasts at the day centre', 'Wash kits and clean socks'],
                button: { text: 'Give £10 a Month', link: give },
              },
              {
                title: 'A caseworker',
                meta: '£25 a month',
                text: 'The one most people choose.',
                points: [
                  'A week of a caseworker’s time',
                  'Phone credit to stay in touch',
                  'Bus fares to appointments',
                ],
                button: { text: 'Give £25 a Month', link: give },
              },
              {
                title: 'A home starter pack',
                meta: '£180 once',
                text: 'Everything for a first night.',
                points: [
                  'Bedding, pans and a kettle',
                  'A first food shop',
                  'Delivered on moving day',
                ],
                button: { text: 'Give £180', link: give },
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'From our chief executive',
            heading: 'Why we ask for monthly gifts',
            body: 'When someone gets their keys, the hardest part is often still to come. The first winter, the first bill, the first time an old friend knocks on the door.\n\nA monthly gift means we can promise to be there for all of it, because we know the money will be there too. Thank you for thinking about it.\n\nSarah Okonjo',
            buttons: [{ text: 'Give Monthly', link: give }],
            image: { art: 'portrait', alt: 'Sarah Okonjo at the day centre' },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Other ways to give',
            heading: 'Make it go further',
            body: 'Ask our giving team about any of these.',
            items: [
              {
                title: 'Add Gift Aid',
                text: 'If you pay UK tax, tick the box and we claim 25p on every £1 from HMRC, at no cost to you.',
              },
              {
                title: 'Give through payroll',
                text: 'Straight from your salary before tax, if your employer offers it.',
              },
              {
                title: 'Fundraise',
                text: 'Run the Bristol 10k, sleep out in November, or hold a bake sale. We send a pack.',
              },
              {
                title: 'A gift in your will',
                text: 'One in five of our homes last year was paid for by someone who remembered us.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Giving questions',
            heading: 'Before you give',
            items: [
              {
                title: 'Can I cancel a monthly gift?',
                text: 'Any time, with one email or call. No questions, no guilt.',
              },
              {
                title: 'Will you sell my details?',
                text: 'Never. We will not swap or sell your details, and you choose how often we contact you.',
              },
              {
                title: 'Can I give for something specific?',
                text: 'Yes, tell us and we will spend it there, though gifts we can use anywhere help most.',
              },
              {
                title: 'Are you regulated?',
                text: 'We are registered with the Fundraising Regulator and follow its Code of Fundraising Practice.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Would you rather give your time?',
            body: 'We have roles from an hour a week.',
            buttons: [{ text: 'Volunteer With Us', link: pageLink('volunteer') }],
          },
        },
      ],
    },
    {
      key: 'volunteer',
      title: 'Volunteer',
      route: '/volunteer',
      description:
        'Volunteer with Open Door Trust in Bristol: breakfast shifts, befriending, the clothes store and fundraising. Roles from two hours a week, training included.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Volunteer',
            heading: 'Two hours a week can be someone’s whole week.',
            body: 'One hundred and forty volunteers cook, sort, befriend and fundraise with us. No experience needed, just turning up when you said you would.',
            buttons: [
              { text: 'Apply to Volunteer', link: volunteer },
              { text: 'How We Work', link: pageLink('what') },
            ],
            image: { art: 'rings', alt: 'Volunteers serving breakfast at the day centre hatch' },
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Roles',
            heading: 'Where we need you most',
            body: 'Every role comes with training and a named person to ask.',
            items: [
              {
                icon: 'utensils',
                title: 'Breakfast crew',
                text: 'One morning a week, 7:30 to 10:30am, cooking and serving with a cheerful team.',
              },
              {
                icon: 'users',
                title: 'Befriender',
                text: 'An hour a week with someone in their first year at home. Tea, a walk, a chat.',
              },
              {
                icon: 'bag',
                title: 'Clothes store',
                text: 'Sorting donations and helping people choose. Saturdays welcome.',
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Getting started',
            heading: 'From application to first shift',
            body: 'Usually about four weeks.',
            items: [
              { title: 'Apply', text: 'A short form below. Tell us when you are free.' },
              {
                title: 'A chat',
                text: 'Half an hour at the day centre, so you can see it for yourself.',
              },
              {
                title: 'Checks',
                text: 'Two references, and a DBS check for befrienders, which we pay for.',
              },
              {
                title: 'Induction',
                text: 'A Saturday morning of training on boundaries, safety and listening.',
              },
              {
                title: 'Shadow, then start',
                text: 'Your first shift alongside someone who has done it for years.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Volunteers',
            heading: 'Why they stay',
            items: [
              {
                text: 'I came for a few months after I retired. That was six years ago.',
                title: 'Margaret Lyle',
                meta: 'Breakfast crew, Thursdays',
                image: { art: 'portrait' },
              },
              {
                text: 'You see people get their lives back, slowly, and you get to be a tiny part of it.',
                title: 'Tariq Malik',
                meta: 'Befriender',
                image: { art: 'portrait' },
              },
              {
                text: 'I was a client here once. Now I make the porridge.',
                title: 'Darren',
                meta: 'Breakfast crew, Mondays',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Apply',
            heading: 'Volunteer with us',
            body: 'Our volunteer coordinator, Amy, replies to every application within a week.',
            items: [
              { icon: 'mail', title: 'Email', text: 'volunteer@opendoortrust.org.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 301' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              {
                title: 'Role you are interested in',
                meta: 'select',
                text: 'Breakfast, befriending, clothes store or not sure',
              },
              {
                title: 'When are you free?',
                meta: 'textarea',
                text: 'Days and times that usually work for you',
              },
            ],
            buttons: [{ text: 'Send Application' }],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Volunteering',
            heading: 'Common questions',
            items: [
              {
                title: 'Is there a minimum age?',
                text: '18 for most roles. Under-18s can fundraise with an adult.',
              },
              {
                title: 'How long do I need to commit?',
                text: 'We ask for six months, so the people you meet see a familiar face.',
              },
              {
                title: 'Can my company volunteer?',
                text: 'Yes, team days sorting donations or painting. Email us for dates.',
              },
            ],
          },
        },
      ],
    },
  ],
};
