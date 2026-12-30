import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SITE_TEMPLATES } from '@livesites/templates/site';
import { describe, expect, it } from 'vitest';
import {
  TEMPLATE_SHOTS_DIR,
  TEMPLATE_SHOT_SIZE,
  templateShotFile,
  type TemplateShotKind,
} from './template-shots';

// docs/specs/019-marketing/marketing-site.md "Template pictures": every site template has its photographs, and every
// photograph a template, so a template added or renamed fails here until `pnpm shots` takes its pictures.
const DIR = fileURLToPath(new URL(`../public/${TEMPLATE_SHOTS_DIR}/`, import.meta.url));
const KINDS = Object.keys(TEMPLATE_SHOT_SIZE) as TemplateShotKind[];

/** A JPEG's width and height, from its start-of-frame marker. */
function jpegSize(bytes: Buffer): { width: number; height: number } {
  let at = 2;
  while (at < bytes.length) {
    const marker = bytes[at + 1]!;
    const length = bytes.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xc2) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + length;
  }
  throw new Error('No start of frame');
}

describe('the template pictures', () => {
  it.each(SITE_TEMPLATES.map((t) => t.id))('has every picture of %s, at its size', (id) => {
    for (const kind of KINDS) {
      const file = `${DIR}${templateShotFile(id, kind)}`;
      expect(existsSync(file), file).toBe(true);
      expect(jpegSize(readFileSync(file)), `${id} ${kind}`).toEqual(TEMPLATE_SHOT_SIZE[kind]);
    }
  });

  it('has no picture of a template that is not there', () => {
    const expected = SITE_TEMPLATES.flatMap((t) => KINDS.map((k) => templateShotFile(t.id, k)));
    expect(readdirSync(DIR).sort()).toEqual(expected.sort());
  });
});
