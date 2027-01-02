// The Templates gallery's groups (docs/specs/013-workspace/automations.md "Templates").

/** The gallery's groups, in order. */
export const TEMPLATE_CATEGORIES = [
  { id: 'publishing', name: 'Publishing' },
  { id: 'enquiries', name: 'Enquiries' },
  { id: 'dates', name: 'Dates' },
  { id: 'fresh', name: 'Fresh Content' },
  { id: 'watching', name: 'Watching' },
  { id: 'teamwork', name: 'Teamwork' },
] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]['id'];
