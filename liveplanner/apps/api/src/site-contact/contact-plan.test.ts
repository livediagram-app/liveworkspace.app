// The plan made for a livesites Contact form's answers (docs/specs/015-api/api.md "Internal", POST
// /api/internal/site-contact-plan): a valid tab and catalogue, whose board shows the Enquiry type in New, Replied
// and Done, with the form's fields.
import { describe, expect, it } from 'vitest';
import {
  normaliseBoardSetup,
  validateItemTypeCatalogue,
  type CustomFieldDef,
} from '@liveplanner/items';
import { isValidTab } from '@liveplanner/project';
import { intakeTypesOf, type IntakeBoard } from '../email-intake/intake-boards';
import { enquiryFields, fieldIdOf, planNameOf, siteContactPlan } from './contact-plan';

const FIELDS = [
  { label: 'Your Name', kind: 'text' },
  { label: 'Email', kind: 'email' },
  { label: 'Message', kind: 'textarea' },
  { label: 'Topic', kind: 'select' },
] as const;

describe('the plan for a Contact form', () => {
  it('is named after the site', () => {
    expect(planNameOf('Bakery')).toBe('Bakery Enquiries');
    expect(planNameOf('  ')).toBe('Website Enquiries');
    expect(planNameOf('x'.repeat(300)).length).toBe(80 + ' Enquiries'.length);
  });

  it('makes a valid Board tab and a catalogue the create door takes', () => {
    const plan = siteContactPlan({ siteName: 'Bakery', fields: FIELDS });
    expect(plan.tabs).toHaveLength(1);
    expect(plan.tabs[0]).toMatchObject({ name: 'Enquiries', kind: 'board' });
    expect(isValidTab(plan.tabs[0])).toBe(true);
    const checked = validateItemTypeCatalogue(plan.itemTypes, { newerFields: 'refuse' });
    expect(checked.ok).toBe(true);
    expect(plan).toMatchObject({ typeId: 'sc-enquiry', status: 'sc-new' });
  });

  it('shows Enquiry on its board in New, Replied and Done, Done a done column', () => {
    const plan = siteContactPlan({ siteName: 'Bakery', fields: FIELDS });
    const setup = normaliseBoardSetup(
      (plan.tabs[0]!.elements[0] as { planBoard: unknown }).planBoard,
    )!;
    expect(setup.fillTab).toBe(true);
    expect(setup.columns.map((c) => [c.name, !!c.done])).toEqual([
      ['New', false],
      ['Replied', false],
      ['Done', true],
    ]);
    const board: IntakeBoard = {
      id: 'b',
      title: 'Enquiries',
      tabId: plan.tabs[0]!.id,
      tabName: 'Enquiries',
      column: 'New',
      place: { status: 'sc-new', typeId: 'sc-enquiry' },
      setup,
    };
    expect(intakeTypesOf([board], plan.itemTypes.types)).toEqual([
      {
        id: 'sc-enquiry',
        label: 'Enquiry',
        columns: [
          { status: 'sc-new', name: 'New' },
          { status: 'sc-replied', name: 'Replied' },
          { status: 'sc-done', name: 'Done' },
        ],
      },
    ]);
  });

  it("takes the form's fields in order, but the one the title holds", () => {
    const custom = enquiryFields(FIELDS);
    expect(custom.map((f: CustomFieldDef) => [f.id, f.label, f.kind])).toEqual([
      ['f-email', 'Email', 'email'],
      ['f-message', 'Message', 'longtext'],
      ['f-topic', 'Topic', 'text'],
    ]);
    const type = siteContactPlan({ siteName: 'B', fields: FIELDS }).itemTypes.types[0]!;
    expect(type.fields).toEqual([
      'title',
      'description',
      'status',
      'assignee',
      'f-email',
      'f-message',
      'f-topic',
      'labels',
      'comments',
    ]);
  });

  it('numbers labels that slug alike, and keeps at most twelve', () => {
    expect(fieldIdOf('Phone', new Set(['f-phone']))).toBe('f-phone-2');
    expect(fieldIdOf('!!!', new Set())).toBe('f-field');
    const many = Array.from({ length: 20 }, (_, i) => ({ label: `Q ${i}`, kind: 'text' as const }));
    const custom = enquiryFields(many);
    expect(custom).toHaveLength(12);
    const plan = siteContactPlan({ siteName: 'B', fields: many });
    expect(validateItemTypeCatalogue(plan.itemTypes).ok).toBe(true);
  });

  it('makes a valid type for a form of no fields, or of long labels', () => {
    for (const fields of [[], [{ label: 'x'.repeat(200), kind: 'text' as const }]]) {
      const plan = siteContactPlan({ siteName: 'B', fields });
      expect(validateItemTypeCatalogue(plan.itemTypes).ok).toBe(true);
    }
  });
});
