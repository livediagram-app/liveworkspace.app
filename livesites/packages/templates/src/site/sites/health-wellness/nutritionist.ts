// A registered nutritionist's practice (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@rootandrise.co.uk' };

export const NUTRITIONIST_SITE: SiteTemplate = {
  id: 'nutritionist',
  name: 'Root & Rise Nutrition',
  label: 'Nutritionist or dietitian',
  blurb:
    'A registered nutritionist’s site with programmes and prices, an about page, seasonal recipes and a free discovery call.',
  category: 'Health & Wellness',
  keywords: [
    'nutritionist',
    'nutrition',
    'dietitian',
    'healthy eating',
    'gut health',
    'recipes',
    'wellbeing',
  ],
  theme: templateTheme({
    type: themeType('fraunces', 'dm-sans', 600, 1.38, { headingTracking: -0.025 }),
    palette: {
      background: '#f6f4ea',
      surface: '#fdfcf6',
      text: '#26291a',
      muted: '#545a3f',
      accent: '#5d6b1f',
      'accent-ink': '#fbfbef',
    },
    // An olive grove at dusk, the accent turned to ripe citrus.
    dark: {
      background: '#1a1c12',
      surface: '#24271a',
      text: '#f1f0e2',
      muted: '#c3c4a6',
      accent: '#e2b33c',
      'accent-ink': '#1a1c12',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Olive & Citrus',
  description:
    'Root & Rise Nutrition is Hannah Clarke, an AfN Registered Nutritionist in Bath, helping people eat well for gut health, energy, menopause and sport, without fad diets.',
  header: {
    variant: 'header.pill',
    content: {
      brand: 'Root & Rise',
      buttons: [{ text: 'Book a Free Call', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.card',
    content: {
      brand: 'Root & Rise Nutrition',
      body: 'Evidence-based nutrition with Hannah Clarke RNutr, in Bath and online.',
      note: '© 2026 Root & Rise Nutrition · Nutrition advice does not replace medical care. Please speak to your GP about any new symptoms.',
      items: [
        { title: 'Clinic', text: 'The Walcot Rooms, 87 Walcot Street\nBath BA1 5BW' },
        { title: 'Appointments', text: 'Tuesday to Friday\n8am to 6pm' },
        { title: 'Contact', text: 'hello@rootandrise.co.uk\n07700 900 482' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Root & Rise Nutrition in Bath: one-to-one nutrition programmes for gut health, energy, menopause and sport with an AfN Registered Nutritionist.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Registered nutritionist, Bath and online',
            heading: 'Food that makes you feel better, not food rules.',
            body: 'I help busy people sort out their digestion, steady their energy and feel at home in their bodies again, with realistic changes that fit around family, work and the odd takeaway.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('book') },
              { text: 'See Programmes', link: pageLink('programmes') },
            ],
            image: {
              art: 'plate',
              alt: 'A bowl of lentils, roast squash, greens and a wedge of lemon on a linen cloth',
            },
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'How I can help',
            heading: 'What people come to me for',
            body: 'Most clients come with one thing and leave having sorted three.',
            items: [
              {
                icon: 'leaf',
                title: 'Gut health',
                image: {
                  art: 'waves',
                  alt: 'A glass of kefir beside a bowl of overnight oats and berries',
                },
                text: 'Bloating, IBS, reflux and unpredictable digestion, including the low-FODMAP approach done properly.',
              },
              {
                icon: 'sparkles',
                title: 'Energy and mood',
                image: {
                  art: 'sun',
                  alt: 'Morning light across a kitchen table set for breakfast',
                },
                text: 'The 3pm slump, poor sleep and cravings, worked on through regular meals, protein and fibre.',
              },
              {
                icon: 'flower',
                title: 'Menopause',
                image: { art: 'leaf', alt: 'Fresh herbs and leafy greens on a chopping board' },
                text: 'Eating for bones, heart and hot flushes through perimenopause and beyond.',
              },
              {
                icon: 'dumbbell',
                title: 'Sport and training',
                image: {
                  art: 'peaks',
                  alt: 'A runner on the hills above Bath with a water bottle',
                },
                text: 'Fuelling for a first marathon, a triathlon season or simply getting stronger.',
              },
            ],
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'My approach',
            heading:
              'Everything I recommend is backed by research and shaped around what you actually like to eat.',
            body: 'No meal replacements, no detox teas, no foods off the table for life. Just good evidence, good food and support while you change.',
            buttons: [{ text: 'About Hannah', link: pageLink('about') }],
            image: { art: 'leaf', alt: 'Fresh herbs in a terracotta pot on a kitchen windowsill' },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Working together',
            heading: 'How it works',
            body: 'In person in Bath or by video, whichever suits you.',
            items: [
              {
                title: 'Free discovery call',
                text: 'Twenty minutes to talk about what is going on and whether I am the right person to help.',
              },
              {
                title: 'Food and symptom diary',
                text: 'A week of notes, kept on paper or in an app, so we start from how you really eat.',
              },
              {
                title: 'Your first consultation',
                text: 'Ninety minutes together, ending with three to five changes to try first.',
              },
              {
                title: 'Follow-ups and messages',
                text: 'Regular reviews to adjust the plan, and messages in between when you get stuck.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Clients',
            heading: 'What changed for them',
            items: [
              {
                text: 'After years of bloating, Hannah found the foods causing it in eight weeks, and I still get to eat bread.',
                title: 'Imogen Hart',
                meta: 'Gut Reset programme',
                image: { art: 'portrait' },
              },
              {
                text: 'I ran my first marathon without hitting the wall once. The fuelling plan was a revelation.',
                title: 'Tom Bryant',
                meta: 'Sport nutrition',
                image: { art: 'portrait' },
              },
              {
                text: 'She is kind, practical and never once made me feel judged about my chocolate habit.',
                title: 'Sunita Rao',
                meta: 'Menopause support',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Talk it through, free, for twenty minutes.',
            body: 'No hard sell. If I am not the right fit, I will point you to someone who is.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('book') },
              { text: 'Get a Recipe', link: pageLink('recipes') },
            ],
          },
        },
      ],
    },
    {
      key: 'programmes',
      title: 'Programmes',
      route: '/programmes',
      description:
        'Nutrition programmes and prices at Root & Rise in Bath: single consultations, the eight-week Gut Reset, menopause support and sport nutrition.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Programmes',
            heading: 'Support that lasts long enough to stick.',
            body: 'Real change takes a few weeks, so most of my clients choose a programme. You can also book a single consultation if you just want a plan and some answers.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('book') },
              { text: 'Ask a Question', link: email },
            ],
            image: {
              art: 'blob',
              alt: 'A notebook with a meal plan beside a bowl of oats and berries',
            },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Ways to work with me',
            heading: 'Programmes and prices',
            body: 'All include a written plan, recipes and resources tailored to you.',
            items: [
              {
                title: 'Single Consultation',
                meta: '£120',
                text: 'Ninety minutes, for a clear plan and answers.',
                points: [
                  'Review of your food diary',
                  'A personal written plan',
                  'One follow-up email',
                ],
                button: { text: 'Book a Consultation', link: pageLink('book') },
              },
              {
                title: 'Gut Reset, 8 weeks',
                meta: '£395',
                text: 'The programme most people choose.',
                points: [
                  'First consultation and three follow-ups',
                  'Guided elimination and reintroduction',
                  'Message support between sessions',
                  'A recipe pack and shopping lists',
                ],
                button: { text: 'Start Gut Reset', link: pageLink('book') },
              },
              {
                title: 'Menopause Support, 12 weeks',
                meta: '£495',
                text: 'For perimenopause and beyond.',
                points: [
                  'First consultation and four follow-ups',
                  'Bone and heart health plan',
                  'Optional blood test review',
                ],
                button: { text: 'Ask About Menopause', link: email },
              },
              {
                title: 'Sport Nutrition, 6 weeks',
                meta: '£325',
                text: 'For a race, a season or a strength goal.',
                points: ['Training-day fuelling plan', 'Race-day strategy', 'Two follow-ups'],
                button: { text: 'Fuel Your Training', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Included in every programme',
            heading: 'What you get',
            body: 'Prices include everything below. Blood tests, if helpful, are arranged through your GP or a private lab at cost.',
            items: [
              {
                icon: 'pen',
                title: 'A written plan',
                text: 'Plain language, no jargon, and changes in the order to make them.',
              },
              {
                icon: 'book',
                title: 'Recipes for real life',
                text: 'Twenty-minute dinners and packed lunches, not hours of meal prep.',
              },
              {
                icon: 'message',
                title: 'Support between sessions',
                text: 'Message me on weekdays and I reply within one working day.',
              },
              {
                icon: 'stethoscope',
                title: 'Working with your GP',
                text: 'With your consent, a letter to your GP if anything needs a medical look.',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Questions',
            heading: 'Before you choose',
            items: [
              {
                title: 'What is the difference between a nutritionist and a dietitian?',
                text: 'Both are trained in nutrition science. Dietitians also work with medical conditions in hospitals and are regulated by the HCPC. I am a Registered Nutritionist with the Association for Nutrition, and I work with healthy adults and people managing everyday conditions like IBS.',
              },
              {
                title: 'Do you sell supplements?',
                text: 'No. I will only suggest one where there is good evidence, such as vitamin D in winter, and I earn nothing from it.',
              },
              {
                title: 'Can I pay in instalments?',
                text: 'Yes, any programme can be split into monthly payments at no extra cost.',
              },
              {
                title: 'Do you work with eating disorders?',
                text: 'Not as the main support. If food feels frightening or out of control, please speak to your GP or Beat, the eating disorder charity, first.',
              },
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
        'About Hannah Clarke RNutr, the Registered Nutritionist behind Root & Rise in Bath: her training, her approach and why she ditched fad diets.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'About Hannah',
            heading: 'I used to work in a lab. Now I work in kitchens.',
            body: 'I spent six years researching gut bacteria at the University of Bristol before deciding I wanted to help people with what I had learned, one plate at a time.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('book') },
              { text: 'See Programmes', link: pageLink('programmes') },
            ],
            image: {
              art: 'portrait',
              alt: 'Hannah Clarke chopping vegetables at her kitchen table',
            },
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'My story',
            heading: 'Why Root & Rise',
            body: 'After years of reading studies, I kept meeting friends who were confused by wellness influencers and miserable on diets that never lasted. I set up Root & Rise in 2021 to offer something calmer: proper science, explained kindly, with food that tastes good.\n\nI live in Larkhall with my partner, our two boys and a sourdough starter called Gerald. Most weekends you will find me at Green Park market or running up Lansdown Hill.',
            buttons: [],
            image: { art: 'plate', alt: 'Market vegetables in a basket at Green Park Station' },
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Qualifications',
            heading: 'Training and registration',
            items: [
              { title: 'Registered Nutritionist (RNutr), AfN' },
              { title: 'MSc Human Nutrition, King’s College London' },
              { title: 'PhD Microbiology, University of Bristol' },
              { title: 'Monash University low-FODMAP trained' },
              { title: 'Member, The Nutrition Society' },
              { title: 'Professional indemnity insured' },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'What I believe',
            heading: 'Hannah Clarke RNutr',
            body: 'You do not need more willpower. You need a plan that fits your life, and someone in your corner.',
            buttons: [],
            image: { art: 'portrait', alt: 'Hannah laughing in her clinic room' },
          },
        },
      ],
    },
    {
      key: 'recipes',
      title: 'Recipes',
      route: '/recipes',
      description:
        'Seasonal recipes from Root & Rise Nutrition: quick high-fibre dinners, gut-friendly lunches, breakfasts for steady energy and simple snacks.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Recipes',
            heading: 'Twenty minutes, thirty plants a week.',
            body: 'Simple recipes I give to clients, shared here for everyone. Each one is high in fibre, easy to double and fine to freeze.',
            buttons: [
              { text: 'Get New Recipes by Email', link: email },
              { text: 'Book a Free Call', link: pageLink('book') },
            ],
            image: {
              art: 'plate',
              alt: 'A tray of roast vegetables, chickpeas and feta straight from the oven',
            },
          },
        },
        {
          variant: 'work.grid',
          content: {
            eyebrow: 'This season',
            heading: 'Winter favourites',
            body: 'New recipes every month, and an email when they go up.',
            items: [
              {
                title: 'Miso squash and lentil traybake',
                meta: '25 minutes · Dinner',
                text: 'Sweet, salty and full of fibre. Twelve plant points in one tray.',
                image: { art: 'plate' },
              },
              {
                title: 'Overnight oats with stewed apple',
                meta: '5 minutes · Breakfast',
                text: 'Made the night before, with ground flaxseed for a steadier morning.',
                image: { art: 'sun' },
              },
              {
                title: 'Smoky bean and kale soup',
                meta: '30 minutes · Lunch',
                text: 'Batch-cook on Sunday, freeze in portions, thank yourself all week.',
                image: { art: 'rings' },
              },
              {
                title: 'Kefir and seed crackers',
                meta: '10 minutes · Snack',
                text: 'A gut-friendly afternoon snack that keeps you going until dinner.',
                image: { art: 'grid' },
              },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'From my kitchen',
            heading: 'What we ate this week',
            items: [
              {
                image: { art: 'plate', alt: 'Sardines on rye toast with tomatoes' },
                title: 'Sardines on rye',
              },
              {
                image: { art: 'leaf', alt: 'A green salad with pomegranate and walnuts' },
                title: 'Winter salad',
              },
              {
                image: { art: 'blob', alt: 'A bowl of homemade hummus with paprika' },
                title: 'Beetroot hummus',
              },
              {
                image: { art: 'sun', alt: 'Orange segments and dates on a board' },
                title: 'Citrus plate',
              },
              {
                image: { art: 'rings', alt: 'A pan of dal with spinach stirred through' },
                title: 'Spinach dal',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'One email a month, one good recipe.',
            body: 'Seasonal recipes and one evidence-based tip. No supplements, no spam, unsubscribe any time.',
            buttons: [
              { text: 'Ask to Join', link: email },
              { text: 'Book a Free Call', link: pageLink('book') },
            ],
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book a Call',
      route: '/book',
      description:
        'Book a free twenty-minute discovery call with Hannah Clarke at Root & Rise Nutrition, in Bath or by video, and find out how she can help.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Book a call',
            heading: 'Twenty minutes, free, no strings.',
            body: 'Tell me a little about what is going on and when suits you, and I will send you a link to book within a working day.',
            buttons: [
              { text: 'Email Hannah', link: email },
              { text: 'See Programmes', link: pageLink('programmes') },
            ],
            image: { art: 'sun', alt: 'A cup of tea and a notebook on a sunny table' },
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Discovery call',
            heading: 'Request your free call',
            body: 'Everything you share is confidential and only read by me.',
            items: [
              {
                icon: 'map',
                title: 'Clinic',
                text: 'The Walcot Rooms, 87 Walcot Street, Bath BA1 5BW',
              },
              { icon: 'clock', title: 'Appointments', text: 'Tuesday to Friday, 8am to 6pm' },
              { icon: 'mail', title: 'Email', text: 'hello@rootandrise.co.uk' },
              { icon: 'phone', title: 'Phone', text: '07700 900 482' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Imogen Hart' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              {
                title: 'What would you like help with?',
                meta: 'select',
                text: 'Gut health, energy, menopause, sport or something else',
              },
              {
                title: 'Best days for a call',
                meta: 'text',
                text: 'Tuesday or Thursday lunchtime',
              },
              {
                title: 'Anything else',
                meta: 'textarea',
                text: 'A line or two about what has been going on',
              },
            ],
            buttons: [{ text: 'Request a Call' }],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Before the call',
            heading: 'Good to know',
            items: [
              {
                title: 'Do I need to prepare anything?',
                text: 'No. Just come as you are. If you have recent blood test results, have them handy.',
              },
              {
                title: 'Is it really free?',
                text: 'Yes. It is a chance for both of us to see whether working together makes sense. There is no obligation to book anything.',
              },
              {
                title: 'Can I see you in person?',
                text: 'Yes, at the Walcot Rooms on Tuesdays and Thursdays. Every other appointment is by video.',
              },
            ],
          },
        },
      ],
    },
  ],
};
