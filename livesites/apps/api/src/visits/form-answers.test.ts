import { describe, expect, it, vi } from 'vitest';
import { ReadFailure } from '@liveworkspace/connected-content';
import { bakerySite } from '@livesites/site-build/testing';
import type { Site, SiteSection } from '@livesites/design/site';
import { siteAnswers } from './form-answers';

const CODE = 'AbCdEfGhIjKlMnOpQrStUv';
function site(): Site {
  const s = bakerySite();
  const contact = s.sections.find((x) => x.kind === 'contact')!;
  const home = s.pages[0]!.id;
  const form = (id: string, over: object = {}): SiteSection =>
    ({
      ...s.sections.find((x) => x.kind === 'menu' || x.pageId === home)!,
      id,
      kind: 'form',
      pageId: home,
      source: {
        kind: 'form',
        app: 'liveplanner',
        itemId: 'plan1',
        tabId: 'tab1',
        code: CODE,
        name: 'Order Form',
        ...over,
      },
    }) as unknown as SiteSection;
  s.sections = [{ ...contact, id: 'contact1' }, form('f1'), form('f2')];
  return s;
}

describe('the answers on a site', () => {
  it("are liveplanner's own for a form, counted once, and the site's for a Contact form", async () => {
    const formAnswers = vi.fn(async () => ({ responses: 38, unseen: 3 }));
    const { forms } = await siteAnswers(site(), new Map([['contact1', { total: 5, seen: 4 }]]), {
      formAnswers,
    });
    expect(formAnswers).toHaveBeenCalledOnce();
    expect(formAnswers).toHaveBeenCalledWith('plan1', 'tab1');
    expect(forms).toEqual([
      expect.objectContaining({ sectionId: 'contact1', kind: 'email', total: 5, unseen: 1 }),
      {
        sectionId: 'f1',
        kind: 'form',
        name: 'Order Form',
        route: '/',
        total: 38,
        unseen: 3,
        planId: 'plan1',
        tabId: 'tab1',
      },
    ]);
  });

  it("leave out a plan the person can't open, and name the plan a Contact form sends to", async () => {
    const s = site();
    s.sections[0]!.sendTo = {
      kind: 'plan',
      planId: 'p9',
      planName: 'Enquiries',
      cardTypeId: 'c',
      status: 'new',
    };
    const formAnswers = async () => {
      throw new ReadFailure('no_access', 'no');
    };
    expect((await siteAnswers(s, new Map(), { formAnswers })).forms).toEqual([
      expect.objectContaining({
        kind: 'plan',
        name: 'Enquiries',
        planId: 'p9',
        total: 0,
        unseen: 0,
      }),
    ]);
    expect((await siteAnswers(s, new Map(), null)).forms).toHaveLength(1);
    await expect(
      siteAnswers(s, new Map(), { formAnswers: () => Promise.reject(new TypeError('bug')) }),
    ).rejects.toThrow('bug');
  });
});
