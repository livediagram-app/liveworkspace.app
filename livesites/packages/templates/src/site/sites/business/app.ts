// A plant-care phone app (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const appStore = {
  kind: 'url' as const,
  url: 'https://apps.apple.com/gb/search?term=pocket%20garden',
};
const googlePlay = {
  kind: 'url' as const,
  url: 'https://play.google.com/store/search?q=pocket%20garden&c=apps',
};
const support = { kind: 'email' as const, email: 'help@pocketgarden.co.uk' };

export const APP_SITE: SiteTemplate = {
  id: 'app',
  name: 'Pocket Garden',
  label: 'Phone app',
  blurb:
    'A phone app’s site with store buttons, its features, free and paid plans, and a help centre with answers and support.',
  category: 'Business',
  keywords: ['app', 'mobile app', 'app landing page', 'ios', 'android', 'download', 'plants'],
  theme: templateTheme({
    type: themeType('outfit', 'plus-jakarta-sans', 700, 1.333, {
      headingTracking: -0.03,
      baseSize: 17,
    }),
    palette: {
      background: '#f4fbea',
      surface: '#e1f2cc',
      text: '#15290f',
      muted: '#465f3f',
      accent: '#2e7a12',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#0f1a0c',
      surface: '#192915',
      text: '#eaf5e0',
      muted: '#a9c29b',
      accent: '#8fdc5a',
      'accent-ink': '#0f1a0c',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Fresh Leaf',
  description:
    'Pocket Garden is the plant-care app that tells you when to water, feed and repot every plant you own, identifies plants from a photo and spots problems early. Free on iPhone and Android.',
  header: {
    variant: 'header.bar',
    content: {
      brand: 'Pocket Garden',
      buttons: [{ text: 'Get the App', link: appStore }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'Pocket Garden',
      body: 'Grown in a Bristol flat full of slightly overwatered plants.',
      note: '© 2026 Pocket Garden Ltd · 12 Gloucester Road, Bristol BS7 8AE · Privacy · Terms',
      items: [
        { title: 'App Store', text: 'iPhone and iPad' },
        { title: 'Google Play', text: 'Android phones' },
        { title: 'Help', text: 'help@pocketgarden.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Pocket Garden reminds you when to water, feed and repot each houseplant, names any plant from a photo and spots pests and problems early. Free for iPhone and Android.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'The plant-care app',
            heading: 'Keep every plant alive, even the fussy fern.',
            body: 'Snap a photo and Pocket Garden names your plant, learns your windows and tells you exactly when it needs water, food or a bigger pot. Free to download, no account needed.',
            buttons: [
              { text: 'Download on the App Store', link: appStore },
              { text: 'Get It on Google Play', link: googlePlay },
            ],
            image: {
              art: 'leaf',
              alt: 'A phone showing the app’s watering schedule beside a monstera on a windowsill',
            },
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Loved by plant people',
            heading: 'Half a million gardens and counting',
            body: 'From one cactus on a desk to a conservatory jungle.',
            items: [
              { title: '4.8', text: 'Average rating on the App Store' },
              { title: '520k', text: 'People caring for plants with us' },
              { title: '9,400', text: 'Species it can identify' },
              { title: '3.1m', text: 'Plants saved from overwatering, we reckon' },
            ],
          },
        },
        {
          variant: 'features.bento',
          content: {
            eyebrow: 'What it does',
            heading: 'Everything your plants would tell you, if they could.',
            body: 'Pocket Garden works out a care plan for each plant from its species, its pot and the light where it lives.',
            items: [
              {
                icon: 'image',
                title: 'Name it from a photo',
                text: 'Point your camera at a leaf and get the species, its quirks and a care plan in seconds.',
                image: { art: 'leaf', alt: 'The camera naming a peace lily from one leaf' },
              },
              {
                icon: 'calendar',
                title: 'Reminders that adapt',
                text: 'Watering slows in winter and speeds up in a heatwave, automatically.',
              },
              {
                icon: 'stethoscope',
                title: 'Plant doctor',
                text: 'Yellow leaves, brown tips or tiny flies? Photograph it and find out why.',
              },
              {
                icon: 'lightbulb',
                title: 'Light meter',
                text: 'Your phone measures the light by each window, so plants go where they will thrive.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.centred',
          content: {
            eyebrow: 'From the App Store',
            heading: 'What people say',
            items: [
              {
                text: 'I have killed every plant I have ever owned. Eight months on Pocket Garden and my flat looks like a garden centre. The reminders are the only notifications I do not ignore.',
                title: 'Tilly R.',
                meta: 'Five-star review, App Store',
                image: { art: 'portrait', alt: 'Tilly with a shelf of thriving houseplants' },
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'As seen in',
            heading: 'Recommended by the people who know plants',
            items: [
              { title: 'Houseplant Monthly' },
              { title: 'The Potting Bench' },
              { title: 'Green Living Weekly' },
              { title: 'Urban Jungle Podcast' },
              { title: 'The Allotment Show' },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Your plants will thank you. Quietly, by not dying.',
            body: 'Free on iPhone and Android. Add your first five plants in under a minute.',
            buttons: [
              { text: 'Download on the App Store', link: appStore },
              { text: 'Get It on Google Play', link: googlePlay },
            ],
          },
        },
      ],
    },
    {
      key: 'features',
      title: 'Features',
      route: '/features',
      description:
        'Every Pocket Garden feature: plant identification from a photo, adaptive watering reminders, a plant doctor for pests and disease, a light meter and shared care for households.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Features',
            heading: 'A gardener in your pocket, who never forgets.',
            body: 'Built with horticulturists from a botanic garden and tested on more than 2,000 real houseplants, including some very stubborn calatheas.',
            buttons: [
              { text: 'Download on the App Store', link: appStore },
              { text: 'See the Plans', link: pageLink('pricing') },
            ],
            image: {
              art: 'leaf',
              alt: 'Three phones showing the plant list, a reminder and a diagnosis',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'How it helps',
            heading: 'From the day you bring it home',
            body: 'Each plant gets its own page, its own schedule and a history you can look back on.',
            items: [
              {
                icon: 'image',
                title: 'Add a plant in one photo',
                text: 'Pocket Garden names it, guesses its pot size and asks which room it lives in. That is all it needs to build a care plan.',
                image: { art: 'leaf', alt: 'Adding a new fiddle-leaf fig with the camera' },
              },
              {
                icon: 'clock',
                title: 'Water at the right time',
                text: 'Reminders arrive when the soil should be dry, not on a fixed day. Snooze one and the app learns your rhythm.',
                image: { art: 'waves', alt: 'A watering reminder on a phone’s lock screen' },
              },
              {
                icon: 'stethoscope',
                title: 'Catch problems early',
                text: 'The plant doctor spots 140 common problems, from fungus gnats to sunburn, and tells you what to do today.',
                image: {
                  art: 'blob',
                  alt: 'A close-up of a leaf with spider mite, and the app’s advice',
                },
              },
              {
                icon: 'users',
                title: 'Share the watering',
                text: 'Invite your household or a neighbour for the holidays. Everyone sees who watered what, so nothing is drowned twice.',
                image: { art: 'portrait', alt: 'Two flatmates checking the shared plant list' },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'And the small things',
            heading: 'Details our users asked for',
            body: 'Most of these started as an email to our help inbox.',
            items: [
              {
                icon: 'lightbulb',
                title: 'Light meter',
                text: 'Measure any spot in lux and see which plants would love it.',
              },
              {
                icon: 'leaf',
                title: 'Pet-safe filter',
                text: 'Every species marked safe or toxic for cats and dogs.',
              },
              {
                icon: 'compass',
                title: 'Holiday mode',
                text: 'Tell it you are away and get a plan to keep everything going.',
              },
              {
                icon: 'book',
                title: 'Care journal',
                text: 'Photos over time, so you can see a plant grow.',
              },
              {
                icon: 'globe',
                title: 'Works offline',
                text: 'Your plants and reminders, even on an allotment with no signal.',
              },
              {
                icon: 'shield',
                title: 'Private by default',
                text: 'No account needed and no selling of data, ever.',
              },
            ],
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'A week with the app',
            heading: 'What using it looks like',
            items: [
              {
                image: { art: 'leaf', alt: 'Monday: photographing a new pothos' },
                title: 'Monday: a new plant, named and added',
              },
              {
                image: { art: 'waves', alt: 'Wednesday: a watering reminder for the ferns' },
                title: 'Wednesday: the ferns need a drink',
              },
              {
                image: { art: 'blob', alt: 'Friday: the plant doctor checking a yellow leaf' },
                title: 'Friday: a yellow leaf, explained',
              },
              {
                image: { art: 'sun', alt: 'Sunday: the light meter on the bedroom windowsill' },
                title: 'Sunday: finding the sunniest spot',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Try everything free for 14 days',
            body: 'Every feature on this page comes with Pocket Garden Plus. Start a free trial from the app and cancel any time.',
            buttons: [
              { text: 'Download on the App Store', link: appStore },
              { text: 'Compare Plans', link: pageLink('pricing') },
            ],
          },
        },
      ],
    },
    {
      key: 'pricing',
      title: 'Pricing',
      route: '/pricing',
      description:
        'Pocket Garden plans: free for up to ten plants, Plus for unlimited plants and the plant doctor, and Family for a whole household. Prices in pounds, cancel any time.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Pricing',
            heading: 'Free for your first ten plants. Forever.',
            body: 'Most people never need to pay. When your collection outgrows the free plan, Plus costs less than a small pot of compost a month.',
            buttons: [
              { text: 'Download on the App Store', link: appStore },
              { text: 'Get It on Google Play', link: googlePlay },
            ],
            image: { art: 'leaf', alt: 'A windowsill of small potted succulents' },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Plans',
            heading: 'Choose your garden size',
            body: 'Prices include VAT. Subscriptions are managed in the App Store or Google Play.',
            items: [
              {
                title: 'Free',
                meta: '£0',
                text: 'Up to ten plants, with identification and smart reminders.',
                points: ['Ten plants', 'Photo identification', 'Adaptive reminders'],
                button: { text: 'Download Free', link: appStore },
              },
              {
                title: 'Plus',
                meta: '£3.99 a month',
                text: 'For collectors and the plant-obsessed. Or £29.99 a year, which is five months free.',
                points: [
                  'Unlimited plants',
                  'Plant doctor and pest alerts',
                  'Light meter and holiday mode',
                  'Care journal with photos',
                  '14-day free trial',
                ],
                button: { text: 'Start a Free Trial', link: appStore },
              },
              {
                title: 'Family',
                meta: '£5.99 a month',
                text: 'Everything in Plus for up to six people in one home.',
                points: ['Six people', 'Shared plants and rooms', 'See who watered what'],
                button: { text: 'Get Family', link: appStore },
              },
            ],
            note: 'Teachers and community gardens can have Plus free. Email us from a school or charity address.',
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Plans and billing',
            heading: 'Questions about paying',
            items: [
              {
                title: 'What happens after the trial?',
                text: 'You will be charged for Plus unless you cancel at least a day before. We send a reminder two days before it ends.',
              },
              {
                title: 'Can I cancel any time?',
                text: 'Yes, in your App Store or Google Play settings. You keep Plus until the end of the period you paid for.',
              },
              {
                title: 'What if I go back to free?',
                text: 'Nothing is deleted. You choose ten plants to keep reminders for, and the rest wait for you.',
              },
              {
                title: 'Is there a lifetime plan?',
                text: 'Not at the moment. A yearly plan is the best value.',
              },
              {
                title: 'Can I get a refund?',
                text: 'Refunds go through Apple or Google, but email us and we will help you ask.',
              },
              {
                title: 'Do prices change?',
                text: 'If they ever do, your price is kept for at least a year and we tell you first.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Start with ten plants, free',
            body: 'No card, no account, no catch.',
            buttons: [
              { text: 'Download on the App Store', link: appStore },
              { text: 'Get It on Google Play', link: googlePlay },
            ],
          },
        },
      ],
    },
    {
      key: 'help',
      title: 'Help',
      route: '/help',
      description:
        'Pocket Garden help: getting started, reminders, plant identification, accounts and syncing, subscriptions and how to contact our support team by email.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Help centre',
            heading: 'Answers for you, and for your plants.',
            body: 'Most questions are answered below. If yours is not, our small support team in Bristol replies within a working day.',
            buttons: [
              { text: 'Email Support', link: support },
              { text: 'See Features', link: pageLink('features') },
            ],
            image: { art: 'leaf', alt: 'A support person repotting a plant at the Bristol office' },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Getting started',
            heading: 'Set up in three minutes',
            body: 'You can do all of this before your kettle boils.',
            items: [
              {
                icon: 'zap',
                title: 'Download',
                text: 'Free from the App Store or Google Play.',
              },
              {
                icon: 'home',
                title: 'Add your rooms',
                text: 'Name them and point the light meter at each window.',
              },
              {
                icon: 'image',
                title: 'Photograph each plant',
                text: 'The app names it and builds its care plan.',
              },
              {
                icon: 'check',
                title: 'Allow notifications',
                text: 'So reminders arrive when they matter.',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Common questions',
            heading: 'What people ask us most',
            items: [
              {
                title: 'Why did I get a reminder for a plant that is still damp?',
                text: 'Reminders are a best guess from the species, pot and weather. Tap “Still wet” and the app pushes it back and learns that plant dries slowly.',
              },
              {
                title: 'It named my plant wrongly. What now?',
                text: 'Tap the name and choose “Not right?”. Pick from the next guesses or search by name. Every correction teaches the app.',
              },
              {
                title: 'How do I move my plants to a new phone?',
                text: 'Turn on backup under Settings, then Account. Sign in on the new phone with the same Apple or Google account and everything comes across.',
              },
              {
                title: 'Can I use it for my garden outside?',
                text: 'Yes. Outdoor plants follow local weather, so they skip watering when it rains. Allow location to turn this on.',
              },
              {
                title: 'Do you sell my data?',
                text: 'No. Photos are used to identify your plant and then deleted from our servers within 24 hours unless you save them.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Still stuck?',
            heading: 'Ask the support team',
            body: 'Tell us your phone model and what happened. Screenshots help; reply to our email with them.',
            items: [
              { icon: 'mail', title: 'Email', text: 'help@pocketgarden.co.uk' },
              { icon: 'clock', title: 'Replies', text: 'Within a working day, Monday to Friday' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Robin Okoye' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Phone', meta: 'select', text: 'iPhone, iPad or Android' },
              {
                title: 'What is happening',
                meta: 'textarea',
                text: 'What you tapped and what you expected',
              },
            ],
            buttons: [{ text: 'Send to Support' }],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Plant emergency?',
            body: 'Photograph it in the plant doctor for an answer in seconds.',
            buttons: [{ text: 'Open the App', link: appStore }],
          },
        },
      ],
    },
  ],
};
