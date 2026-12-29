// A personal trainer with a small private gym (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'train@forgefitness.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:07700900317' };

export const PERSONAL_TRAINER_SITE: SiteTemplate = {
  id: 'personal-trainer',
  name: 'Forge Fitness',
  label: 'Personal trainer or gym',
  blurb:
    'A personal trainer or small gym with its training options, real client results, clear prices and a free consultation form.',
  category: 'Health & Wellness',
  keywords: [
    'personal trainer',
    'pt',
    'gym',
    'strength training',
    'fitness coach',
    'weight loss',
    'small group',
  ],
  theme: templateTheme({
    type: themeType('anton', 'archivo', 400, 1.41, {
      headingUpper: true,
      headingTracking: 0.01,
      baseSize: 17,
    }),
    // Dark first: a black gym floor under one volt-yellow light.
    palette: {
      background: '#0d0d0d',
      surface: '#181818',
      text: '#f4f4f0',
      muted: '#b0b0a8',
      accent: '#d4ff3a',
      'accent-ink': '#0d0d0d',
    },
    dark: {
      background: '#000000',
      surface: '#111111',
      text: '#f4f4f0',
      muted: '#a8a8a0',
      accent: '#c8f530',
      'accent-ink': '#000000',
    },
    shape: 'square',
    motion: 'snappy',
  }),
  look: 'Black & Volt',
  description:
    'Forge Fitness is a personal training gym in Bedminster, Bristol: one-to-one and small group strength coaching with Jordan Ellis, a CIMSPA-registered trainer.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Forge Fitness',
      buttons: [{ text: 'Free Consultation', link: pageLink('start') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Forge Fitness',
      body: 'Strength coaching in Bedminster, Bristol. Built for people who have never liked gyms.',
      note: '© 2026 Forge Fitness Ltd · CIMSPA registered · REPs Level 3 · Fully insured',
      items: [
        { title: 'Gym', text: 'Unit 4, Malago Works\nBristol BS3 4JR' },
        { title: 'Hours', text: 'Mon to Fri 6am to 8pm\nSat 7am to 12pm' },
        { title: 'Contact', text: 'train@forgefitness.co.uk\n07700 900 317' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Forge Fitness: personal training and small group strength classes in Bedminster, Bristol, for beginners and returners. Book a free consultation.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Personal training, Bedminster, Bristol',
            heading: 'Get strong. Stay strong.',
            body: 'One-to-one and small group coaching in a private gym with no mirrors full of strangers. Built for beginners, busy parents and anyone starting again.',
            buttons: [
              { text: 'Book a Free Consultation', link: pageLink('start') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'stripes',
              alt: 'A loaded barbell on the gym floor under a single light',
            },
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'Since 2020',
            heading: 'Six years of coaching',
            items: [
              { title: '340+', text: 'Clients coached' },
              { title: '6', text: 'People max in a group' },
              { title: '92%', text: 'Still training after a year' },
              { title: '0', text: 'Contracts to sign' },
            ],
          },
        },
        {
          variant: 'features.bento',
          content: {
            eyebrow: 'Why Forge',
            heading: 'No ego. No guesswork.',
            body: 'Just a coach, a plan and a gym that is never crowded.',
            items: [
              {
                icon: 'dumbbell',
                title: 'Strength first',
                image: { art: 'stack', alt: 'Bumper plates stacked by the squat rack' },
                text: 'Squat, hinge, push, pull and carry, coached properly from your first session and round any old niggles.',
              },
              {
                icon: 'chart',
                title: 'Tracked progress',
                text: 'Every set logged in the Forge app, so you can see the numbers go up.',
              },
              {
                icon: 'users',
                title: 'Private gym',
                text: 'Booked sessions only. No queuing for kit, no one watching.',
              },
              {
                icon: 'utensils',
                title: 'Food that fits',
                image: {
                  art: 'plate',
                  alt: 'A simple post-session lunch: rice, chicken and greens',
                },
                text: 'Simple nutrition coaching, no meal plans you will never stick to.',
              },
            ],
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Results',
            heading: 'Real people, real numbers',
            body: 'Shared with permission. Your results are yours, and we never post a photo without asking.',
            items: [
              {
                title: 'Sarah, 41: her first pull-up',
                meta: '9 months · 1:1 coaching',
                text: 'Came in with a sore back from years at a desk. Now deadlifts 95kg and has not missed a Tuesday since March.',
                image: { art: 'portrait', alt: 'Sarah mid pull-up on the gym rig' },
                link: pageLink('results'),
              },
              {
                title: 'Marcus, 56: off his blood pressure tablets',
                meta: '12 months · Small group',
                text: 'Lost 14kg, walked the Cotswold Way, and his GP cut his medication in half.',
                image: { art: 'portrait', alt: 'Marcus carrying kettlebells across the gym' },
                link: pageLink('results'),
              },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'Clients',
            heading: 'What they say',
            items: [
              {
                text: 'I hated gyms. I love this one. Jordan makes it feel possible.',
                title: 'Leanne Moss',
                meta: 'Small group, 2 years',
                image: { art: 'portrait' },
              },
              {
                text: 'Stronger at 60 than I was at 40. No exaggeration.',
                title: 'Gareth Hughes',
                meta: '1:1 coaching',
                image: { art: 'portrait' },
              },
              {
                text: 'The coaching is brilliant, but the people are why I keep coming back.',
                title: 'Amira Khan',
                meta: 'Small group',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'First session on us.',
            body: 'A free 45-minute consultation and taster session. No hard sell, no contract.',
            buttons: [
              { text: 'Start Now', link: pageLink('start') },
              { text: 'Text Jordan', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'training',
      title: 'Training',
      route: '/training',
      description:
        'Training at Forge Fitness, Bristol: one-to-one personal training, small group strength classes of up to six, online coaching and nutrition support.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Training',
            heading: 'Pick how you train.',
            body: 'Every option starts with the same thing: an assessment, a goal and a plan written for you.',
            buttons: [
              { text: 'Free Consultation', link: pageLink('start') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: { art: 'grid', alt: 'Jordan coaching a client through a goblet squat' },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Ways to train',
            heading: 'Three ways in',
            body: 'Most people start one-to-one, then move to groups once the basics are solid.',
            items: [
              {
                icon: 'dumbbell',
                title: 'One-to-one coaching',
                text: 'Fifty-five minutes with Jordan, all to yourself. The fastest way to learn the lifts and the best if you have an injury or a deadline.',
                image: { art: 'stripes', alt: 'A trainer spotting a client on the bench press' },
              },
              {
                icon: 'users',
                title: 'Small group strength',
                text: 'Up to six people on the same programme, each lifting their own weights. Coached, social and a lot cheaper.',
                image: { art: 'grid', alt: 'Six people training together on racks' },
              },
              {
                icon: 'rocket',
                title: 'Online coaching',
                text: 'Your programme in the app, form checks by video, and a weekly call. For people who already train or live too far away.',
                image: { art: 'rings', alt: 'A phone showing a training plan beside a kettlebell' },
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Your first month',
            heading: 'How we start',
            body: 'We go slowly so you can go a long way.',
            items: [
              {
                title: 'Consultation',
                text: 'A chat about goals, health and history, then a gentle taster.',
              },
              {
                title: 'Movement screen',
                text: 'How you squat, hinge and reach, and where we need to start.',
              },
              { title: 'Your programme', text: 'Four weeks written for you, loaded into the app.' },
              {
                title: 'Review',
                text: 'Every four weeks we test, adjust and set the next target.',
              },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Qualified and insured',
            heading: 'Jordan’s qualifications',
            items: [
              { title: 'CIMSPA registered' },
              { title: 'REPs Level 3 Personal Trainer' },
              { title: 'Level 4 Lower Back Pain' },
              { title: 'Precision Nutrition Level 1' },
              { title: 'Emergency First Aid at Work' },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Not sure which suits you?',
            body: 'Book a free consultation and we will work it out together.',
            buttons: [{ text: 'Book Now', link: pageLink('start') }],
          },
        },
      ],
    },
    {
      key: 'results',
      title: 'Results',
      route: '/results',
      description:
        'Client results at Forge Fitness in Bristol: strength gains, weight loss, better health markers and the stories behind them, shared with permission.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Results',
            heading: 'Progress you can measure.',
            body: 'No before-and-after selfies. Just stronger lifts, better sleep, lower blood pressure and people who feel at home in their bodies.',
            buttons: [
              { text: 'Start Your Story', link: pageLink('start') },
              { text: 'How We Train', link: pageLink('training') },
            ],
            image: { art: 'peaks', alt: 'A whiteboard of personal bests written in marker' },
          },
        },
        {
          variant: 'stats.spotlight',
          content: {
            eyebrow: 'Average first year',
            heading: 'What a year at Forge looks like',
            items: [
              { title: '+48%', text: 'Average gain on a client’s deadlift in twelve months' },
              { title: '2.6', text: 'Sessions a week, on average' },
              { title: '7.4kg', text: 'Average loss for those who wanted it' },
              { title: '9 in 10', text: 'Sleep better after three months' },
            ],
          },
        },
        {
          variant: 'work.showcase',
          content: {
            eyebrow: 'Client stories',
            heading: 'In their words',
            body: 'Each one started with a free consultation.',
            items: [
              {
                title: 'Sarah, 41',
                meta: 'First pull-up at nine months',
                text: 'Office manager, mum of two, back pain gone. Trains 1:1 on Tuesdays and in the 6am group on Fridays.',
                image: { art: 'portrait', alt: 'Sarah celebrating her first pull-up' },
              },
              {
                title: 'Marcus, 56',
                meta: '14kg lighter, medication halved',
                text: 'Started with ten-minute walks on the treadmill. Finished the Cotswold Way in six days.',
                image: { art: 'peaks', alt: 'Marcus on the Cotswold Way at Broadway Tower' },
              },
              {
                title: 'Priya, 29',
                meta: 'Back to netball after an ACL tear',
                text: 'Eighteen weeks of rehab with her physio and us, then back on court for the spring league.',
                image: { art: 'stripes', alt: 'Priya doing single-leg box jumps' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Reviews',
            heading: 'Five stars, in plain words',
            items: [
              {
                text: 'I have tried every gym in south Bristol. This is the only one I have stuck with, three years and counting.',
                title: 'Leanne Moss',
                meta: 'Small group',
                image: { art: 'portrait' },
              },
              {
                text: 'Jordan has a way of making a 100kg squat feel like a normal Tuesday.',
                title: 'Tom Ashford',
                meta: '1:1 coaching',
                image: { art: 'portrait' },
              },
              {
                text: 'The online coaching keeps me honest when I am working away.',
                title: 'Ruth Okonjo',
                meta: 'Online',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Your turn.',
            body: 'One free session. One plan. Start this week.',
            buttons: [{ text: 'Start Now', link: pageLink('start') }],
          },
        },
      ],
    },
    {
      key: 'prices',
      title: 'Prices',
      route: '/prices',
      description:
        'Prices at Forge Fitness, Bristol: personal training sessions, monthly one-to-one packages, small group memberships and online coaching. No contracts.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Prices',
            heading: 'Monthly. No contracts.',
            body: 'Pay monthly by card, cancel with thirty days’ notice. Pause for holidays and illness whenever you need.',
            buttons: [
              { text: 'Free Consultation', link: pageLink('start') },
              { text: 'Email Jordan', link: email },
            ],
            image: { art: 'stack', alt: 'Stacked bumper plates in the gym' },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Memberships',
            heading: 'Choose your plan',
            body: 'Every plan includes the Forge app and a review every four weeks.',
            items: [
              {
                title: 'Small Group',
                meta: '£99/mo',
                text: 'Up to 12 sessions a month.',
                points: [
                  'Groups of six, at most',
                  '6am, 12pm and 6pm sessions',
                  'Programme in the app',
                ],
                button: { text: 'Join a Group', link: pageLink('start') },
              },
              {
                title: '1:1 Coaching',
                meta: '£280/mo',
                text: 'Weekly one-to-one sessions.',
                points: ['Four 55-minute sessions', 'Nutrition coaching', 'Message support daily'],
                button: { text: 'Start 1:1', link: pageLink('start') },
              },
              {
                title: 'Hybrid',
                meta: '£190/mo',
                text: 'One 1:1 a fortnight, groups between.',
                points: ['Two 1:1 sessions', 'Unlimited small group', 'Nutrition coaching'],
                button: { text: 'Go Hybrid', link: pageLink('start') },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Pay as you go',
            heading: 'Single sessions and online',
            body: 'For people who travel, train elsewhere or just want a top-up.',
            items: [
              {
                title: 'Consultation and taster',
                meta: 'Free',
                text: '45 minutes, first visit only.',
              },
              { title: 'Single 1:1 session', meta: '£55', text: '55 minutes with Jordan.' },
              { title: 'Couples session', meta: '£75', text: 'Train with a partner or friend.' },
              {
                title: 'Online coaching',
                meta: '£79/mo',
                text: 'Programme, video form checks and a weekly call.',
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Questions',
            heading: 'Straight answers',
            items: [
              {
                title: 'I am really unfit. Is that OK?',
                text: 'That is exactly who we are for. Most clients start unable to do a single press-up.',
              },
              {
                title: 'Can I freeze my plan?',
                text: 'Yes, for holidays, illness or a new baby. Just tell us.',
              },
              {
                title: 'Is there parking?',
                text: 'Free parking in the yard outside Malago Works, and bike racks by the door.',
              },
              {
                title: 'Do I need kit?',
                text: 'Trainers and something to move in. We have water, towels and showers.',
              },
              {
                title: 'Do you do discounts?',
                text: '10% off for NHS staff, teachers and students.',
              },
              {
                title: 'What if I get injured?',
                text: 'We train round it, and refer you to a trusted physio when needed.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'start',
      title: 'Start Now',
      route: '/start',
      description:
        'Book a free consultation and taster session at Forge Fitness in Bedminster, Bristol. Tell us your goals and we will call you within a day.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Start now',
            heading: 'Your first session is free.',
            body: 'Fill in the form and Jordan will call you within one working day to book your consultation. It takes 45 minutes and there is no pressure to sign up.',
            buttons: [
              { text: 'Text 07700 900 317', link: phone },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: { art: 'portrait', alt: 'Jordan Ellis, head coach, in the Forge gym' },
          },
        },
        {
          variant: 'contact.picture',
          content: {
            eyebrow: 'Free consultation',
            heading: 'Tell us about you',
            body: 'Everything stays between you and your coach.',
            image: {
              art: 'stripes',
              alt: 'The gym floor with racks and kettlebells ready for the day',
            },
            items: [
              { icon: 'map', title: 'Gym', text: 'Unit 4, Malago Works, Bristol BS3 4JR' },
              { icon: 'clock', title: 'Hours', text: 'Mon to Fri 6am to 8pm, Sat 7am to 12pm' },
              { icon: 'phone', title: 'Text or call', text: '07700 900 317' },
            ],
            fields: [
              { title: 'Name', meta: 'text', text: 'Sarah Bell' },
              { title: 'Mobile', meta: 'text', text: '07700 900 000' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              {
                title: 'Interested in',
                meta: 'select',
                text: '1:1, small group, hybrid or online',
              },
              {
                title: 'Your goals',
                meta: 'textarea',
                text: 'What you want to achieve, and any injuries or health conditions we should know about',
              },
            ],
            buttons: [{ text: 'Book My Free Session' }],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'What happens next',
            heading: 'After you hit send',
            body: 'Three simple steps. Nothing to pay until you decide.',
            items: [
              {
                icon: 'phone',
                title: 'We call you',
                text: 'Within one working day, to book a time and answer questions.',
              },
              {
                icon: 'dumbbell',
                title: 'You come in',
                text: 'Forty-five minutes: a chat, a movement screen and a taster.',
              },
              {
                icon: 'check',
                title: 'You decide',
                text: 'We suggest a plan. Take it home and think it over.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Rather just turn up and see the place?',
            body: 'Saturday mornings, 10am to 12pm.',
            buttons: [
              {
                text: 'Get Directions',
                link: {
                  kind: 'url',
                  url: 'https://www.openstreetmap.org/search?query=Malago%20Road%20Bristol',
                },
              },
            ],
          },
        },
      ],
    },
  ],
};
