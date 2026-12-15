// docs/specs/010-palette/technology-icons.md "The caption reads in whole words": an icon's caption on the canvas.
import { afterEach, describe, expect, it } from 'vitest';
import {
  clearIconCaptionCache,
  iconCaptionBandClass,
  iconCaptionFit,
  iconCaptionTextSize,
} from './icon-caption-fit';

// Half a px a character at each px.
const at = (px: number) => (s: string) => s.length * px * 0.5;
const icon = { x: 0, y: 0, width: 96, height: 96 };

afterEach(() => clearIconCaptionCache());

describe('iconCaptionFit', () => {
  it('steps a word too wide for the band down a size rather than splitting it', () => {
    // Room 96 - 2 * 14 = 68; at 14px "Confluence" is 70 wide, at 13px 65.
    expect(iconCaptionFit(icon, 'Confluence', 'sm', 14, false, undefined, at)).toEqual({
      text: 'Confluence',
      px: 13,
    });
  });

  it('wraps only between words, each line kept as laid out', () => {
    const fit = iconCaptionFit(icon, 'Google Workspace', 'sm', 14, false, undefined, at);
    expect(fit?.text).toBe('Google\nWorkspace');
  });

  it('measures in the half-box a side caption has', () => {
    const fit = iconCaptionFit(
      { ...icon, width: 192, textAlignX: 'left', textAlignY: 'middle' },
      'Confluence',
      'sm',
      14,
      false,
      undefined,
      at,
    );
    expect(fit?.px).toBe(13);
  });

  it('leaves a caption being typed, at the Scale size, blank, or formatted as it is', () => {
    expect(iconCaptionFit(icon, 'Jira', 'sm', 14, true, undefined, at)).toBeNull();
    expect(iconCaptionFit(icon, 'Jira', 'scale', 14, false, undefined, at)).toBeNull();
    expect(iconCaptionFit(icon, '  ', 'sm', 14, false, undefined, at)).toBeNull();
    const richText = [{ text: 'Jira', bold: true }];
    expect(
      iconCaptionFit({ ...icon, richText }, 'Jira', 'sm', 14, false, undefined, at),
    ).toBeNull();
  });

  it("lays a caption out once with the page's measure, then reuses it", () => {
    const first = iconCaptionFit(icon, 'Notion', 'sm', 14, false, 'Inter');
    expect(first?.text).toBe('Notion');
    expect(iconCaptionFit(icon, 'Notion', 'sm', 14, false, 'Inter')).toBe(first);
  });

  it('forgets the oldest caption once the cache is full', () => {
    const first = iconCaptionFit(icon, 'w0', 'sm', 14, false, undefined);
    for (let i = 1; i <= 256; i++) iconCaptionFit(icon, `w${i}`, 'sm', 14, false, undefined);
    expect(iconCaptionFit(icon, 'w0', 'sm', 14, false, undefined)).not.toBe(first);
  });
});

describe('iconCaptionTextSize', () => {
  it('keeps the preset unless the fit stepped it down', () => {
    expect(iconCaptionTextSize(null, 'sm')).toBe('sm');
    expect(iconCaptionTextSize({ text: 'Jira', px: 14 }, 'sm')).toBe('sm');
    expect(iconCaptionTextSize({ text: 'Confluence', px: 13 }, 'sm')).toBe(13);
  });
});

describe('iconCaptionBandClass', () => {
  it('keeps a laid-out caption to its lines, and any other caption in whole words', () => {
    expect(iconCaptionBandClass('inset-x-0', { text: 'Jira', px: 14 })).toContain('whitespace-pre');
    expect(iconCaptionBandClass('inset-x-0', null)).toContain('[overflow-wrap:normal]');
  });
});
