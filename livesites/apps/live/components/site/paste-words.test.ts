import { describe, expect, it } from 'vitest';
import { blankSite, buildSection } from '@livesites/templates/site';
import {
  SITE_LIMITS,
  findNode,
  insertSection,
  sectionRoot,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { pasteWords, pastedWords, selectedWords } from './paste-words';

function heroSite() {
  const base = blankSite('Test');
  const site = insertSection(base, base.pages[0]!.id, buildSection('hero.split'));
  const section = site.sections[site.sections.length - 1]!;
  const all: SiteNode[] = [];
  const walk = (n: SiteNode) => {
    all.push(n);
    n.children?.forEach(walk);
  };
  walk(sectionRoot(site, section));
  const words = all.find((n) => typeof n.props.text === 'string')!;
  const box = all.find((n) => typeof n.props.text !== 'string')!;
  return { site, section, words, box };
}

function textOf(site: Site, sectionId: string, nodeId: string) {
  const section = site.sections.find((s) => s.id === sectionId)!;
  return findNode(sectionRoot(site, section), nodeId)!.props.text;
}

describe('paste onto selected words', () => {
  it('replaces the selected words with the clipboard text', () => {
    const { site, section, words } = heroSite();
    const next = pasteWords(
      site,
      { sectionId: section.id, nodeId: words.id },
      '  Hello there \r\n',
    );
    expect(next).not.toBeNull();
    expect(textOf(next!, section.id, words.id)).toBe('Hello there');
  });

  it('does nothing for a section, a node without words, or empty or unchanged text', () => {
    const { site, section, words, box } = heroSite();
    expect(pasteWords(site, { sectionId: section.id }, 'Hi')).toBeNull();
    expect(pasteWords(site, { sectionId: section.id, nodeId: box.id }, 'Hi')).toBeNull();
    expect(pasteWords(site, { sectionId: section.id, nodeId: words.id }, ' \n ')).toBeNull();
    expect(
      pasteWords(site, { sectionId: section.id, nodeId: words.id }, words.props.text!),
    ).toBeNull();
    expect(pasteWords(site, null, 'Hi')).toBeNull();
  });

  it('folds blank lines and keeps to the words limit', () => {
    expect(pastedWords('a\n\n\n\nb')).toBe('a\n\nb');
    expect(pastedWords('x'.repeat(SITE_LIMITS.textLength + 50))!.length).toBe(
      SITE_LIMITS.textLength,
    );
  });
});

describe('copy selected words', () => {
  it('gives the words of a node that holds them, else null', () => {
    const { site, section, words, box } = heroSite();
    expect(selectedWords(site, { sectionId: section.id, nodeId: words.id })).toBe(words.props.text);
    expect(selectedWords(site, { sectionId: section.id, nodeId: box.id })).toBeNull();
    expect(selectedWords(site, { sectionId: section.id })).toBeNull();
  });
});
