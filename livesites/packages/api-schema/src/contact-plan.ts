// A plan made for a Contact form's answers (docs/specs/030-site/section-library.md "A plan made for the answers";
// POST /api/connected/contact-plan, docs/specs/050-connected-content/blueprints/reads-and-publish.md): what the
// editor sends and what the api answers.

/** A form field's kind as the site model names it (`ContactField.kind`). */
export const CONTACT_PLAN_FIELD_KINDS = ['text', 'email', 'textarea', 'select'] as const;
export type ContactPlanFieldKind = (typeof CONTACT_PLAN_FIELD_KINDS)[number];
/** The most fields a request names (a published form's own cap). */
export const CONTACT_PLAN_FIELDS_MAX = 50;

export type ContactPlanRequest = {
  siteName: string;
  fields: { label: string; kind: ContactPlanFieldKind }[];
};

/** The plan made, and where the section's answers now go in it. */
export type ContactPlanAnswer = {
  plan: { itemId: string; name: string };
  cardTypeId: string;
  status: string;
};
