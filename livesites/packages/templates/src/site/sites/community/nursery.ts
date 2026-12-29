// A day nursery and pre-school in Milton Keynes: its rooms, a day, fees and funded hours, and visits
// (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@littleacornsnursery.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960381' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Church%20Street%20Wolverton%20Milton%20Keynes',
};

export const NURSERY_SITE: SiteTemplate = {
  id: 'nursery',
  name: 'Little Acorns Nursery',
  label: 'Nursery or pre-school',
  blurb:
    'A day nursery and pre-school with its rooms by age, a day from breakfast to home time, fees and funded hours, and booking a visit.',
  category: 'Community',
  keywords: [
    'nursery',
    'day nursery',
    'pre-school',
    'preschool',
    'childcare',
    'early years',
    'funded hours',
    'childminder',
  ],
  theme: templateTheme({
    type: themeType('fraunces', 'outfit', 600, 1.3, {
      headingTracking: -0.02,
      baseSize: 18,
    }),
    // Butter yellow paper, a cornflower blue and a navy crayon line.
    palette: {
      background: '#fdf6e3',
      surface: '#fffdf6',
      text: '#1f2a44',
      muted: '#535c73',
      accent: '#3157b5',
      'accent-ink': '#ffffff',
    },
    // Bedtime: a deep night blue, the yellow kept for the lamp.
    dark: {
      background: '#141a2e',
      surface: '#1d2540',
      text: '#f6f0e0',
      muted: '#c0c5d6',
      accent: '#f2c94c',
      'accent-ink': '#141a2e',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Soft Primaries',
  description:
    'Little Acorns is a day nursery and pre-school in Wolverton, Milton Keynes, for children from three months to five years, open 7:30am to 6pm, rated Outstanding by Ofsted.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Little Acorns Nursery',
      buttons: [{ text: 'Book a Visit', link: pageLink('visit') }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Little Acorns Nursery',
      body: 'A day nursery and pre-school for 72 children aged three months to five years, in the old schoolhouse on Church Street.',
      note: '© 2026 Little Acorns Nursery Ltd · Ofsted URN EY563412 · Registered in England no. 10483216',
      items: [
        {
          title: 'Find us',
          text: 'The Old Schoolhouse, 14 Church Street\nWolverton, Milton Keynes MK12 5JN',
        },
        { title: 'Open', text: 'Monday to Friday, 7:30am to 6pm\n51 weeks a year' },
        { title: 'Talk to us', text: '01632 960 381\nhello@littleacornsnursery.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Little Acorns Nursery in Wolverton, Milton Keynes: childcare from three months to five years, 7:30am to 6pm, with 15 and 30 funded hours and an Outstanding Ofsted report.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Wolverton, Milton Keynes',
            heading: 'A second home for little ones, from three months to school.',
            body: 'Three bright rooms, a garden with a mud kitchen, meals cooked here every day and a key person who knows your child as well as you do. Open 7:30am to 6pm, 51 weeks a year.',
            buttons: [
              { text: 'Book a Visit', link: pageLink('visit') },
              { text: 'Fees & Funding', link: pageLink('fees') },
            ],
            image: {
              art: 'sun',
              alt: 'Toddlers painting at a low table by the big windows of the Saplings room',
            },
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'At a glance',
            heading: 'Small enough to know every family',
            items: [
              { title: '72', text: 'Places across three rooms' },
              { title: '1:3', text: 'Adults to babies, always' },
              { title: '30', text: 'Funded hours a week, if you are eligible' },
              { title: '11', text: 'Years in the old schoolhouse' },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Our rooms',
            heading: 'A room for each stage',
            body: 'Children move up when they are ready, not on a birthday, after a few short visits with their key person.',
            items: [
              {
                icon: 'heart',
                title: 'Seedlings',
                text: 'Babies from 3 to 18 months. A calm, carpeted baby room with its own sleep room and a garden of soft play.',
              },
              {
                icon: 'leaf',
                title: 'Saplings',
                text: 'Toddlers from 18 months to 3. Sand, water, paint and plenty of room to climb, with a sofa for stories.',
              },
              {
                icon: 'book',
                title: 'Oak Room',
                text: 'Pre-school for 3 to 5 year olds. Phonics, counting and lots of outdoor play, getting ready for Reception.',
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'Settling in',
            heading: 'No rush. Your child sets the pace.',
            body: 'Before your start date we book three free settling sessions: an hour with you in the room, then two hours on their own, then a morning with lunch. Most children wave us off by the second week, and some take longer, which is fine.\n\nYour child’s key person will message you photos and notes through the day, so you are never left wondering.',
            buttons: [{ text: 'See a Day Here', link: pageLink('day') }],
            image: {
              art: 'blob',
              alt: 'A key person reading a picture book with a toddler on her lap in the cosy corner',
            },
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Fees',
            heading: 'Clear day rates, funding taken off',
            body: 'Every rate includes breakfast, a hot lunch, tea, nappies and wipes.',
            note: 'Funded hours come straight off your invoice. We will work out your monthly cost with you at your visit.',
            items: [
              {
                title: 'Full day',
                meta: '£76',
                text: '7:30am to 6pm, for children aged two and over.',
                points: ['Breakfast, lunch and tea', 'Nappies and sun cream'],
                button: { text: 'See All Fees', link: pageLink('fees') },
              },
              {
                title: 'Morning or afternoon',
                meta: '£48',
                text: '7:30am to 1pm with lunch, or 1pm to 6pm with tea.',
                points: ['A minimum of two sessions a week'],
                button: { text: 'Ask About Places', link: pageLink('visit') },
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'From parents',
            heading: 'What families say',
            items: [
              {
                text: 'Our daughter was so shy when she started. Now she runs in shouting for Miss Kerry and the chickens.',
                title: 'Hannah O’Neill',
                meta: 'Mum to Isla, Saplings',
                image: { art: 'portrait' },
              },
              {
                text: 'The daily photos got me through going back to work. I knew exactly what he ate and how long he slept.',
                title: 'Marcus Adeyemi',
                meta: 'Dad to Femi, Seedlings',
                image: { art: 'portrait' },
              },
              {
                text: 'Both of ours went through the Oak Room and started Reception reading their names and ready to go.',
                title: 'Gemma and Tom Reid',
                meta: 'Parents since 2019',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Come and see us on a weekday morning.',
            body: 'Visits take about forty minutes, children very welcome. September places are filling now.',
            buttons: [{ text: 'Book a Visit', link: pageLink('visit') }],
          },
        },
      ],
    },
    {
      key: 'rooms',
      title: 'Our Rooms',
      route: '/our-rooms',
      description:
        'The rooms at Little Acorns Nursery in Wolverton: Seedlings for babies, Saplings for toddlers and the Oak Room pre-school, with ratios, the garden and the staff in each.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Our rooms',
            heading: 'Three rooms, each made for the age in it.',
            body: 'Low shelves children can reach, real plants, wooden toys and a door to the garden from every room. Each has its own room leader and a key person for every child.',
            buttons: [
              { text: 'Book a Visit', link: pageLink('visit') },
              { text: 'A Day Here', link: pageLink('day') },
            ],
            image: {
              art: 'leaf',
              alt: 'The Oak Room’s reading corner with cushions, a rug and a basket of books',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Room by room',
            heading: 'Where your child will spend their day',
            body: 'Children move up after a few visits with their key person, when they are ready.',
            items: [
              {
                icon: 'heart',
                title: 'Seedlings',
                text: 'For babies from three months to around eighteen months. Twelve places, a separate sleep room with cots, a milk kitchen, and we follow your baby’s own routine for feeds and naps.',
                image: {
                  art: 'rings',
                  alt: 'Babies on a soft mat with treasure baskets of wooden rings',
                },
              },
              {
                icon: 'leaf',
                title: 'Saplings',
                text: 'For toddlers from eighteen months to three. Twenty-four places, messy play every day, potty training at home’s pace and a covered porch for rainy mornings.',
                image: { art: 'waves', alt: 'Toddlers in waterproofs splashing at the water tray' },
              },
              {
                icon: 'book',
                title: 'Oak Room pre-school',
                text: 'For three to five year olds. Thirty-six places, led by a qualified early years teacher, with phonics, number games, forest school on Fridays and visits to the local primaries.',
                image: {
                  art: 'grid',
                  alt: 'Pre-schoolers building a tower of wooden blocks together',
                },
              },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'Ratios',
            heading: 'Always more adults than the law asks',
            items: [
              { title: '1:3', text: 'In Seedlings, for babies under two' },
              { title: '1:4', text: 'In Saplings for two year olds, where the rules allow 1:5' },
              { title: '1:8', text: 'In the Oak Room, with a qualified teacher' },
              { title: '100%', text: 'Of staff paediatric first aid trained' },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'Outside',
            heading: 'The garden, rain or shine',
            items: [
              {
                image: { art: 'leaf', alt: 'Raised vegetable beds planted by the Oak Room' },
                title: 'Growing beds',
              },
              {
                image: { art: 'blob', alt: 'The mud kitchen under the willow tree' },
                title: 'Mud kitchen',
              },
              {
                image: { art: 'arches', alt: 'A willow tunnel children crawl through' },
                title: 'Willow tunnel',
              },
              {
                image: { art: 'sun', alt: 'Tricycles on the painted track in the sun' },
                title: 'Bike track',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'See the rooms for yourself.',
            body: 'Visits run Monday to Friday at 9:30am and 2pm, while the children are busy playing.',
            buttons: [
              { text: 'Book a Visit', link: pageLink('visit') },
              { text: 'Call 01632 960 381', link: phone },
            ],
            image: {
              art: 'arches',
              alt: 'The front door of the old schoolhouse with its red brick arch',
            },
          },
        },
      ],
    },
    {
      key: 'day',
      title: 'A Day Here',
      route: '/a-day-here',
      description:
        'A day at Little Acorns Nursery from breakfast at 7:30am to home time at 6pm: meals cooked on site, naps, outdoor play, learning through the EYFS and settling in.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'A day here',
            heading: 'Busy mornings, slow lunches, muddy knees.',
            body: 'Every day follows a gentle rhythm, so children know what comes next, with plenty of room for whatever they get excited about.',
            buttons: [
              { text: 'Book a Visit', link: pageLink('visit') },
              { text: 'Our Rooms', link: pageLink('rooms') },
            ],
            image: {
              art: 'stripes',
              alt: 'A row of small wellies and coats on pegs by the garden door',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'The rhythm',
            heading: 'A typical day in the Saplings room',
            body: 'Babies in Seedlings follow their own feeds and naps from home.',
            items: [
              {
                title: 'Breakfast club',
                meta: '7:30am',
                text: 'Porridge, toast or cereal and a chat as friends arrive.',
                points: [],
              },
              {
                title: 'Free play and outdoors',
                meta: '9am',
                text: 'Indoors and out, children choose; the garden is open all morning.',
                points: [],
              },
              {
                title: 'Group time',
                meta: '11am',
                text: 'Songs, a story and a small activity with their key person.',
                points: [],
              },
              {
                title: 'Lunch',
                meta: '11:45am',
                text: 'A hot two-course meal at the table together.',
                points: [],
              },
              {
                title: 'Rest',
                meta: '12:30pm',
                text: 'Sleep or quiet time on cosy beds, for as long as they need.',
                points: [],
              },
              {
                title: 'Afternoon play',
                meta: '2:30pm',
                text: 'Messy play, music, baking or a walk to the park.',
                points: [],
              },
              {
                title: 'Tea and home time',
                meta: '4pm to 6pm',
                text: 'A light tea, then stories until you arrive.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Looking after them',
            heading: 'The things parents ask about first',
            body: 'If your child has a routine at home, we will keep to it.',
            items: [
              {
                icon: 'utensils',
                title: 'Cooked here',
                text: 'Our cook, Sue, makes every meal fresh with a four-week menu. Allergies and diets are catered for, and nothing contains nuts.',
              },
              {
                icon: 'clock',
                title: 'Sleep',
                text: 'Babies sleep in cots, checked every ten minutes. Older children rest after lunch for as long as they need.',
              },
              {
                icon: 'leaf',
                title: 'Outside every day',
                text: 'We go out in all weathers, with waterproofs and wellies kept here for every child.',
              },
              {
                icon: 'graduation',
                title: 'Learning through play',
                text: 'We follow the Early Years Foundation Stage and share your child’s progress each term.',
              },
              {
                icon: 'message',
                title: 'Updates all day',
                text: 'Photos, meals, naps and nappies on the nursery app, and a proper chat at pick-up.',
              },
              {
                icon: 'shield',
                title: 'Safe and sound',
                text: 'Keypad doors, a password for every collection, and no phones in the rooms.',
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Starting',
            heading: 'Settling in, step by step',
            body: 'All free, and arranged around your work.',
            items: [
              {
                title: 'A home visit',
                text: 'Your key person comes to meet your child where they feel safe.',
              },
              {
                title: 'An hour together',
                text: 'You stay in the room while your child explores.',
              },
              {
                title: 'Two hours alone',
                text: 'You pop out for a coffee; we call if they need you.',
              },
              {
                title: 'A morning with lunch',
                text: 'The full routine, then a chat about how it went.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Want to see a morning for yourself?',
            body: 'Visits at 9:30am and 2pm on weekdays.',
            buttons: [{ text: 'Book a Visit', link: pageLink('visit') }],
          },
        },
      ],
    },
    {
      key: 'fees',
      title: 'Fees & Funding',
      route: '/fees-and-funding',
      description:
        'Fees at Little Acorns Nursery, Milton Keynes: day and session rates for 2026 to 2027, the 15 and 30 funded hours, Tax-Free Childcare, deposits and discounts.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Fees & funding, 2026 to 2027',
            heading: 'What childcare costs here, in plain numbers.',
            body: 'Our rates include meals, nappies, wipes and sun cream. Any funded hours you are entitled to come straight off your monthly invoice, and we will help you claim them.',
            buttons: [
              { text: 'Ask About a Place', link: pageLink('visit') },
              { text: 'Email Our Manager', link: email },
            ],
            image: {
              art: 'stack',
              alt: 'A stack of children’s picture books on a low wooden shelf',
            },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Day rates',
            heading: 'Fees from September 2026',
            body: 'Invoiced monthly in advance, the same each month across the year.',
            note: 'Closed for bank holidays and between Christmas and New Year, which are not charged.',
            items: [
              {
                title: 'Full day, under 2s',
                meta: '£82',
                text: '7:30am to 6pm in Seedlings or Saplings.',
                points: ['All meals', 'Nappies and wipes'],
              },
              {
                title: 'Full day, 2 and over',
                meta: '£76',
                text: '7:30am to 6pm in Saplings or the Oak Room.',
                points: ['All meals', 'Forest school Fridays'],
              },
              {
                title: 'Morning or afternoon',
                meta: '£48',
                text: '7:30am to 1pm with lunch, or 1pm to 6pm with tea.',
                points: ['Two sessions a week at least'],
              },
              {
                title: 'Funded day',
                meta: '£7.50',
                text: 'An optional charge for meals, nappies and outings on funded days. Or send a packed lunch.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Funded hours',
            heading: 'Help with the cost',
            body: 'These are the government’s schemes in England. We take every one of them, and can stretch funded hours across 51 weeks.',
            items: [
              {
                icon: 'check',
                title: '15 hours for every 3 and 4 year old',
                text: 'From the term after their third birthday, whatever you earn.',
              },
              {
                icon: 'briefcase',
                title: '30 hours for working parents',
                text: 'From nine months old, if you each earn at least sixteen hours a week at the minimum wage. Reconfirm your code every three months.',
              },
              {
                icon: 'heart',
                title: '15 hours for some 2 year olds',
                text: 'If you receive certain benefits or support. Milton Keynes Council can check for you.',
              },
              {
                icon: 'star',
                title: 'Tax-Free Childcare',
                text: 'The government adds £2 for every £8 you pay in, up to £2,000 a year per child. Use it for the rest of your bill.',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Questions',
            heading: 'Money questions, answered',
            items: [
              {
                title: 'Is there a deposit?',
                text: 'A £100 deposit holds your place, returned on your last invoice. There is no registration fee.',
              },
              {
                title: 'Do you give a sibling discount?',
                text: 'Yes, 10% off the older child’s fees while both are with us.',
              },
              {
                title: 'Do I pay when we are on holiday?',
                text: 'Yes, fees are spread evenly across the year, so the monthly amount never changes. Bank holidays and our Christmas closure are never charged.',
              },
              {
                title: 'How much notice do I give?',
                text: 'One calendar month, in writing, to change days or leave.',
              },
              {
                title: 'Do you take childcare vouchers?',
                text: 'Yes, from every major scheme, as well as Tax-Free Childcare and Universal Credit childcare costs.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Not sure what you are entitled to?',
            body: 'Our manager, Priya, will work out your monthly cost with you, funding and all.',
            buttons: [{ text: 'Call 01632 960 381', link: phone }],
          },
        },
      ],
    },
    {
      key: 'visit',
      title: 'Visit',
      route: '/visit',
      description:
        'Book a visit to Little Acorns Nursery, The Old Schoolhouse, 14 Church Street, Wolverton, Milton Keynes MK12 5JN. Visits on weekdays at 9:30am and 2pm.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Visit us',
            heading: 'Come and play for an hour.',
            body: 'Bring your little one, have a look round every room, meet the team and ask us anything. No forms, no pressure.',
            buttons: [
              { text: 'Email to Book', link: email },
              { text: 'Get Directions', link: map },
            ],
            image: {
              art: 'arches',
              alt: 'The old schoolhouse on Church Street, with its arched windows and a garden gate',
            },
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Book a visit',
            heading: 'Pick a morning or afternoon',
            body: 'We will reply within one working day to confirm, and add you to our waiting list if you like.',
            items: [
              {
                icon: 'map',
                title: 'Address',
                text: 'The Old Schoolhouse, 14 Church Street, Wolverton MK12 5JN',
              },
              { icon: 'clock', title: 'Open', text: 'Monday to Friday, 7:30am to 6pm' },
              { icon: 'phone', title: 'Phone', text: '01632 960 381' },
              { icon: 'mail', title: 'Email', text: 'hello@littleacornsnursery.co.uk' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Jess Carter' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Child’s age', meta: 'text', text: 'Say, 14 months' },
              { title: 'Preferred visit', meta: 'select', text: 'Weekday 9:30am or 2pm' },
              { title: 'Days you might need', meta: 'textarea', text: 'Which days, and from when' },
            ],
            buttons: [{ text: 'Request a Visit' }],
          },
        },
        {
          variant: 'team.circles',
          content: {
            eyebrow: 'Who you will meet',
            heading: 'The team that runs the rooms',
            body: 'Our staff stay: most have been with us more than five years.',
            items: [
              { title: 'Priya Lakhani', meta: 'Nursery manager', image: { art: 'portrait' } },
              { title: 'Kerry Walsh', meta: 'Saplings room leader', image: { art: 'portrait' } },
              {
                title: 'Daniel Osei',
                meta: 'Early years teacher, Oak Room',
                image: { art: 'portrait' },
              },
              { title: 'Sue Bramley', meta: 'Cook', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Good to know',
            heading: 'Before your visit',
            items: [
              {
                title: 'Where do I park?',
                text: 'Two drop-off bays at the front, and free parking at Wolverton Library next door.',
              },
              {
                title: 'Is there a waiting list?',
                text: 'For babies, often six months. Add your name as soon as you know your dates.',
              },
              {
                title: 'What is your Ofsted rating?',
                text: 'Outstanding, at our last inspection in March 2024. We will show you the report.',
              },
              {
                title: 'Can we start mid-year?',
                text: 'Yes, whenever a place is free. Funded hours start the term after the birthday.',
              },
              {
                title: 'Do you take children with SEND?',
                text: 'Yes. Our SENCo works with you and your health visitor from the first visit.',
              },
              {
                title: 'What should we bring?',
                text: 'Spare clothes, a comforter if they have one, and that is all. We supply the rest.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Rather just talk it through?',
            body: 'Call Priya on 01632 960 381, weekdays from 8am to 5pm.',
            buttons: [
              { text: 'Call the Nursery', link: phone },
              { text: 'Email Us', link: email },
            ],
          },
        },
      ],
    },
  ],
};
