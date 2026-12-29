// A personal site and CV (docs/specs/030-site/section-library.md "Site templates").
import { pageLink, type SiteTemplate } from '../../site-template';

const rowan = { kind: 'email' as const, email: 'hello@rowanhale.design' };

export const PERSONAL_SITE: SiteTemplate = {
  id: 'personal',
  name: 'Rowan Hale',
  label: 'Personal site or CV',
  blurb: 'A personal site with selected work, a CV and a way to hire you.',
  category: 'Personal',
  keywords: ['personal website', 'portfolio', 'cv', 'about me', 'freelancer', 'homepage'],
  theme: 'night',
  description:
    'Rowan Hale is a freelance product designer in Bristol, building calm software for complicated jobs in health, energy and public services.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Rowan Hale',
      buttons: [{ text: 'Get in Touch', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'Rowan Hale',
      body: 'Product designer in Bristol.',
      note: '© 2026 Rowan Hale · Designed and written in Bristol',
      items: [
        { title: 'Say Hello', text: 'hello@rowanhale.design' },
        { title: 'Elsewhere', text: 'Sketchbook\nNewsletter' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Rowan Hale, freelance product designer in Bristol. Ten years building software for nurses, engineers and council teams. Available from March 2027.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Product designer, Bristol',
            heading: 'I design calm software for complicated jobs.',
            body: 'For ten years I have worked with nurses, engineers and council teams on the tools they use all day. I make hard things feel obvious, then I test them with the people who will use them.',
            buttons: [
              { text: 'See My Work', link: pageLink('work') },
              { text: 'Read My CV', link: pageLink('cv') },
            ],
            image: { art: 'portrait', alt: 'Rowan at a desk covered in sketches' },
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'Selected work',
            heading: 'Recent projects',
            body: 'Four projects from the last three years.',
            items: [
              {
                title: 'Ward Handover',
                meta: '2026 · Health',
                text: 'A shift handover tool for NHS ward nurses, now used on 140 wards.',
                image: { art: 'grid' },
                link: pageLink('work'),
              },
              {
                title: 'Gridline',
                meta: '2025 · Energy',
                text: 'Fault reporting for engineers on the electricity network, designed for gloves and rain.',
                image: { art: 'stripes' },
                link: pageLink('work'),
              },
              {
                title: 'Report It, Rebuilt',
                meta: '2024 · Public sector',
                text: 'A council’s repair requests, from the resident’s form to the crew’s van.',
                image: { art: 'peaks' },
                link: pageLink('work'),
              },
              {
                title: 'Tidy',
                meta: '2023 · Side project',
                text: 'A tiny app for sharing chores in a house of six. 40,000 downloads.',
                image: { art: 'blob' },
                link: pageLink('work'),
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'I have worked with',
            items: [
              { title: 'Severn Health Trust' },
              { title: 'Westgrid Energy' },
              { title: 'Avonside Council' },
              { title: 'Brightwell Labs' },
              { title: 'Fenwick & Ross' },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Kind words',
            heading: 'From people I have worked with',
            items: [
              {
                text: 'Rowan spent a week on night shifts with us before drawing a single screen. It shows.',
                title: 'Grace Adebayo',
                meta: 'Ward sister, Severn Health Trust',
                image: { art: 'portrait' },
              },
              {
                text: 'The clearest designer I have worked with, in the work and in the room.',
                title: 'Liam Carver',
                meta: 'Head of product, Westgrid Energy',
                image: { art: 'portrait' },
              },
              {
                text: 'Our call volume dropped by a third in the month the new form went live.',
                title: 'Sunita Rao',
                meta: 'Digital lead, Avonside Council',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Free from March 2027.',
            body: 'I take on two projects at a time. If yours involves people doing difficult work, I would love to hear about it.',
            buttons: [
              { text: 'Get in Touch', link: pageLink('contact') },
              { text: 'Read My CV', link: pageLink('cv') },
            ],
          },
        },
      ],
    },
    {
      key: 'work',
      title: 'Work',
      route: '/work',
      description:
        'Selected product design work by Rowan Hale: NHS ward handover, field tools for energy engineers, council services and side projects.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Work',
            heading: 'Software for people who are busy doing something else.',
            body: 'Nurses between patients, engineers up a pole, a resident with a broken streetlight. My work is to get out of their way.',
            buttons: [
              { text: 'Get in Touch', link: pageLink('contact') },
              { text: 'Read My CV', link: pageLink('cv') },
            ],
            image: { art: 'rings', alt: 'Sketches of phone screens pinned to a wall' },
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Case studies',
            heading: 'Three projects in depth',
            body: 'What the problem was, what I did, and what changed.',
            items: [
              {
                title: 'Ward Handover',
                meta: '2026 · Severn Health Trust',
                text: 'Paper handover sheets took forty minutes a shift. The new tool takes twelve, and nothing gets lost between nights and days. I led research and design over nine months.',
                image: { art: 'grid' },
              },
              {
                title: 'Gridline',
                meta: '2025 · Westgrid Energy',
                text: 'Engineers reported faults by phone, often from a cherry picker in the rain. Gridline works with gloves on and without signal, and has cut repeat visits by a fifth.',
                image: { art: 'stripes' },
              },
              {
                title: 'Report It, Rebuilt',
                meta: '2024 · Avonside Council',
                text: 'Twelve forms became one, and residents now see when their pothole is booked in. Calls to the contact centre fell by a third.',
                image: { art: 'peaks' },
              },
            ],
          },
        },
        {
          variant: 'gallery.grid',
          content: {
            eyebrow: 'Process',
            heading: 'From the sketchbook',
            items: [
              {
                image: { art: 'grid', alt: 'Paper prototypes on a ward desk' },
                title: 'Paper prototypes on the ward',
              },
              {
                image: { art: 'stack', alt: 'A stack of sketchbooks' },
                title: 'A year of sketchbooks',
              },
              {
                image: { art: 'waves', alt: 'A wireframe flow pinned up' },
                title: 'The repair journey',
              },
              {
                image: { art: 'sun', alt: 'A workshop with engineers' },
                title: 'Workshop with engineers',
              },
              {
                image: { art: 'blob', alt: 'Colour studies for a dark mode' },
                title: 'Night-shift colours',
              },
              { image: { art: 'rings', alt: 'Icon sketches' }, title: 'Icons for gloved hands' },
            ],
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'More',
            heading: 'Smaller projects',
            body: 'Workshops, audits and things I made for fun.',
            items: [
              {
                title: 'Tidy',
                meta: '2023 · Side project',
                text: 'A chore-sharing app for shared houses.',
              },
              {
                title: 'Accessibility audit',
                meta: '2023 · Brightwell Labs',
                text: 'Forty screens, one report, every fix shipped in a month.',
              },
              {
                title: 'Design system',
                meta: '2022 · Fenwick & Ross',
                text: 'Components and guidance for a team of fifteen.',
              },
              {
                title: 'Bus stop timetables',
                meta: '2021 · Personal',
                text: 'Redrawn for Bristol’s routes, printed and pinned up by neighbours.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Want the longer version?',
            body: 'I am happy to walk you through any of these on a call, with the messy parts left in.',
            buttons: [{ text: 'Get in Touch', link: pageLink('contact') }],
          },
        },
      ],
    },
    {
      key: 'cv',
      title: 'CV',
      route: '/cv',
      description:
        'The CV of Rowan Hale, product designer: experience at Severn Health Trust, Westgrid Energy and Brightwell Labs, skills, education and talks.',
      sections: [
        {
          variant: 'text.split',
          content: {
            eyebrow: 'CV',
            heading: 'Ten years building for people at work.',
            body: 'I am a product designer who runs the research as well as the design. I have led design on health, energy and public sector services, run teams of up to six, and shipped native apps, web services and one physical kiosk.\n\nI work best embedded with a team for three to nine months.',
            buttons: [{ text: 'Ask for a PDF', link: rowan }],
            image: { art: 'portrait', alt: 'Rowan Hale' },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Experience',
            heading: 'Where I have worked',
            body: 'Freelance since 2023, before that in-house.',
            items: [
              {
                title: 'Freelance product designer',
                meta: '2023 to now · Bristol',
                text: 'Research and design for health, energy and council clients, two at a time.',
              },
              {
                title: 'Lead product designer, Brightwell Labs',
                meta: '2020 to 2023',
                text: 'Led a design team of six building tools for field engineers.',
              },
              {
                title: 'Senior designer, Severn Health Trust',
                meta: '2018 to 2020',
                text: 'The trust’s first in-house designer, on patient-facing services.',
              },
              {
                title: 'Interaction designer, Fenwick & Ross',
                meta: '2016 to 2018',
                text: 'Websites and apps for charities and housing associations.',
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Skills',
            heading: 'What I bring',
            body: 'The parts of the job I am best at, and enjoy most.',
            items: [
              {
                icon: 'users',
                title: 'Research',
                text: 'Interviews, shadowing, diary studies and usability testing, in the field.',
              },
              {
                icon: 'pen',
                title: 'Interaction design',
                text: 'Flows, prototypes and the detail of every state and error.',
              },
              {
                icon: 'layers',
                title: 'Design systems',
                text: 'Components and guidance that teams actually use.',
              },
              {
                icon: 'check',
                title: 'Accessibility',
                text: 'WCAG 2.2 AA as a starting point, tested with disabled users.',
              },
            ],
          },
        },
        {
          variant: 'text.prose',
          content: {
            eyebrow: 'Education and talks',
            heading: 'Learning and teaching',
            body: 'BA (Hons) Graphic Communication, 2016, with a year in industry at a Bristol print studio.\n\nI have spoken at design festivals in Bristol, Cardiff and Leeds, and I mentor two junior designers each year through a local scheme.',
            buttons: [],
            image: { art: 'stack', alt: 'Notebooks from talks' },
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Hiring for something longer?',
            body: 'I consider permanent roles for the right team. Tell me about yours.',
            buttons: [
              { text: 'Email Me', link: rowan },
              { text: 'See My Work', link: pageLink('work') },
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
        'Hire Rowan Hale, freelance product designer in Bristol: day rate, project sprints and retainers. Available from March 2027.',
      sections: [
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Contact',
            heading: 'Tell me about the work.',
            body: 'Who it is for, what is hard about it and roughly when. I reply to every message within two working days.',
            items: [
              { icon: 'mail', title: 'Email', text: 'hello@rowanhale.design' },
              { icon: 'map', title: 'Based in', text: 'Bristol, and happy to travel' },
              { icon: 'calendar', title: 'Available', text: 'From March 2027' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Sam Okafor' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              {
                title: 'About the project',
                meta: 'textarea',
                text: 'Who it is for and what is hard about it',
              },
            ],
            buttons: [{ text: 'Send Message' }],
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Ways to work together',
            heading: 'Rates',
            body: 'Prices exclude VAT. Charities and public bodies get ten per cent off.',
            items: [
              {
                title: 'Day Rate',
                meta: '£650',
                text: 'A day, for audits, workshops and short pieces of work.',
              },
              {
                title: 'Design Sprint',
                meta: '£5,800',
                text: 'Two weeks from a question to a tested prototype.',
              },
              {
                title: 'Embedded',
                meta: '£9,500',
                text: 'A month, four days a week inside your team, for three months or more.',
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'Before you write',
            items: [
              {
                title: 'Do you work remotely?',
                text: 'Mostly, with a day a week on site where the work happens. Research is always in person.',
              },
              {
                title: 'Do you write code?',
                text: 'Enough to prototype and to talk well with engineers. I do not ship production code.',
              },
              {
                title: 'Will you sign an NDA?',
                text: 'Yes, before we talk about anything confidential.',
              },
            ],
          },
        },
      ],
    },
  ],
};
