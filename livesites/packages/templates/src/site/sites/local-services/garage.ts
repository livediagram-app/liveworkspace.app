// An independent garage and MOT centre (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const call = { kind: 'url' as const, url: 'tel:01632960571' };
const email = { kind: 'email' as const, email: 'workshop@tycochmotors.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Hafod%20Swansea%20SA1',
};

export const GARAGE_SITE: SiteTemplate = {
  id: 'garage',
  name: 'Tŷ Coch Motors',
  label: 'Garage and MOT centre',
  blurb:
    'An independent garage with MOTs, servicing and repairs, a fixed price list, what the MOT checks and online booking.',
  category: 'Local Services',
  keywords: [
    'garage',
    'mot',
    'mot centre',
    'car service',
    'mechanic',
    'car repairs',
    'tyres',
    'brakes',
    'motor engineer',
  ],
  theme: templateTheme({
    type: themeType('space-grotesk', 'inter', 700, 1.33, {
      headingTracking: -0.03,
      baseSize: 17,
    }),
    palette: {
      background: '#e8ebee',
      surface: '#f8f9fa',
      text: '#14181c',
      muted: '#4b545d',
      accent: '#c4281f',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#121518',
      surface: '#1c2024',
      text: '#eef0f2',
      muted: '#a6aeb6',
      accent: '#f2584c',
      'accent-ink': '#170806',
    },
    shape: 'soft',
    motion: 'lively',
  }),
  look: 'Workshop Red',
  description:
    'Tŷ Coch Motors is an independent garage and DVSA approved MOT centre in Hafod, Swansea: MOTs from £39, servicing, diagnostics, brakes, clutches and tyres at fixed prices.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Tŷ Coch Motors',
      buttons: [{ text: 'Book an MOT', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.card',
    content: {
      brand: 'Tŷ Coch Motors',
      body: 'An independent garage and MOT centre in Hafod, Swansea, run by the Rees family since 1994. Siaradwn Gymraeg.',
      note: '© 2026 Tŷ Coch Motors Ltd · DVSA MOT test station V14 2287 · VAT no. 512 8840 17',
      items: [
        { title: 'Workshop', text: 'Unit 7, Cwm Road, Hafod\nSwansea SA1 2AY' },
        {
          title: 'Open',
          text: 'Monday to Friday 8am to 5:30pm\nSaturday 8am to 12:30pm',
        },
        { title: 'Reception', text: '01632 960 571\nworkshop@tycochmotors.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Independent garage and MOT centre in Swansea. MOTs from £39, servicing from £129, diagnostics, brakes, clutches and tyres at fixed prices. Book online or call.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Independent garage and MOT centre, Swansea',
            heading: 'MOTs, servicing and honest repairs.',
            body: 'Four ramps, five technicians and a DVSA approved MOT bay in Hafod. We ring before we fix anything, we show you the old parts, and we never charge for work you did not say yes to.',
            buttons: [
              { text: 'Book an MOT', link: pageLink('book') },
              { text: 'See Our Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'stripes',
              alt: 'A silver hatchback raised on a ramp in the Tŷ Coch workshop, red and white floor markings beneath',
            },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Most booked',
            heading: 'Fixed prices, VAT included',
            body: 'For most cars and small vans. Bigger engines and vans over 3 tonnes are priced on the phone.',
            items: [
              {
                title: 'MOT',
                meta: '£39',
                text: 'Class 4 test for cars and small vans.',
                points: ['Free retest within 10 working days', 'Done while you wait'],
                button: { text: 'Book an MOT', link: pageLink('book') },
              },
              {
                title: 'Full service and MOT',
                meta: '£229',
                text: 'Our most booked: a year’s service and the test, on one visit.',
                points: [
                  'Engine oil, oil filter, air filter and pollen filter',
                  'Brakes, steering and suspension checked',
                  'Stamped in your service book or the maker’s online record',
                  'Courtesy car or a lift into town',
                ],
                button: { text: 'Book a Service', link: pageLink('book') },
              },
              {
                title: 'Interim service',
                meta: '£129',
                text: 'Every six months or 6,000 miles.',
                points: ['Oil and filter', '32 checks with a written report'],
                button: { text: 'Book a Service', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'In the workshop',
            heading: 'Most of what a car needs, under one roof',
            body: 'Any make, petrol, diesel, hybrid or electric. We keep your warranty valid.',
            items: [
              {
                icon: 'check',
                title: 'MOT testing',
                text: 'Our own DVSA bay, so tests are booked, not squeezed in.',
              },
              {
                icon: 'wrench',
                title: 'Servicing',
                text: 'To the maker’s schedule, with their parts or equal quality.',
              },
              {
                icon: 'zap',
                title: 'Diagnostics',
                text: 'Warning lights read and explained, from £45 for half an hour.',
              },
              {
                icon: 'shield',
                title: 'Brakes and suspension',
                text: 'Pads, discs, springs and shocks, priced before we start.',
              },
              {
                icon: 'car',
                title: 'Clutches and gearboxes',
                text: 'Clutch kits, flywheels and timing belts, usually in a day.',
              },
              {
                icon: 'clock',
                title: 'Tyres and tracking',
                text: 'Budget to premium tyres, fitted and balanced, and laser alignment.',
              },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Approved',
            heading: 'Checked by people who check garages',
            items: [
              { title: 'DVSA approved MOT centre' },
              { title: 'Good Garage Scheme' },
              { title: 'The Motor Ombudsman' },
              { title: 'IMI qualified technicians' },
              { title: 'EV and hybrid trained' },
              { title: 'Siaradwn Gymraeg' },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Reviews',
            heading: '4.8 from 930 drivers',
            items: [
              {
                text: 'Another garage quoted £900 for a clutch. Huw found a £60 cable instead.',
                title: 'Gareth Morgan',
                meta: 'Ford Focus, Sketty',
                image: { art: 'portrait' },
              },
              {
                text: 'They sent me a photo of the worn pads before they changed them. That is all I want from a garage.',
                title: 'Sian Jenkins',
                meta: 'Toyota Yaris, Mumbles',
                image: { art: 'portrait' },
              },
              {
                text: 'MOT done while I had a coffee across the road, and an advisory explained properly instead of a scare story.',
                title: 'Ade Okonjo',
                meta: 'VW Golf, Uplands',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Find us',
            heading: 'Five minutes from the city centre',
            body: 'Off Neath Road in Hafod, by the old copperworks. Park on our forecourt, and if you are leaving the car we will run you into town or to the station.',
            image: {
              art: 'grid',
              alt: 'The Tŷ Coch Motors workshop front with its red roller doors open and four ramps inside',
            },
            items: [
              { icon: 'map', title: 'Workshop', text: 'Unit 7, Cwm Road, Hafod, Swansea SA1 2AY' },
              {
                icon: 'clock',
                title: 'Open',
                text: 'Mon to Fri 8am to 5:30pm · Sat 8am to 12:30pm',
              },
              { icon: 'phone', title: 'Reception', text: '01632 960 571' },
            ],
            fields: [],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'MOT due? Book it in two minutes.',
            body: 'You can have an MOT up to a month before it runs out and keep the same renewal date.',
            buttons: [
              { text: 'Book an MOT', link: pageLink('book') },
              { text: 'Call 01632 960 571', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'servicing',
      title: 'Servicing & Repairs',
      route: '/servicing-repairs',
      description:
        'Car servicing, diagnostics, brakes, clutches, timing belts, exhausts, tyres and air conditioning at Tŷ Coch Motors in Swansea. Any make, warranty safe.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Servicing and repairs',
            heading: 'We ring first. Always.',
            body: 'If we find something while your car is in, we call you, explain it in plain words, send a photo and give you a price. Nothing extra is done until you say yes.',
            buttons: [
              { text: 'Book a Service', link: pageLink('book') },
              { text: 'See Our Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'rings',
              alt: 'A wheel off on the ramp, showing a new brake disc and red caliper',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'The main jobs',
            heading: 'What keeps the ramps busy',
            body: 'Our technicians are IMI qualified and trained on hybrids and electric cars.',
            items: [
              {
                icon: 'wrench',
                title: 'Servicing, warranty safe',
                text: 'We follow your car maker’s schedule and use their parts or parts of matching quality, so your warranty stays valid by law. Your service is stamped in the book or added to the maker’s online record the same day.',
                image: {
                  art: 'stack',
                  alt: 'New oil, air and pollen filters laid out on the bench before a full service',
                },
              },
              {
                icon: 'zap',
                title: 'Diagnostics',
                text: 'An engine light, an odd noise or a car that will not start. We read the fault codes, then test properly, because a code says where to look, not what to replace. Half an hour of diagnosis is £45.',
                image: {
                  art: 'grid',
                  alt: 'A diagnostic tablet plugged in under a dashboard, a live engine reading on screen',
                },
              },
              {
                icon: 'shield',
                title: 'Brakes, steering and suspension',
                text: 'Pads, discs, calipers, brake fluid, springs, shocks and track rod ends. We measure what is left on your pads and tell you honestly if they have another six months in them.',
                image: {
                  art: 'arches',
                  alt: 'A worn brake disc beside a new one on the workshop bench',
                },
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Also',
            heading: 'The other repairs we do every week',
            body: 'Book online, or ring for a price first.',
            items: [
              {
                icon: 'car',
                title: 'Clutches and timing belts',
                text: 'Usually done in a day, with a courtesy car while it is in.',
              },
              {
                icon: 'clock',
                title: 'Tyres, tracking and balancing',
                text: 'Same-day fitting on most sizes, and laser four-wheel alignment.',
              },
              {
                icon: 'leaf',
                title: 'Air conditioning',
                text: 'Re-gas and leak test from £69, for R134a and R1234yf systems.',
              },
              {
                icon: 'zap',
                title: 'Batteries and electrics',
                text: 'Tested free, replaced from stock, and stop-start batteries coded in.',
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Questions',
            heading: 'Leaving your car with us',
            items: [
              {
                title: 'Can I have a courtesy car?',
                text: 'We have two, free for a full service or a bigger repair. Book one when you book the job.',
              },
              {
                title: 'When will it be ready?',
                text: 'Drop it off by 8:30am and most services are done by 4pm. We text you when it is ready.',
              },
              {
                title: 'Do you do electric cars?',
                text: 'Yes. Two of our technicians hold IMI Level 3 for hybrid and electric vehicles.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'A warning light just came on?',
            body: 'Ring us and describe it. We will tell you if it is safe to drive in.',
            buttons: [{ text: 'Call 01632 960 571', link: call }],
          },
        },
      ],
    },
    {
      key: 'mot',
      title: 'MOT',
      route: '/mot',
      description:
        'MOT tests at Tŷ Coch Motors, a DVSA approved test centre in Swansea. £39, done while you wait, with a free retest within 10 working days.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'MOT',
            heading: 'Class 4 MOTs for £39, while you wait.',
            body: 'The legal fee is up to £54.85. Ours is £39, the test takes about forty-five minutes, and you are welcome to watch from the viewing window.',
            buttons: [
              { text: 'Book an MOT', link: pageLink('book') },
              { text: 'Call 01632 960 571', link: call },
            ],
            image: {
              art: 'stripes',
              alt: 'The MOT bay at Tŷ Coch Motors, a car on the brake rollers under bright lights',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'On the day',
            heading: 'How your MOT goes',
            body: 'Our testers are DVSA certified and the bay is inspected every year.',
            items: [
              {
                title: 'Drop off',
                text: 'Arrive five minutes early with the car. No paperwork needed.',
              },
              {
                title: 'The test',
                text: 'Lights, brakes, steering, tyres, seatbelts, emissions and more.',
              },
              {
                title: 'Results',
                text: 'Your tester talks you through any advisories, in plain words.',
              },
              {
                title: 'Certificate',
                text: 'Recorded with DVSA straight away. No paper needed to drive.',
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'If it fails',
            heading: 'A fail is a list, not a bill.',
            body: 'If your car fails, we give you the list and a price for each repair, and you choose who fixes it. Leave it with us and the retest is free within 10 working days. Take it elsewhere and bring it back within one working day, and many items are retested free too.\n\nWe will never fail a car to win the repair. Our test results are audited by DVSA, and we are glad they are.',
            buttons: [{ text: 'See Repair Prices', link: pageLink('prices') }],
            image: {
              art: 'peaks',
              alt: 'An MOT tester checking a car’s headlamp aim with a beam setter',
            },
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'MOT questions',
            heading: 'What drivers ask us',
            body: 'For anything else about MOTs, ring reception.',
            buttons: [{ text: 'Email the Workshop', link: email }],
            items: [
              {
                title: 'How early can I have my MOT?',
                text: 'Up to a month, less a day, before it expires, and you keep the same renewal date.',
              },
              {
                title: 'Can I drive with an expired MOT?',
                text: 'Only to a booked MOT or to a repair for a defect found in one. Otherwise it can be a £1,000 fine.',
              },
              {
                title: 'What is an advisory?',
                text: 'Something that passed but is wearing, like a tyre near the limit. We tell you roughly how long it has left.',
              },
              {
                title: 'Do you test motorbikes or big vans?',
                text: 'No, only class 4: cars, taxis and vans up to 3,000 kg.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Book your MOT today',
            body: 'Pick a time online, and get a reminder text a month before next year’s is due.',
            buttons: [{ text: 'Book an MOT', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'prices',
      title: 'Prices',
      route: '/prices',
      description:
        'Tŷ Coch Motors prices in Swansea: MOT £39, interim service £129, full service £199, major service £299, labour at £68 an hour and fixed prices for common repairs.',
      sections: [
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Servicing prices',
            heading: 'Three services, one price each',
            body: 'For cars with engines up to 2.0 litres. Bigger engines and vans add £20 to £40, and we tell you when you book.',
            note: 'Add an MOT to any service for £30 instead of £39. Synthetic oils to your maker’s specification included.',
            items: [
              {
                title: 'Interim',
                meta: '£129',
                text: 'Every six months or 6,000 miles.',
                points: ['Oil and oil filter', 'Fluids topped up', '32 point check'],
                button: { text: 'Book Interim', link: pageLink('book') },
              },
              {
                title: 'Full',
                meta: '£199',
                text: 'Once a year or 12,000 miles.',
                points: [
                  'Everything in Interim',
                  'Air and pollen filters',
                  '64 point check',
                  'Service book stamped',
                ],
                button: { text: 'Book Full', link: pageLink('book') },
              },
              {
                title: 'Major',
                meta: '£299',
                text: 'Every two years or 24,000 miles.',
                points: [
                  'Everything in Full',
                  'Fuel filter and spark plugs',
                  'Brake fluid changed',
                ],
                button: { text: 'Book Major', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Common repairs',
            heading: 'Typical prices, fitted',
            body: 'For a typical family hatchback such as a Fiesta, Corsa or Golf, including parts, labour and VAT.',
            note: 'Your car may differ. We confirm the price on the phone before any work starts.',
            items: [
              {
                title: 'Front brake pads',
                meta: 'from £110',
                text: 'Pads fitted and brakes tested.',
              },
              {
                title: 'Front discs and pads',
                meta: 'from £220',
                text: 'Both discs and a set of pads.',
              },
              { title: 'Clutch kit', meta: 'from £520', text: 'Clutch, cover and bearing.' },
              {
                title: 'Timing belt and water pump',
                meta: 'from £380',
                text: 'At the maker’s interval.',
              },
              { title: 'Air con re-gas', meta: '£69', text: 'With a leak and performance test.' },
              {
                title: 'Four-wheel alignment',
                meta: '£59',
                text: 'Laser tracking, printout included.',
              },
              {
                title: 'Battery',
                meta: 'from £95',
                text: 'Fitted, tested and coded where needed.',
              },
              { title: 'Diagnostics', meta: '£45', text: 'First half hour, then labour rate.' },
            ],
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'Labour',
            heading: 'Huw Rees, workshop owner',
            body: 'Our labour rate is £68 an hour, about a third less than a main dealer. We charge by the maker’s published repair times, so a slow day for us is never a dearer day for you.',
            buttons: [{ text: 'Ask for a Price', link: call }],
            image: {
              art: 'portrait',
              alt: 'Huw Rees, who runs the workshop his father opened in 1994',
            },
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Paying',
            heading: 'Money questions',
            items: [
              {
                title: 'How can I pay?',
                text: 'Card, contactless or bank transfer when you collect. We do not take cheques.',
              },
              {
                title: 'Can I bring my own parts?',
                text: 'We can fit them, but we cannot guarantee parts we did not supply, only our labour.',
              },
              {
                title: 'Is there a guarantee?',
                text: 'Twelve months or 12,000 miles on parts and labour, whichever comes first.',
              },
              {
                title: 'Will the price change?',
                text: 'Not without a phone call. If we find more, we price it and wait for your yes.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Want an exact price?',
            body: 'Tell us your registration and what needs doing, and we will quote the same day.',
            buttons: [
              { text: 'Book Online', link: pageLink('book') },
              { text: 'Call 01632 960 571', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book',
      route: '/book',
      description:
        'Book an MOT, a service or a repair at Tŷ Coch Motors in Swansea. Choose a day, tell us your registration, and we will confirm by text.',
      sections: [
        {
          variant: 'contact.picture',
          content: {
            eyebrow: 'Book',
            heading: 'Book your car in',
            body: 'Choose a day and tell us your registration. We confirm by text within two working hours, and the day before we send a reminder.',
            note: 'We only use your details to book and remind you. We never share them.',
            image: {
              art: 'peaks',
              alt: 'A row of customer cars waiting on the forecourt on a bright morning',
            },
            items: [
              { icon: 'phone', title: 'Reception', text: '01632 960 571' },
              { icon: 'clock', title: 'Drop off', text: 'From 8am, Monday to Saturday' },
              { icon: 'map', title: 'Workshop', text: 'Unit 7, Cwm Road, Hafod SA1 2AY' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Rhian Evans' },
              { title: 'Mobile', meta: 'text', text: '07700 900 735' },
              { title: 'Registration', meta: 'text', text: 'CU19 ABC' },
              { title: 'What do you need?', meta: 'text', text: 'MOT and full service' },
              { title: 'Preferred day', meta: 'text', text: 'Tuesday 12 January' },
              {
                title: 'Anything we should know?',
                meta: 'textarea',
                text: 'Noises, warning lights, or if you need a courtesy car',
              },
            ],
            buttons: [{ text: 'Request a Booking' }],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Before you come',
            heading: 'Dropping off and collecting',
            items: [
              {
                title: 'Can I wait for my car?',
                text: 'For an MOT, an interim service or tyres, yes. There is a waiting room with coffee and Wi-Fi.',
              },
              {
                title: 'What if I need to cancel?',
                text: 'Ring us any time before the day. There is no charge, we just ask for notice.',
              },
              {
                title: 'Can I drop my keys off early?',
                text: 'Yes. Our key box by the office door is checked at 8am. Put your name and registration on the envelope.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Broken down nearby?',
            body: 'Ring us. We can often arrange a recovery truck and fit you in the same day.',
            buttons: [{ text: 'Call 01632 960 571', link: call }],
          },
        },
      ],
    },
  ],
};
