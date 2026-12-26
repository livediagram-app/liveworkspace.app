import type { Element, Tab } from './index';
import { describe, expect, it } from 'vitest';
import {
  TAB_SCHEMA_VERSION,
  tabTextWithFiles,
  tabToJsonText,
  type ExportedTabEnvelope,
} from './export-tab-text';

const shape = (id: string, over: Record<string, unknown> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...over,
});

const tab = (name: string, elements: Element[]): Tab => ({ name, elements }) as Tab;

describe('tabToJsonText', () => {
  it('wraps the tab in a versioned envelope', () => {
    const t = tab('My tab', [shape('a', { label: 'A' })]);
    const env = JSON.parse(tabToJsonText(t)) as ExportedTabEnvelope;
    expect(env.schemaVersion).toBe(TAB_SCHEMA_VERSION);
    expect(env.kind).toBe('livedesign.tab');
    expect(typeof env.exportedAt).toBe('number');
    expect(env.tab).toEqual(t);
  });
});

// docs/specs/020-import-export/README.md "Photo and model files".
describe('tabTextWithFiles', () => {
  const file = { id: 'a', type: 'image/png', data: 'AA==' };
  it('adds the files to the envelope, whatever else the text holds, and reads back as one object', () => {
    const text = '{"kind":"livedesign.tab","tab":{"name":"}"}}\n';
    const both = [file, { ...file, id: 'b' }];
    expect(JSON.parse(tabTextWithFiles(text, both).join(''))).toEqual({
      ...JSON.parse(text),
      files: both,
    });
    expect(JSON.parse(tabTextWithFiles('{}', [file]).join(''))).toEqual({ files: [file] });
  });
  it('leaves text with no files, or that is no object, alone', () => {
    expect(tabTextWithFiles('{"a":1}', [])).toEqual(['{"a":1}']);
    expect(tabTextWithFiles('nope', [file])).toEqual(['nope']);
  });
});
