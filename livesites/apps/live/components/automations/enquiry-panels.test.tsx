// @vitest-environment jsdom
// docs/specs/013-workspace/automations.md, docs/specs/040-publishing/enquiries.md: what the builder offers of a Contact
// form, what it saves, and how a form or a field that has gone reads.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blankSite, buildSection } from '@livesites/templates/site';
import { contactFields, insertSection, sectionRoot, type Site } from '@livesites/design/site';
import type { AnswerCondition, ContactAnswered } from '@livesites/design/automations';
import type { ItemUiOutline } from '@liveworkspace/automations-ui/item';
import { RuleContextProvider } from '@liveworkspace/automations-ui/rule-context';
import { AutomationsKitProvider } from '@liveworkspace/automations-ui/kit-context';

let site: Site;
vi.mock('@/components/site/useSite', () => ({ useSite: () => ({ site }) }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ selfParticipant: { id: 'user_1' } }),
}));

const { AnswerPanel, ContactAnsweredPanel } = await import('./enquiry-panels');
const { formFields, siteRefs } = await import('./site-refs');
const { SITE_AUTOMATIONS_KIT } = await import('./site-kit');

const blank = blankSite('Bakery');
const order = buildSection('contact.split');
const form = buildSection('contact.split');
const one = insertSection(blank, blank.pages[0]!.id, order);
const two = insertSection(one, one.pages[0]!.id, form);
const page = one.pages[0]!.title;
const fields = contactFields(
  sectionRoot(
    one,
    one.sections.find((s) => s.id === order.id)!,
  ),
);

const outline = {} as ItemUiOutline;
const rule = { outline, timeZone: 'Europe/London', conditions: 0 };
afterEach(cleanup);

const kit = (children: React.ReactNode, trigger: ContactAnswered) =>
  render(
    <AutomationsKitProvider kit={SITE_AUTOMATIONS_KIT}>
      <RuleContextProvider
        value={{
          body: { name: '', trigger, conditions: [], steps: [], chain: false, timeZone: 'UTC' },
          incoming: false,
          ruleId: null,
          hook: undefined,
          now: 0,
        }}
      >
        {children}
      </RuleContextProvider>
    </AutomationsKitProvider>,
  );
const select = (name: string) => screen.getByRole<HTMLSelectElement>('combobox', { name });
const options = (name: string) => [...select(name).options].map((o) => o.textContent);

describe('Contact Form Answered', () => {
  it('hears any form or one, and says what is kept and what it costs', () => {
    site = one;
    const onChange = vi.fn();
    kit(
      <ContactAnsweredPanel {...rule} trigger={{ kind: 'contact_answered' }} onChange={onChange} />,
      {
        kind: 'contact_answered',
      },
    );
    expect(options('Form')).toEqual(['Any Form on This Site', `The Form on ${page}`]);
    fireEvent.change(select('Form'), { target: { value: order.id } });
    expect(onChange).toHaveBeenCalledWith({ kind: 'contact_answered', form: order.id, name: page });
    expect(
      screen.getByText(
        'Every answer is kept in Enquiries first, then the steps run. If one step fails, the others still go.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        '1 run for each answer. Slack, Teams and webhook steps use 1 more each. Spam never uses a run.',
      ),
    ).toBeTruthy();
  });
  it('keeps a form that was deleted until another is picked', () => {
    site = one;
    const trigger: ContactAnswered = { kind: 'contact_answered', form: 'gone', name: 'Order' };
    kit(<ContactAnsweredPanel {...rule} trigger={trigger} onChange={vi.fn()} />, trigger);
    expect(select('Form').value).toBe('gone');
    expect(options('Form')).toContain('Order (No Longer Here)');
  });
});

describe('Answer', () => {
  const draw = (condition: AnswerCondition) => {
    site = one;
    const onChange = vi.fn();
    kit(<AnswerPanel {...rule} condition={condition} onChange={onChange} />, {
      kind: 'contact_answered',
      form: order.id,
    });
    return onChange;
  };
  it('asks a field by its label, kept by its id', () => {
    const onChange = draw({ kind: 'answer', field: 'all', op: 'contains', text: 'cake' });
    expect(options('Field')).toEqual(['Any Answer', ...fields.map((f) => f.label)]);
    fireEvent.change(select('Field'), { target: { value: fields[0]!.id } });
    expect(onChange).toHaveBeenCalledWith({
      kind: 'answer',
      field: fields[0]!.id,
      label: fields[0]!.label,
      op: 'contains',
      text: 'cake',
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Words' }), { target: { value: 'pie' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ text: 'pie' }));
  });
  it('asks for no words of an empty one', () => {
    const onChange = draw({ kind: 'answer', field: 'all', op: 'is', text: 'x', not: true });
    expect(select('Match').value).toBe('not-is');
    fireEvent.change(select('Match'), { target: { value: 'empty' } });
    expect(onChange).toHaveBeenCalledWith({ kind: 'answer', field: 'all', op: 'empty' });
    cleanup();
    draw({ kind: 'answer', field: 'all', op: 'empty' });
    expect(screen.queryByRole('textbox', { name: 'Words' })).toBeNull();
  });
});

describe('the values of an answer', () => {
  const values = (trigger: ContactAnswered | null) =>
    SITE_AUTOMATIONS_KIT.values(
      {
        body: trigger && {
          name: '',
          trigger,
          conditions: [],
          steps: [],
          chain: false,
          timeZone: 'UTC',
        },
        branch: false,
      },
      { owned: siteRefs(two) } as unknown,
    ).flatMap((g) => g.options.map((o) => [(o as { name?: string }).name, o.label]));

  it('are every answer, the visitor’s address and each field, by its label', () => {
    const offered = values({ kind: 'contact_answered', form: order.id });
    expect(offered).toContainEqual(['answer.all', 'Every Answer']);
    expect(offered).toContainEqual(['answer.email', 'Visitor’s Email']);
    for (const f of fields) expect(offered).toContainEqual([`answer.${f.id}`, f.label]);
  });
  it('are labelled wherever the rule is read, and offered under no other trigger', () => {
    expect(values(null)).toContainEqual(['answer.all', 'Every Answer']);
    expect(values({ kind: 'site_published' } as never).join()).not.toContain('answer.');
  });
  it('say which page’s field it is where two forms have the same one', () => {
    const forms = [
      { id: 'a', name: 'Order', fields: [{ id: 'f1', label: 'Name' }] },
      {
        id: 'b',
        name: 'Weddings',
        fields: [
          { id: 'f2', label: 'Name' },
          { id: 'f3', label: 'Date' },
        ],
      },
    ];
    expect(formFields(forms, undefined).map((f) => f.label)).toEqual([
      'Name (Order)',
      'Name (Weddings)',
      'Date',
    ]);
    expect(formFields(forms, 'b').map((f) => f.label)).toEqual(['Name', 'Date']);
  });
});
