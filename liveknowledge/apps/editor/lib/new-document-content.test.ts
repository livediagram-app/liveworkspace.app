import { describe, expect, it } from 'vitest';
import { pageTitleOf, START_PAGE_NAME } from '@liveknowledge/document';
import { newDocumentContent } from './new-document-content';

// knowledgebases-and-pages.md "Name": a page's name and its Title are one thing, a writing template's page included.
describe('a new document made from a writing template', () => {
  it('names its page by the Title the template writes', async () => {
    const { tab } = await newDocumentContent({
      templateKind: 'meeting-notes',
      themeId: 'brand',
      tabId: 't1',
    });
    const title = pageTitleOf(tab);
    expect(title).not.toBe('');
    expect(tab.name).toBe(title);
  });

  it('keeps Start Here for no template', async () => {
    const { tab, tabs } = await newDocumentContent({
      templateKind: null,
      themeId: 'brand',
      tabId: 't1',
    });
    expect(tabs).toBeNull();
    expect(tab.name).toBe(START_PAGE_NAME);
  });
});
