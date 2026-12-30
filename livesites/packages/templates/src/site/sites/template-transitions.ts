// Each template's page transition (docs/specs/030-site/site-templates.md "Themes", theme-studio.md "Page
// Transitions"), for the templates wearing a theme of their own: a template wearing a preset takes the preset's.
// Chosen for the look and the trade: a calm Fade for the editorial and serif, Rise for the friendly and round, Slide
// or Push for the bold and energetic, Fade Through for the dark and moody, Zoom for the luxurious, a quick Wipe for
// the loud and square. sites.test.ts holds every template to one. Pure data.
import type { PageTransition, TransitionSpeed } from '@livesites/design/site';

export type TemplateTransition = { transition: PageTransition; speed?: TransitionSpeed };

const t = (transition: PageTransition, speed?: TransitionSpeed): TemplateTransition =>
  speed ? { transition, speed } : { transition };

export const TEMPLATE_TRANSITIONS: Readonly<Record<string, TemplateTransition>> = {
  // Business
  accountant: t('fade'),
  agency: t('slide'),
  app: t('rise'),
  coach: t('fade'),
  consultancy: t('fade'),
  'law-firm': t('fade', 'slow'),
  'product-launch': t('fade-through'),
  // Community
  charity: t('rise'),
  church: t('fade', 'slow'),
  club: t('rise'),
  nursery: t('rise'),
  'parish-council': t('fade', 'quick'),
  pta: t('rise'),
  'sports-club': t('wipe', 'quick'),
  // Creative
  author: t('fade', 'slow'),
  band: t('wipe', 'quick'),
  designer: t('slide'),
  'film-maker': t('fade-through', 'slow'),
  illustrator: t('push'),
  photographer: t('fade', 'slow'),
  podcast: t('fade-through'),
  // Events
  festival: t('push'),
  meetup: t('fade-through', 'quick'),
  party: t('rise'),
  'wedding-venue': t('fade', 'slow'),
  wedding: t('fade', 'slow'),
  // Food and drink
  catering: t('fade'),
  'cocktail-bar': t('fade-through'),
  'food-truck': t('push', 'quick'),
  pub: t('fade'),
  restaurant: t('fade-through'),
  // Health and wellness
  nutritionist: t('rise'),
  'personal-trainer': t('wipe', 'quick'),
  physio: t('fade', 'quick'),
  therapist: t('fade', 'slow'),
  yoga: t('fade', 'slow'),
  // Local services
  barber: t('wipe'),
  builder: t('slide', 'quick'),
  cleaning: t('rise'),
  dentist: t('fade'),
  'driving-school': t('slide'),
  garage: t('slide'),
  plumber: t('fade', 'quick'),
  salon: t('fade'),
  tutor: t('fade'),
  vet: t('rise'),
  // Personal
  cv: t('fade', 'quick'),
  links: t('rise'),
  memorial: t('fade', 'slow'),
  // Property and travel
  'estate-agent': t('slide'),
  'holiday-let': t('zoom'),
  hotel: t('zoom', 'slow'),
  'tour-guide': t('slide'),
  // Shops and makers
  bookshop: t('fade'),
  boutique: t('zoom'),
  ceramics: t('rise'),
  florist: t('rise'),
  jeweller: t('zoom', 'slow'),
};
