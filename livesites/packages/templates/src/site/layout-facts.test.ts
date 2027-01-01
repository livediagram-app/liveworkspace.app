// What a layout holds, read from it (docs/specs/024-agents/site-for-agents.md "list_site_layouts").
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { LAYOUT_KINDS, SECTION_VARIANTS, layoutFacts, layoutsNamed } from './index';

const tokens = (v: unknown) => Math.ceil(JSON.stringify(v).length / 3);

describe('every layout', () => {
  it.each(SECTION_VARIANTS.map((v) => v.id))(
    '%s says what it is good for and what it draws',
    (id) => {
      const v = SECTION_VARIANTS.find((x) => x.id === id)!;
      expect(v.goodFor).toMatch(/^[A-Z].{8,68}\.$/);
      expect(v.goodFor).not.toBe(v.blurb);
      const facts = layoutFacts(id)!;
      expect(facts.draws).not.toBe('');
      expect(facts.largest).not.toBe('none of its own');
      expect(JSON.stringify(facts)).not.toContain('undefined');
    },
  );

  it('is in the kind that lists it, and no kind’s answer is long', () => {
    const listed = LAYOUT_KINDS.flatMap((k) => {
      const answer = layoutsNamed(k);
      if ('unknown' in answer) throw new Error(answer.unknown);
      expect(tokens(answer), k).toBeLessThan(1300);
      return answer.layouts.map((l) => l.layout);
    });
    expect(listed.toSorted()).toEqual(SECTION_VARIANTS.map((v) => v.id).toSorted());
  });

  it('is built once: asked again, every kind is answered from what was read', () => {
    for (const k of LAYOUT_KINDS) layoutsNamed(k);
    const ms = cpuMsOf(() => {
      for (let i = 0; i < 100; i++) for (const k of LAYOUT_KINDS) layoutsNamed(k);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(150));
    expect(layoutFacts('hero.split')).toBe(layoutFacts('hero.split'));
  });
});

describe('the facts that surprised an assistant', () => {
  it('features.list draws an item’s subtitle and its detail', () => {
    expect(layoutFacts('features.list')).toMatchObject({
      items: '1 to 9 features, each title, subtitle, text, meta, icon',
      itemsLeaveOut: 'picture, points, button, link',
    });
  });

  it('text.statement sets its body large and its heading small, with a picture and a button', () => {
    expect(layoutFacts('text.statement')).toMatchObject({
      largest: 'body (heading 3 size); the heading is set at body size',
      picture: 'a small round 64px',
      comesWith: 'heading, body, 1 button, a picture',
    });
  });

  it('hero.statement and footer.big turn over with the theme, and hero.statement brings two buttons', () => {
    const turned = expect.stringContaining('dark on a light theme, light on a dark one');
    expect(layoutFacts('hero.statement')).toMatchObject({
      background: turned,
      picture: '21/9 (1/1 on a phone); cut to fill it unless content.pictures says',
      comesWith: 'heading, body, 2 buttons, a picture',
    });
    expect(layoutFacts('footer.big')!.background).toEqual(turned);
    expect(layoutFacts('hero.split')!.background).toBeUndefined();
  });

  it('a Work layout shows its pictures whole', () => {
    expect(layoutFacts('work.grid')!.picture).toContain('; whole in the frame unless');
  });

  it('video, embed and photo layouts say where their picture is', () => {
    expect(layoutFacts('video.tall')!.picture).toContain('items’ 9/16'.replace('’', "'"));
    expect(layoutFacts('embed.column')!.picture).toContain('3/4');
    expect(layoutFacts('hero.photo')!.picture).toContain("fills the section's background");
  });
});

describe('layoutsNamed', () => {
  it('takes a kind or a layout in any case, and refuses anything else naming what there is', () => {
    expect(layoutsNamed(' Hero ')).toMatchObject({ kind: 'hero' });
    expect(layoutsNamed('Hero.Split')).toMatchObject({ layouts: [{ layout: 'hero.split' }] });
    expect(layoutsNamed('hero.')).toHaveProperty('unknown');
    expect(layoutsNamed('')).toHaveProperty('unknown');
  });
});
