import { describe, expect, it } from 'vitest';
import {
  agentCommentMarks,
  COMMENT_AGENT_MAX,
  commentAgentName,
  commentAgentOf,
  commentSigner,
  sameCommentWriter,
  threadAiState,
} from './comment-ai';

const person = (at: number) => ({ createdAt: at });
const ai = (at: number, agent = 'Claude', needsResponse = false) => ({
  createdAt: at,
  ai: true,
  agent,
  ...(needsResponse ? { needsResponse: true } : {}),
});

describe('threadAiState', () => {
  it('says nothing of an empty thread or one people alone wrote in', () => {
    expect(threadAiState([])).toEqual({});
    expect(threadAiState([person(1), person(2)])).toEqual({});
  });

  it('is quiet when only agents wrote and none asked', () => {
    expect(threadAiState([ai(1), ai(2, 'Cursor')])).toEqual({
      latestAgent: 'Cursor',
      aiState: 'quiet',
    });
  });

  it('asks while an asking comment is newer than every person’s', () => {
    expect(threadAiState([ai(1, 'Claude', true)])).toEqual({
      latestAgent: 'Claude',
      aiState: 'ask',
    });
    expect(threadAiState([person(1), ai(2, 'Claude', true), ai(3)])).toEqual({
      latestAgent: 'Claude',
      aiState: 'ask',
    });
  });

  it('a person’s reply after the ask ends it', () => {
    expect(threadAiState([ai(1, 'Claude', true), person(2)])).toEqual({});
  });

  it('marks an agent’s latest comment in a thread people wrote in, and reads any order', () => {
    expect(threadAiState([ai(5), person(1)])).toEqual({ latestAgent: 'Claude' });
  });

  it('names an agent with no name AI', () => {
    expect(threadAiState([{ createdAt: 1, ai: true }])).toEqual({
      latestAgent: 'AI',
      aiState: 'quiet',
    });
  });
});

describe('commentAgentName', () => {
  it('trims, folds control characters and cuts', () => {
    expect(commentAgentName('  Claude\u0007 Code \n')).toBe('Claude Code');
    expect(commentAgentName('x'.repeat(500))).toHaveLength(COMMENT_AGENT_MAX);
    expect(commentAgentName('   ')).toBeNull();
    expect(commentAgentName(7)).toBeNull();
  });
});

describe('agentCommentMarks', () => {
  it('keeps the name and a true ask alone', () => {
    expect(agentCommentMarks('Claude', { needsResponse: true })).toEqual({
      agent: 'Claude',
      needsResponse: true,
    });
    expect(agentCommentMarks(null, { needsResponse: 'yes' })).toEqual({});
  });
});

it('cuts a long agent name before an emoji it cannot hold whole', () => {
  const name = 'x'.repeat(COMMENT_AGENT_MAX - 1);
  expect(commentAgentName(`${name}🚀`)).toBe(name);
});

// Work Tracker 2144 (one-explorer.md "Who and what a row says").
describe('who signs a comment', () => {
  it('is the assistant, never the person whose token it used, not even the reader', () => {
    expect(commentSigner({ agent: 'Claude Code', name: 'Priya' })).toBe('Claude Code');
    expect(commentSigner({ agent: 'Claude Code', mine: true, name: 'Priya' })).toBe('Claude Code');
  });

  it('is You, else the person, else the fallback', () => {
    expect(commentSigner({ agent: null, mine: true, name: 'Priya' })).toBe('You');
    expect(commentSigner({ agent: ' ', name: ' Priya ' })).toBe('Priya');
    expect(commentSigner({ name: '  ' })).toBe('Someone');
    expect(commentSigner({}, 'A teammate')).toBe('A teammate');
  });

  it('reads the assistant off an AI’s comment alone', () => {
    expect(commentAgentOf({ ai: true, agent: ' Claude ' })).toBe('Claude');
    expect(commentAgentOf({ ai: true })).toBeNull();
    expect(commentAgentOf({ agent: 'Claude' })).toBeNull();
  });

  it('keeps an assistant’s comment out of its person’s run', () => {
    const by = (authorId: string | null, over = {}) => ({ authorId, authorName: 'Tom', ...over });
    const claude = { ai: true, agent: 'Claude' };
    expect(sameCommentWriter(by('t'), by('t'))).toBe(true);
    expect(sameCommentWriter(by('t'), by('s'))).toBe(false);
    expect(sameCommentWriter(by(null), by('t'))).toBe(true);
    expect(sameCommentWriter(by('t'), by('t', claude))).toBe(false);
    expect(sameCommentWriter(by('t', claude), by('t', claude))).toBe(true);
  });
});
