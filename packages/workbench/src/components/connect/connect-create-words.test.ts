// The Connect File wizard's words (liveworkspace/docs/specs/004-index/connected-tabs.md "The Connect File wizard", Work
// Tracker 1814): pinned, so every app says the same thing.
import { describe, expect, it } from 'vitest';
import { BESIDE_KINDS, BESIDE_OFFERS, IndexError } from '@liveworkspace/index-client';
import {
  EXPLAINER_HEADING,
  connectingPoints,
  createDoorLine,
  createErrorWords,
  doorsLine,
  galleryLine,
  kindAccessibleName,
  linkNote,
  makingSteps,
  nameStepLine,
  placeLine,
  startingTemplate,
  suggestedKind,
  tabOptionsSummary,
} from './connect-create-words';

const deck = BESIDE_KINDS['slide-deck'];

describe('the wizard words', () => {
  // Work Tracker 1840: each point is what connected-tabs.md says connecting does, and nothing more.
  it("says what connecting does in three points, naming the host's kind", () => {
    expect(EXPLAINER_HEADING).toBe('What connecting does');
    expect(connectingPoints('plan')).toEqual([
      {
        id: 'tab',
        title: 'Opens as a tab here',
        line: "With its app's logo and name. Turn on both ways for a tab back.",
      },
      {
        id: 'role',
        title: 'At the role you pick',
        line: 'Anyone who can open this plan can open it, at the role you pick.',
      },
      {
        id: 'own',
        title: 'Still its own file',
        line: 'Removing the tab never touches it, and its Share lists the link.',
      },
    ]);
    expect(connectingPoints('diagram')[1]!.line).toContain('this diagram');
  });

  it('names four kinds on the create door, sites among them, never the host’s own kind', () => {
    expect(createDoorLine('plan')).toBe(
      'A deck, diagram, design, site or more, made beside this plan and connected in one go.',
    );
    expect(createDoorLine('site')).toBe(
      'A deck, diagram, design, plan or more, made beside this site and connected in one go.',
    );
    expect(createDoorLine('design')).toBe(
      'A deck, diagram, site, plan or more, made beside this design and connected in one go.',
    );
  });

  it('names the host on the first step when it has a name', () => {
    expect(doorsLine('Website Relaunch')).toBe(
      'Make something new beside Website Relaunch, or connect a file you have.',
    );
    expect(doorsLine(undefined)).toBe('Make something new, or connect a file you have.');
  });

  it('suggests by the host app, or by a template offer, and starts on the offered template', () => {
    expect(suggestedKind('liveplanner', undefined).id).toBe('slide-deck');
    expect(suggestedKind('livediagram', undefined).id).toBe('plan');
    expect(suggestedKind(undefined, undefined).id).toBe('slide-deck');
    const offered = suggestedKind('livedocuments', BESIDE_OFFERS.plan);
    expect(offered.id).toBe('plan');
    expect(startingTemplate(offered, BESIDE_OFFERS.plan)).toBe('project-planner');
    expect(startingTemplate(deck, BESIDE_OFFERS.plan)).toBe('blank-slide-deck');
    expect(startingTemplate(deck, undefined)).toBe('blank-slide-deck');
  });

  it('says where the new file lands, before it is made', () => {
    expect(galleryLine(true)).toBe('Made where this file is, and connected as a tab here.');
    expect(galleryLine(false)).toBe('Made in your My Work and connected as a tab here.');
    expect(placeLine(true, 'Website Relaunch')).toBe('Made in the same place as Website Relaunch');
    expect(placeLine(true, undefined)).toBe('Made in the same place as this file');
    expect(placeLine(false, 'Website Relaunch')).toBe('Made in your My Work');
    expect(linkNote(deck, 'Website Relaunch')).toEqual({
      title: 'You reach Website Relaunch through a link',
      line: 'So this deck is made in your My Work. Website Relaunch still gets its tab.',
    });
    expect(linkNote(deck, undefined).title).toBe('You reach this file through a link');
  });

  it('reads the step, the options and the making', () => {
    expect(nameStepLine(deck)).toBe('livedocuments · from a template or blank');
    expect(tabOptionsSummary('edit', true)).toBe('Editor · Both ways');
    expect(tabOptionsSummary('view', false)).toBe('Viewer · One way');
    expect(makingSteps(deck, 'Launch Deck')).toEqual([
      'Making Launch Deck in livedocuments',
      'Connecting it as a tab here',
      'Opening it',
    ]);
    expect(kindAccessibleName(deck)).toBe('Slide Deck, livedocuments');
  });

  it('says why making failed, and that nothing is left behind', () => {
    const words = (code: string) => createErrorWords(new IndexError(409, code), deck, 'plan');
    expect(words('connection_limit')).toBe(
      'This plan has as many connected tabs as it can hold. Nothing was made.',
    );
    expect(words('rate_limited')).toBe('Too many new files just now. Wait a moment and try again.');
    expect(words('forbidden')).toBe('You can no longer add tabs to this plan. Nothing was made.');
    expect(words('sign_in_required')).toBe('Sign in to make a deck beside it.');
    expect(createErrorWords(new Error('offline'), deck, 'plan')).toBe(
      'The deck could not be made just now. Nothing was saved and no tab was added. Try again.',
    );
  });
});
