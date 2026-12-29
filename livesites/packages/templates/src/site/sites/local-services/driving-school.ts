// A driving school (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const call = { kind: 'url' as const, url: 'tel:01632960488' };
const email = { kind: 'email' as const, email: 'lessons@greenlightdriving.co.uk' };

export const DRIVING_SCHOOL_SITE: SiteTemplate = {
  id: 'driving-school',
  name: 'Green Light Driving School',
  label: 'Driving school',
  blurb:
    'A driving school with manual and automatic lessons, block prices, its instructors, pass stories and a booking form.',
  category: 'Local Services',
  keywords: [
    'driving school',
    'driving lessons',
    'driving instructor',
    'learner driver',
    'automatic lessons',
    'intensive course',
    'pass plus',
    'adi',
  ],
  theme: templateTheme({
    type: themeType('unbounded', 'archivo', 700, 1.33, { headingTracking: -0.02, baseSize: 17 }),
    palette: {
      background: '#f7f9f4',
      surface: '#ffffff',
      text: '#0d180f',
      muted: '#48574a',
      accent: '#007f3a',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#0b100c',
      surface: '#141c16',
      text: '#eef5ef',
      muted: '#a5b4a8',
      accent: '#33d46f',
      'accent-ink': '#04140a',
    },
    shape: 'soft',
    motion: 'lively',
  }),
  look: 'Signal Green',
  description:
    'Green Light Driving School teaches manual and automatic driving lessons across Nottingham with DVSA-approved instructors, from £38 an hour, with a 78% first-time pass rate.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Green Light',
      buttons: [{ text: 'Book a Lesson', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Green Light Driving School',
      body: 'Manual and automatic driving lessons across Nottingham, with DVSA-approved instructors.',
      note: '© 2026 Green Light Driving School Ltd · All instructors are DVSA Approved Driving Instructors (ADI) · Fully insured dual-control cars',
      items: [
        { title: 'Office', text: '19 Carrington Street\nNottingham NG1 7FF' },
        { title: 'Phone Hours', text: 'Monday to Saturday\n8am to 8pm' },
        { title: 'Contact', text: '01632 960 488\nlessons@greenlightdriving.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Driving lessons in Nottingham with DVSA-approved instructors. Manual and automatic, from £38 an hour, pick-up from home, college or work. 78% pass first time.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Driving lessons across Nottingham',
            heading: 'Learn to drive with people who stay calm.',
            body: 'Patient, DVSA-approved instructors, modern dual-control cars, and lessons that start and finish at your door, college or work. Manual or automatic, from £38 an hour.',
            buttons: [
              { text: 'Book a Lesson', link: pageLink('book') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'peaks',
              alt: 'A green-liveried Green Light learner car pulling away from a junction in West Bridgford',
            },
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Since 2011',
            heading: 'Fifteen years of L plates',
            body: 'Our pass rate is the share of first attempts passed in 2026, across all our pupils.',
            items: [
              { title: '78%', text: 'First-time pass rate' },
              { title: '4,100', text: 'Pupils passed' },
              { title: '9', text: 'DVSA-approved instructors' },
              { title: '4.9', text: 'From 1,300 Google reviews' },
            ],
          },
        },
        {
          variant: 'features.bento',
          content: {
            eyebrow: 'Why learn with us',
            heading: 'Built around learners, not the diary.',
            body: 'We give every pupil the same instructor from first lesson to test day, and we never book you a test you are not ready for.',
            items: [
              {
                icon: 'car',
                title: 'Manual or automatic',
                text: 'Ford Fiestas and Toyota Yaris hybrids, all under three years old, dual-controlled and insured.',
              },
              {
                icon: 'map',
                title: 'Collected from anywhere in Nottingham',
                text: 'Home, school, college, work: you choose, and it can change each week.',
              },
              {
                icon: 'users',
                title: 'One instructor, start to finish',
                text: 'Someone who knows how you drive, and what you need next.',
              },
              {
                icon: 'chart',
                title: 'Progress you can see',
                text: 'A shared progress log on your phone, ticked off after every lesson.',
              },
              {
                icon: 'heart',
                title: 'Nervous drivers welcome',
                text: 'Lessons begin on quiet industrial estates on Sunday mornings if that helps.',
              },
            ],
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Prices',
            heading: 'Pay as you go, or save with a block',
            body: 'Lessons are usually two hours. Prices are the same for every instructor and every area we cover.',
            note: 'Automatic lessons are £2 an hour more.',
            items: [
              {
                title: 'Pay as you go',
                meta: '£38 an hour',
                text: 'Pay after each lesson.',
                points: ['No commitment', 'Pick-up and drop-off included'],
                button: { text: 'Book a Lesson', link: pageLink('book') },
              },
              {
                title: '10-hour block',
                meta: '£350',
                text: 'Saves £30. Most learners start here.',
                points: [
                  'Ten hours, booked as you like',
                  'Free theory test app',
                  'Progress log on your phone',
                  'Same instructor throughout',
                ],
                button: { text: 'Book a Block', link: pageLink('book') },
              },
              {
                title: '20-hour block',
                meta: '£680',
                text: 'Saves £80.',
                points: ['Twenty hours', 'Free mock test with another instructor'],
                button: { text: 'Book a Block', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'gallery.strip',
          content: {
            eyebrow: 'Recent passes',
            heading: 'This month’s new drivers',
            items: [
              {
                image: {
                  art: 'portrait',
                  alt: 'Amira holding her pass certificate beside the car at Colwick test centre',
                },
                title: 'Amira, first time',
                text: 'Colwick, 2 faults',
              },
              {
                image: {
                  art: 'portrait',
                  alt: 'Daniel grinning with his instructor after passing in an automatic',
                },
                title: 'Daniel, automatic',
                text: 'Chilwell, 0 faults',
              },
              {
                image: {
                  art: 'portrait',
                  alt: 'Grace waving her pass certificate out of the driver’s window',
                },
                title: 'Grace, first time',
                text: 'Watnall, 4 faults',
              },
              {
                image: { art: 'portrait', alt: 'Kwame giving a thumbs up beside the learner car' },
                title: 'Kwame, at 46',
                text: 'Colwick, 3 faults',
              },
              {
                image: {
                  art: 'portrait',
                  alt: 'Sophie and her mum celebrating outside the test centre',
                },
                title: 'Sophie, intensive course',
                text: 'Chilwell, 5 faults',
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Pupils',
            heading: 'What new drivers say',
            items: [
              {
                text: 'I had failed twice with another school and was ready to give up. Sanjay worked out it was roundabouts that panicked me, and we did nothing else for three lessons. Passed with two minors.',
                title: 'Holly Brennan',
                meta: 'Passed at Colwick, 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'Being picked up from college made it so easy to fit in. My instructor never once made me feel stupid.',
                title: 'Ethan Moore',
                meta: 'Passed first time, aged 17',
                image: { art: 'portrait' },
              },
              {
                text: 'Learning at fifty felt mad. Claire was so patient, and the automatic made it far less daunting.',
                title: 'Bernadette Quinn',
                meta: 'Automatic, Arnold',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Your first lesson could be next week.',
            body: 'Tell us where you are and when you are free, and we will match you with an instructor nearby.',
            buttons: [
              { text: 'Book a Lesson', link: pageLink('book') },
              { text: 'Call 01632 960 488', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'lessons',
      title: 'Lessons',
      route: '/lessons',
      description:
        'Driving lessons from Green Light in Nottingham: manual and automatic lessons, intensive courses, refresher lessons, motorway lessons and Pass Plus, with how learning works.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Lessons',
            heading: 'From first time behind the wheel to the motorway.',
            body: 'Whether you are seventeen and starting out, getting back behind the wheel after twenty years, or need to pass fast for a new job, there is a way of learning that suits you.',
            buttons: [
              { text: 'Book a Lesson', link: pageLink('book') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'grid',
              alt: 'A learner’s hands on the wheel and the instructor pointing out a road sign ahead',
            },
          },
        },
        {
          variant: 'work.showcase',
          content: {
            eyebrow: 'Ways to learn',
            heading: 'Pick the one that fits your life',
            body: 'Not sure? Your first lesson includes a short assessment, and your instructor will suggest one.',
            items: [
              {
                title: 'Weekly lessons, manual or automatic',
                meta: 'Most learners · 40 to 50 hours on average',
                text: 'Two hours a week, the same day and time. It takes most people six to nine months, which leaves time for the theory test and plenty of practice in between.',
                image: {
                  art: 'stripes',
                  alt: 'A learner car on a quiet residential street in Beeston',
                },
              },
              {
                title: 'Intensive courses',
                meta: 'Experienced learners · 1 to 3 weeks',
                text: 'Twenty to thirty hours over one to three weeks, with a test booked at the end. Best if you have driven before or have had some lessons already.',
                image: {
                  art: 'peaks',
                  alt: 'A learner car on the A52 out of Nottingham towards the hills',
                },
              },
              {
                title: 'Refreshers and nervous drivers',
                meta: 'Full licence holders · from 2 hours',
                text: 'Passed years ago but stopped driving? We rebuild your confidence at your pace, from car parks to city traffic.',
                image: {
                  art: 'leaf',
                  alt: 'An empty car park on a calm Sunday morning, cones laid out',
                },
              },
              {
                title: 'Motorway lessons and Pass Plus',
                meta: 'New drivers · 6 hours',
                text: 'The DVSA Pass Plus course covers motorways, night driving and rural roads, and can lower your insurance with some insurers.',
                image: {
                  art: 'waves',
                  alt: 'Motorway traffic at dusk from a slip road onto the M1',
                },
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Your road to a licence',
            heading: 'How learning to drive works',
            body: 'We help with every step, including booking the theory and practical tests.',
            items: [
              {
                title: 'Provisional licence',
                text: 'Apply on GOV.UK from fifteen years and nine months. It costs £34 and takes about a week.',
              },
              {
                title: 'Start lessons',
                text: 'You can drive from your seventeenth birthday. Your first lesson starts somewhere quiet.',
              },
              {
                title: 'Theory test',
                text: 'Revise with our free app and book when you score 90% on mock tests.',
              },
              {
                title: 'Mock test',
                text: 'A full mock with a different instructor, so you know you are ready.',
              },
              {
                title: 'Practical test',
                text: 'Your instructor takes you, warms you up for an hour and lends you the car.',
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'The cars',
            heading: 'Dual controls, and a brake on our side.',
            body: 'Every car has a dual brake and clutch for the instructor, so you are always safe while you learn. They are serviced every three months and fully insured for learners.\n\nManual pupils learn in a Ford Fiesta, automatic pupils in a Toyota Yaris hybrid, both with large mirrors and good visibility.',
            buttons: [{ text: 'Book a Lesson', link: pageLink('book') }],
            image: {
              art: 'stack',
              alt: 'The instructor’s footwell showing the dual-control brake and clutch pedals',
            },
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Questions',
            heading: 'What learners ask before starting',
            body: 'Something else on your mind? Give the office a ring.',
            buttons: [{ text: 'Call the Office', link: call }],
            items: [
              {
                title: 'How many lessons will I need?',
                text: 'The DVSA says about 45 hours with an instructor plus 22 hours of private practice. Some need fewer, some more: we will tell you honestly.',
              },
              {
                title: 'Should I learn manual or automatic?',
                text: 'Automatic is quicker to learn, but the licence only covers automatics. With more cars going electric, about a third of our pupils now choose it.',
              },
              {
                title: 'Can I practise with my parents too?',
                text: 'Yes, and it helps. Your instructor will suggest what to practise between lessons.',
              },
              {
                title: 'What if I need glasses?',
                text: 'Wear them. On your first lesson we check you can read a number plate at twenty metres.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Got your provisional licence?',
            body: 'Then you are ready for your first lesson.',
            buttons: [{ text: 'Book a Lesson', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'prices',
      title: 'Prices',
      route: '/prices',
      description:
        'Driving lesson prices in Nottingham: £38 an hour manual, £40 automatic, 10 and 20 hour blocks, intensive courses, test day car hire and Pass Plus.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Prices',
            heading: 'One price, every instructor, all of Nottingham.',
            body: 'Pick-up, drop-off, fuel and insurance are always included. There are no joining fees and nothing to pay until your first lesson.',
            buttons: [
              { text: 'Book a Lesson', link: pageLink('book') },
              { text: 'Ways to Learn', link: pageLink('lessons') },
            ],
            image: { art: 'rings', alt: 'Green Light L plates and a key fob on a desk' },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Lessons',
            heading: 'Weekly lessons',
            body: 'Manual prices shown. Automatic lessons are £2 an hour more.',
            note: 'Unused block hours are refunded at the pay as you go rate if you stop.',
            items: [
              {
                title: 'Pay as you go',
                meta: '£38 an hour',
                text: 'Automatic £40.',
                points: [
                  'Pay by card after each lesson',
                  'Usually two-hour lessons',
                  'Cancel free with 48 hours’ notice',
                ],
                button: { text: 'Book a Lesson', link: pageLink('book') },
              },
              {
                title: '10-hour block',
                meta: '£350',
                text: 'Automatic £370.',
                points: [
                  'Saves £30',
                  'Free theory test app',
                  'Same instructor throughout',
                  'Book the hours as you like',
                ],
                button: { text: 'Book a Block', link: pageLink('book') },
              },
              {
                title: '20-hour block',
                meta: '£680',
                text: 'Automatic £720.',
                points: ['Saves £80', 'Free mock test', 'Same instructor throughout'],
                button: { text: 'Book a Block', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Courses and extras',
            heading: 'Everything else',
            body: 'All with the same instructors and cars as our weekly lessons.',
            note: 'DVSA test fees are paid by you directly: £62 for a weekday practical test, £23 for the theory test.',
            items: [
              {
                title: 'Intensive course, 20 hours',
                meta: '£790',
                text: 'Over one to two weeks, with the test booked for you.',
              },
              {
                title: 'Intensive course, 30 hours',
                meta: '£1,140',
                text: 'Over two to three weeks, for less experienced learners.',
              },
              {
                title: 'Test day car hire',
                meta: '£95',
                text: 'An hour’s warm-up lesson, the car for the test, and a debrief.',
              },
              {
                title: 'Mock test',
                meta: '£76',
                text: 'Two hours, marked to the DVSA standard by another instructor.',
              },
              {
                title: 'Pass Plus',
                meta: '£240',
                text: 'Six hours: motorways, night, rural roads and dual carriageways.',
              },
              {
                title: 'Refresher lessons',
                meta: '£40 an hour',
                text: 'For full licence holders, minimum two hours.',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Paying',
            heading: 'Price questions',
            items: [
              {
                title: 'Are there any discounts?',
                text: 'Students with a college or university card get £2 off every hour, and NHS staff get 10% off blocks.',
              },
              {
                title: 'What happens if I cancel?',
                text: 'Free with 48 hours’ notice. Less than that, we charge for the lesson, because your instructor cannot fill the slot.',
              },
              {
                title: 'Can someone else pay?',
                text: 'Yes. Gift vouchers come in any amount from £76, and parents can pay for blocks online.',
              },
              {
                title: 'Do you charge more for the test?',
                text: 'Only the test day car hire, which covers your warm-up lesson and the car during your test.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Buying lessons as a gift?',
            body: 'Vouchers are posted the next working day.',
            buttons: [{ text: 'Order a Voucher', link: email }],
          },
        },
      ],
    },
    {
      key: 'instructors',
      title: 'Instructors',
      route: '/instructors',
      description:
        'Meet the DVSA-approved driving instructors at Green Light Driving School, Nottingham: their grades, the areas they cover, and whether they teach manual or automatic.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Instructors',
            heading: 'Nine instructors, every one of them DVSA approved.',
            body: 'All our instructors are Approved Driving Instructors (ADI), graded A or B in their last DVSA standards check, enhanced DBS-checked, and employed by us, not franchised.',
            buttons: [
              { text: 'Book a Lesson', link: pageLink('book') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'portrait',
              alt: 'The Green Light instructors lined up beside their cars on Carrington Street',
            },
          },
        },
        {
          variant: 'team.cards',
          content: {
            eyebrow: 'Meet them',
            heading: 'Our instructors',
            body: 'Tell us when you book if you would like a particular instructor, or someone who teaches in a language other than English.',
            items: [
              {
                title: 'Sanjay Kapoor',
                meta: 'Founder · Grade A ADI · Manual',
                text: 'Teaching since 2004. Our go-to for pupils who have failed before. Speaks Hindi and Punjabi.',
                image: { art: 'portrait' },
              },
              {
                title: 'Claire Fenwick',
                meta: 'Grade A ADI · Automatic',
                text: 'Patient, quietly funny and brilliant with nervous adults. Arnold, Mapperley and Carlton.',
                image: { art: 'portrait' },
              },
              {
                title: 'Marek Nowicki',
                meta: 'Grade A ADI · Manual',
                text: 'Intensive courses and Pass Plus. Beeston, Chilwell and Long Eaton. Speaks Polish.',
                image: { art: 'portrait' },
              },
              {
                title: 'Tasha Greene',
                meta: 'Grade B ADI · Manual and automatic',
                text: 'Seventeen-year-olds and college pickups. West Bridgford and Clifton.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Areas and test centres',
            heading: 'Where we teach',
            items: [
              { title: 'Nottingham city centre' },
              { title: 'West Bridgford' },
              { title: 'Beeston and Chilwell' },
              { title: 'Arnold and Mapperley' },
              { title: 'Carlton and Gedling' },
              { title: 'Hucknall' },
              { title: 'Colwick test centre' },
              { title: 'Chilwell test centre' },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Pupils on their instructors',
            heading: 'In their words',
            items: [
              {
                text: 'Marek’s intensive week was hard work, but he made every hour count. Passed on the Friday.',
                title: 'Ollie Granger',
                meta: 'Intensive course, Beeston',
                image: { art: 'portrait' },
              },
              {
                text: 'Tasha picked me up from Clifton campus every Wednesday and never once ran late.',
                title: 'Precious Adebayo',
                meta: 'Passed first time, 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'Sanjay explained the test route like a story. I knew every junction before I got there.',
                title: 'Liam Hartshorn',
                meta: 'Passed at Colwick',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Thinking of becoming an instructor?',
            body: 'We train two potential ADIs a year, with a paid trainee licence and a car. Email Sanjay.',
            buttons: [{ text: 'Email Us', link: email }],
            image: {
              art: 'portrait',
              alt: 'Sanjay coaching a trainee instructor in the passenger seat',
            },
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book',
      route: '/book',
      description:
        'Book driving lessons in Nottingham with Green Light Driving School. Tell us your area, manual or automatic, and when you are free, and we will call you back today.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Book',
            heading: 'Book your first lesson.',
            body: 'Send the form and the office will ring you back the same day (until 8pm) to match you with an instructor near you.',
            buttons: [
              { text: 'Call 01632 960 488', link: call },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'sun',
              alt: 'A new learner adjusting the mirror before their first lesson',
            },
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Your details',
            heading: 'Tell us about you',
            body: 'We only need a few details to find you the right instructor.',
            note: 'You will need your provisional licence number at your first lesson.',
            items: [
              { icon: 'phone', title: 'Phone', text: '01632 960 488' },
              { icon: 'mail', title: 'Email', text: 'lessons@greenlightdriving.co.uk' },
              { icon: 'clock', title: 'Office', text: 'Monday to Saturday, 8am to 8pm' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Jordan Ellis' },
              { title: 'Mobile', meta: 'text', text: '07700 900 739' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Pick-up postcode', meta: 'text', text: 'NG2 5AB' },
              { title: 'Manual or automatic?', meta: 'text', text: 'Manual' },
              {
                title: 'Driven before?',
                meta: 'text',
                text: 'Never, a few lessons, or failed a test',
              },
              {
                title: 'When are you free?',
                meta: 'textarea',
                text: 'Days and times, and whether you would like weekly lessons or an intensive course',
              },
            ],
            buttons: [{ text: 'Request a Call Back' }],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Before your first lesson',
            heading: 'Good to know',
            items: [
              {
                title: 'What do I need to bring?',
                text: 'Your provisional licence, comfortable flat shoes and glasses if you need them. That is everything.',
              },
              {
                title: 'What happens in the first lesson?',
                text: 'We drive you somewhere quiet, go through the controls, and you will be moving off and stopping within half an hour.',
              },
              {
                title: 'How soon can I start?',
                text: 'Usually within a week or two. Saturday slots are the most popular, so be flexible if you can.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Rather talk to someone?',
            body: 'The office is open until 8pm, Monday to Saturday.',
            buttons: [{ text: 'Call 01632 960 488', link: call }],
          },
        },
      ],
    },
  ],
};
