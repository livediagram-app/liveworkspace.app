// A Contact section's form (docs/specs/030-site/section-library.md "Contact", "Where the answers go"): on the
// published site its fields sit in a real form posting to /_contact/<section id>, its button sends it, and the build
// names its fields and destination; in the editor it stays a drawing.
import { describe, expect, it } from 'vitest';
import {
  defaultSiteTheme,
  contactPage,
  hostContacts,
  oldSendTos,
  readOldSendTo,
  parseSite,
  renderSitePage,
  SITE_FOOTER,
  withoutOldSendTo,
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

  it('keeps the failed message inside the form, under its button, whatever row the form sits in', () => {
    const site = siteWith();
    const card = site.sections[0]!.root.children![0]!;
    site.sections[0]!.root.children = [
      { id: 'cols', type: 'stack', props: { direction: 'row' }, children: [card] },
    ];
    const { html } = renderSitePage(site, 'home');
    const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
    expect(form.indexOf('id="form-error-sec_1"')).toBeGreaterThan(form.indexOf('Send Message'));
    expect(contactFormCss()).toContain('form>.ls-cx-failed{box-sizing:border-box;width:100%');
    expect(contactFormCss()).toContain('form:has(>.ls-cx-failed.ls-cx-on){flex-wrap:wrap}');
  });

  it('gives its thanks a box with the form’s own look, no taller than its words and hidden until sent', () => {
    const { html } = renderSitePage(siteWith(), 'home');
    const formClass = /<form class="ls-stack ([^" ]+)/.exec(html)![1]!;
    expect(html).toContain(`<div class="ls-ct-sent ls-stack ${formClass}"><div class="ls-cx-sent"`);
    const css = contactFormCss();
    expect(css.slice(css.lastIndexOf('}}') + 2)).toContain('>.ls-ct-sent{display:none}');
    expect(css).toContain('max-height:max-content');
  });

  it('stays a drawing in the editor', () => {
    const { html } = renderSitePage(siteWith(), 'home', { editor: true });
    expect(html).not.toContain('action="/_contact/');
    expect(html).not.toContain('type="submit"');
  });
});

describe('what the host and the api need of a form', () => {
  it('names each form, its fields in order and its page, and never where its answers go', () => {
    const contacts = hostContacts(siteWith());
    expect(contacts?.sec_1?.fields).toEqual([
      { id: 'f_name', label: 'Your Name', kind: 'text' },
      { id: 'f_email', label: 'Email', kind: 'email' },
      { id: 'f_msg', label: 'Message', kind: 'textarea' },
    ]);
    expect(Object.keys(contacts!.sec_1!)).toEqual(['fields', 'page']);
  });

  it('names the page as people do', () => {
    const site = siteWith();
    expect(contactPage(site, { pageId: SITE_FOOTER })).toBe('Every Page');
    expect(contactPage({ pages: [] }, { pageId: 'gone' })).toBe('a Page');
    const [page] = site.pages;
    expect(contactPage(site, { pageId: page!.id })).toBe(page!.title || page!.route);
  });

  it('has no forms to name on a site without a Contact form', () => {
    expect(hostContacts(siteWith({ kind: 'features' }))).toBeNull();
  });
});

// docs/specs/040-publishing/enquiries.md "Forms made before this".
describe('the old setting', () => {
  const plan = { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new' } as const;

  it('reads a whole plan with who chose it, and anything less as the owner’s email', () => {
    expect(readOldSendTo({ ...plan, chosenBy: 'user_1', planName: 'Leads', x: 1 })).toEqual({
      ...plan,
      planName: 'Leads',
      chosenBy: 'user_1',
    });
    expect(readOldSendTo({ ...plan, chosenBy: '<x>' })).toEqual(plan);
    for (const v of [
      { kind: 'email' },
      { ...plan, status: '' },
      { ...plan, planId: 'bad id' },
      { kind: 'fax' },
      null,
      undefined,
    ])
      expect(readOldSendTo(v)).toEqual({ kind: 'email' });
  });

  it('finds the sections that still hold one', () => {
    const site = { sections: [{ id: 'a', sendTo: plan }, { id: 'b' }, null, { sendTo: plan }] };
    expect([...oldSendTos(site)]).toEqual([['a', plan]]);
    expect(oldSendTos(undefined).size).toBe(0);
    expect(oldSendTos({ sections: 'x' }).size).toBe(0);
  });

  it('is never written again: not by a parse, nor by a save that still carries it', () => {
    const raw = JSON.parse(JSON.stringify(siteWith())) as { sections: object[] };
    raw.sections = raw.sections.map((s) => ({ ...s, sendTo: plan }));
    expect(JSON.stringify(parseSite(raw, defaultSiteTheme()))).not.toContain('sendTo');
    expect(JSON.stringify(withoutOldSendTo(raw))).not.toContain('sendTo');
    const clean = siteWith();
    expect(withoutOldSendTo(clean)).toBe(clean);
    expect(withoutOldSendTo(undefined)).toBeUndefined();
  });
});
