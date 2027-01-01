import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { FOLDER_WORDS, SPACE_WORDS, placeShape } from './place-schema';

// liveworkspace/docs/specs/021-mcp/mcp.md "Folders and moving".

describe('placeShape', () => {
  const input = z.object(placeShape);

  it('takes a folder and a space as words, either or neither', () => {
    expect(input.parse({})).toEqual({});
    expect(input.parse({ folder: 'Clients/Acme' })).toEqual({ folder: 'Clients/Acme' });
    expect(input.parse({ folder: 'f1', space: 'personal' })).toEqual({
      folder: 'f1',
      space: 'personal',
    });
    expect(input.safeParse({ folder: 1 }).success).toBe(false);
  });

  it('describes both in the words the one MCP’s core tools share', () => {
    expect(placeShape.folder.description).toBe(FOLDER_WORDS);
    expect(placeShape.space.description).toBe(SPACE_WORDS);
  });
});
