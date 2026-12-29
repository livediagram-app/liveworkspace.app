// A Contact section's form (docs/specs/030-site/section-library.md "Contact", "Where the answers go"): on the
// published site its fields sit in a real form posting to /_contact/<section id>, its button sends it, and the build
// names its fields and destination; in the editor it stays a drawing.
import { describe, expect, it } from 'vitest';
import {
  defaultSiteTheme,
  hostContacts,
  parseSendTo,
  parseStoredSendTo,
  parseSite,
  renderSitePage,
  type Site,
  type SiteNode,
  type SiteSection,
} from './index';
import { contactFormCss } from './connected-css';

const field = (id: string, label: string, fieldKind?: 'email' | 'textarea'): SiteNode => ({
  id,
  type: 'field',
  props: { text: label, ...(fieldKind ? { fieldKind } : {}) },
});

function siteWith(section: Partial<SiteSection> = {}): Site {
  return {
    v: 1,
    settings: { name: 'Bakery', language: 'en-GB' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [
      {
        id: 'sec_1',
        pageId: 'home',
        kind: 'contact',
        root: {
          id: 'r1',
          type: 'section',
          props: {},
          children: [
            {
              id: 'card',
              type: 'stack',
              props: { direction: 'column' },
              children: [
                field('f_name', 'Your Name'),
                field('f_email', 'Email', 'email'),
                field('f_msg', 'Message', 'textarea'),
                { id: 'send', type: 'button', props: { text: 'Send Message' } },
              ],
            },
          ],
        },
        ...section,
      },
    ],
  };
}

describe('the published form', () => {
  it('posts its fields to the site, with the honeypot and stamp, and its button submits', () => {
    const { html } = renderSitePage(siteWith(), 'home');
    expect(html).toContain('data-form="sec_1" method="post" action="/_contact/sec_1"');
    expect(html).toContain('name="_section" value="sec_1"');
    expect(html).toContain('name="_ts"');
    expect(html).toContain('name="website"');
    expect(html).toMatch(/<button[^>]*type="submit"/);
    expect(html).toContain('id="form-sent-sec_1"');
    expect(html).toContain('id="form-error-sec_1"');
  });

  it('gives way to its thanks over the drawn form node’s own display, outside the base layer', () => {
    const css = contactFormCss();
    const tail = css.slice(css.lastIndexOf('}}') + 2);
    expect(tail).toContain('.ls-ct:has(.ls-cx-sent.ls-cx-on)>form{display:none}');
    expect(tail).not.toContain('@layer');
  });

  it('draws only the fields and button as the form, never the details beside them', () => {
    const site = siteWith();
    const card = site.sections[0]!.root.children![0]!;
    const details: SiteNode = {
      id: 'details',
      type: 'stack',
      props: { direction: 'column' },
      children: [
        { id: 'addr', type: 'text', props: { text: '1 Mill Lane' } },
        {
          id: 'call',
          type: 'button',
          props: { text: 'Call Us', link: { kind: 'url', url: 'tel:0123' } },
        },
      ],
    };
    site.sections[0]!.root.children = [
      { id: 'cols', type: 'stack', props: { direction: 'row' }, children: [details, card] },
    ];
    const { html } = renderSitePage(site, 'home');
    const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
    expect(form).toContain('Send Message');
    expect(form).not.toContain('1 Mill Lane');
    expect(html.indexOf('1 Mill Lane')).toBeLessThan(html.indexOf('class="ls-ct"'));
  });

  it('stays a drawing in the editor', () => {
    const { html } = renderSitePage(siteWith(), 'home', { editor: true });
    expect(html).not.toContain('action="/_contact/');
    expect(html).not.toContain('type="submit"');
  });
});

describe('where the answers go', () => {
  it("names each form's fields in order, emailing the owner by default", () => {
    expect(hostContacts(siteWith())).toEqual({
      sec_1: {
        fields: [
          { id: 'f_name', label: 'Your Name', kind: 'text' },
          { id: 'f_email', label: 'Email', kind: 'email' },
          { id: 'f_msg', label: 'Message', kind: 'textarea' },
        ],
        sendTo: { kind: 'email' },
      },
    });
  });

  it('sends to a plan only once its plan, type and column are all chosen', () => {
    const plan = { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new' } as const;
    expect(hostContacts(siteWith({ sendTo: plan }))?.sec_1?.sendTo).toEqual(plan);
    expect(hostContacts(siteWith({ sendTo: { ...plan, status: '' } }))?.sec_1?.sendTo).toEqual({
      kind: 'email',
    });
  });

  it('reads back only a whole destination', () => {
    expect(
      parseSendTo({ kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new', x: 1 }),
    ).toEqual({
      kind: 'plan',
      planId: 'p1',
      cardTypeId: 'lead',
      status: 'new',
    });
    expect(
      parseSendTo({ kind: 'plan', planId: 'bad id', cardTypeId: 'lead', status: 'new' }),
    ).toBeUndefined();
    expect(parseSendTo({ kind: 'fax' })).toBeUndefined();
    const site = parseSite(
      JSON.parse(JSON.stringify(siteWith({ sendTo: { kind: 'email' } }))),
      defaultSiteTheme(),
    );
    expect(site?.sections[0]?.sendTo).toEqual({ kind: 'email' });
  });

  it('keeps Plan chosen before its plan is picked, and builds it as email', () => {
    const chosen = { kind: 'plan', planId: '', cardTypeId: '', status: '' } as const;
    const site = parseSite(
      JSON.parse(JSON.stringify(siteWith({ sendTo: chosen }))),
      defaultSiteTheme(),
    );
    expect(site?.sections[0]?.sendTo).toEqual(chosen);
    expect(hostContacts(site!)?.sec_1?.sendTo).toEqual({ kind: 'email' });
    expect(parseStoredSendTo({ kind: 'plan', planId: 'p1', planName: 'Leads' })).toEqual({
      kind: 'plan',
      planId: 'p1',
      planName: 'Leads',
      cardTypeId: '',
      status: '',
    });
    expect(
      parseStoredSendTo({ kind: 'plan', planId: 'bad id', cardTypeId: 'x', status: 'y' }),
    ).toEqual(chosen);
    expect(parseStoredSendTo({ kind: 'email' })).toEqual({ kind: 'email' });
    expect(parseStoredSendTo({ kind: 'fax' })).toBeUndefined();
    expect(parseStoredSendTo(null)).toBeUndefined();
  });

  it('has no forms to name on a site without a Contact form', () => {
    expect(hostContacts(siteWith({ kind: 'features' }))).toBeNull();
  });
});
