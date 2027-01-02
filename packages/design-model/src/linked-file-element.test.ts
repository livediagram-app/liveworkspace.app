// A linked file's stored field (liveworkspace/docs/specs/004-index/linked-files.md "What the element keeps", "Exports and
// everywhere else"): checked on every element, kept whole through sync, and drawn without the file by anything that can't
// read it.
import { describe, expect, it } from 'vitest';
import { replaceLinkedFile, withLinkedFile } from '@liveworkspace/element-model/linked-file';
import { isElementFieldName } from './element-fields';
import { applyElementOps, diffToElementOps } from './element-ops';
import { createImage } from './factories';
import type { Element, ImageElement, Tab } from './index';
import { applyParticipantOp } from './participant-content';
import { svgBoxed } from './svg-render-boxed';
import { boxedNeedsSvgRaster } from './svg-render';
import { elementValidationIssue } from './validate';

const photo = { id: 'file_1', name: 'Roof.jpg', group: 'image', width: 40, height: 30 } as const;
const pdf = { id: 'file_2', name: 'Contract.pdf', group: 'pdf', pages: 14 } as const;
const shown = (file: typeof photo | typeof pdf): ImageElement =>
  withLinkedFile(createImage(0, 0) as ImageElement, file);
const PNG = 'data:image/png;base64,AAAA';

// As the wire carries it.
const sent = <T>(ops: T): T => JSON.parse(JSON.stringify(ops)) as T;

describe('a linked file on an element', () => {
  it('is a field of an image, whole or refused', () => {
    expect(isElementFieldName('image', 'linkedFile')).toBe(true);
    expect(elementValidationIssue(shown(photo))).toBeNull();
    expect(elementValidationIssue(shown(pdf))).toBeNull();
    for (const linkedFile of [
      'file_1',
      { ...photo, id: 'a/../b' },
      { ...photo, name: 'x'.repeat(100_000) },
      { ...photo, group: 'html' },
      { ...photo, url: 'https://media.example/signed' },
    ])
      expect(elementValidationIssue({ ...shown(photo), linkedFile })?.field).toBe('linkedFile');
  });

  it('reaches everyone as it was placed, and undoes as one change', () => {
    const before = [createImage(0, 0) as Element];
    const after = [replaceLinkedFile(before[0] as ImageElement, pdf) as Element];
    const ops = sent(diffToElementOps(before, after));
    expect(ops).toHaveLength(1);
    expect(applyElementOps(before, ops)).toEqual(after);
    const back = sent(diffToElementOps(after, before));
    expect((applyElementOps(after, back)[0] as ImageElement).linkedFile).toBeUndefined();
  });

  it('may be swapped by a Participant, and nothing else of the element with it', () => {
    const stored = { ...shown(photo), addedBy: 'b'.repeat(32) } as Element;
    const tab = { id: 't', name: 'T', elements: [stored] } as unknown as Tab;
    const element = { ...withLinkedFile(stored as ImageElement, pdf), opacity: 0.1 } as Element;
    const outcome = applyParticipantOp(tab, { kind: 'update', element }, 'a'.repeat(32));
    expect(outcome.result).toBe('applied');
    const [now] = (outcome as { tab: Tab }).tab.elements as ImageElement[];
    expect(now).toMatchObject({ linkedFile: pdf });
    expect(now!.opacity).toBeUndefined();
  });

  it('is drawn by its name with nothing read, and from its picture once it is', () => {
    for (const file of [photo, pdf]) {
      const el = shown(file);
      expect(boxedNeedsSvgRaster(el)).toBe(true);
      const quiet = svgBoxed(el);
      expect(quiet).toContain(file.name);
      expect(quiet).not.toContain('<image');
      const asked: string[] = [];
      const read = svgBoxed(el, { resolveImageHref: (id) => (asked.push(id), PNG) });
      expect(asked).toEqual([`file:${file.id}`]);
      expect(read).toContain(PNG);
      // A photo has no words over it; any other file keeps its name row.
      expect(read.includes(file.name)).toBe(file === pdf);
    }
  });
});
