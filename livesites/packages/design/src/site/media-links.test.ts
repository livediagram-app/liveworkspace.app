// Which links a video or an embed may hold (docs/specs/030-site/video-and-embeds.md "Which links work").
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import {
  cardUrl,
  domainOf,
  parseVideoLink,
  playerSrc,
  safeCaptionsUrl,
  stillUrl,
  watchUrl,
  websiteUrl,
} from './media-links';

const ID = 'dQw4w9WgXcQ';

describe('a video link', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://m.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
  ])('reads YouTube: %s', (url) => {
    expect(parseVideoLink(url)).toEqual({
      provider: 'youtube',
      id: ID,
      url: `https://www.youtube.com/watch?v=${ID}`,
    });
  });

  it('keeps where a link starts', () => {
    expect(parseVideoLink(`https://youtu.be/${ID}?t=1m30s`)).toMatchObject({ start: 90 });
    expect(parseVideoLink(`https://youtu.be/${ID}?t=45`)).toMatchObject({ start: 45 });
    expect(parseVideoLink(`https://youtu.be/${ID}?t=soon`)).not.toHaveProperty('start');
  });

  it.each([
    ['https://vimeo.com/76979871', { id: '76979871' }],
    ['https://vimeo.com/76979871/8272103f6e', { id: '76979871', hash: '8272103f6e' }],
    [
      'https://player.vimeo.com/video/76979871?h=8272103f6e',
      { id: '76979871', hash: '8272103f6e' },
    ],
    ['https://vimeo.com/channels/staffpicks/76979871', { id: '76979871' }],
    ['https://vimeo.com/groups/shorts/videos/76979871', { id: '76979871' }],
  ])('reads Vimeo: %s', (url, want) => {
    expect(parseVideoLink(url)).toMatchObject({ provider: 'vimeo', ...want });
  });

  it('reads a video file by its path', () => {
    expect(parseVideoLink('https://cdn.example.com/a/film.MP4?v=2')).toMatchObject({
      provider: 'file',
      type: 'video/mp4',
    });
    expect(parseVideoLink('https://cdn.example.com/film.webm')).toMatchObject({
      type: 'video/webm',
    });
  });

  it.each([
    '',
    'film.mp4',
    'javascript:alert(1)//youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/@channel',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ"><script>',
    'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
    'https://vimeo.com/about',
    'https://vimeo.com/123',
    'http://cdn.example.com/film.mp4',
    'https://10.0.0.1/film.mp4',
    'https://localhost/film.mp4',
    'https://user:pass@cdn.example.com/film.mp4',
    'https://example.com/film.mov',
    'https://example.com/',
  ])('refuses %s', (url) => {
    expect(parseVideoLink(url)).toBeNull();
  });

  it('plays only from the two player addresses, by the id alone', () => {
    const youtube = playerSrc(parseVideoLink(`https://youtu.be/${ID}`)!, 45, true)!;
    expect(youtube).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
    expect(youtube).toContain('start=45');
    expect(youtube).toContain('cc_load_policy=1');
    const vimeo = playerSrc(parseVideoLink('https://vimeo.com/76979871/8272103f6e')!, 45)!;
    expect(vimeo).toMatch(/^https:\/\/player\.vimeo\.com\/video\/76979871\?h=8272103f6e/);
    expect(playerSrc(parseVideoLink('https://a.example.com/x.mp4')!)).toBeNull();
    expect(watchUrl(parseVideoLink(`https://youtu.be/${ID}`)!, 45)).toBe(
      `https://www.youtube.com/watch?v=${ID}&t=45s`,
    );
  });
});

describe('a website', () => {
  it('is https, public, on its usual port, and never ours', () => {
    expect(websiteUrl('https://tablebell.example.com/book')).toBe(
      'https://tablebell.example.com/book',
    );
    expect(websiteUrl('http://tablebell.example.com/book')).toBe(
      'https://tablebell.example.com/book',
    );
    for (const bad of [
      'https://www.livesites.app/live/x/',
      'https://www.liveplanner.app/project/1',
      'https://staging.livedocuments.app/',
      'https://127.0.0.1/',
      'https://8.8.8.8/',
      'https://intranet/',
      'https://shop.example.com:8443/',
      'https://bank.com@evil.example/',
      'data:text/html,x',
      'javascript:alert(1)',
    ])
      expect(websiteUrl(bad), bad).toBeNull();
  });

  it('gives a livehuddle Space a card', () => {
    expect(cardUrl('https://www.livehuddle.app/space/shared?s=ABC')).not.toBeNull();
    expect(cardUrl('javascript:alert(1)')).toBeNull();
  });

  it('reads as its domain', () => {
    expect(domainOf('https://www.tablebell.example/x')).toBe('tablebell.example');
    expect(domainOf('nonsense')).toBe('');
  });
});

describe('a still and captions', () => {
  it('keep https pictures, small rasters and WebVTT files only', () => {
    expect(stillUrl('https://i.ytimg.com/vi/x/hqdefault.jpg')).toBeDefined();
    expect(stillUrl('data:image/webp;base64,AAAA')).toBeDefined();
    expect(stillUrl('data:image/svg+xml;base64,AAAA')).toBeUndefined();
    expect(stillUrl(`data:image/webp;base64,${'A'.repeat(70_000)}`)).toBeUndefined();
    expect(stillUrl('http://a.example.com/x.jpg')).toBeUndefined();
    expect(safeCaptionsUrl('https://a.example.com/en.vtt')).toBeDefined();
    expect(safeCaptionsUrl('https://a.example.com/en.js')).toBeUndefined();
  });
});

describe('a very long link', () => {
  it('costs next to nothing, whatever it repeats', () => {
    const long = [
      `https://vimeo.com/${'channels/a/'.repeat(100_000)}`,
      `https://www.youtube.com/watch?v=${'A'.repeat(1_000_000)}`,
      `https://${'a.'.repeat(500_000)}com/film.mp4`,
      `https://vimeo.com/${'1'.repeat(1_900)}`,
      `https://youtu.be/${ID}?t=${'1h'.repeat(900)}`,
    ];
    const ms = cpuLeastMsOf(() => {
      for (const url of long) {
        parseVideoLink(url);
        websiteUrl(url);
        cardUrl(url);
        stillUrl(url);
      }
    });
    expect(ms).toBeLessThan(cpuBudgetMs(20));
  });
});
