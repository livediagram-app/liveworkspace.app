import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AI_CREDITS_FREE, AI_CREDITS_PRO, dailyAiLimitWording } from './ai-credits-words';

// The one help centre states built-in AI limits in monthly AI credits (Work Tracker 1954). A daily figure may
// appear only as an abuse ceiling, or as what a server with subscriptions off keeps, and says so in the same line;
// and every "N on Free, M a member on Pro" it writes next to AI credits is what the tiers say.
const HELP_APP = join(__dirname, '../../../../liveworkspace/apps/help/app');

function articles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? articles(join(dir, e.name))
      : e.name === 'page.mdx'
        ? [join(dir, e.name)]
        : [],
  );
}

const lines = articles(HELP_APP).flatMap((file) =>
  readFileSync(file, 'utf8')
    .split('\n')
    .map((text, i) => ({ where: `${file.slice(HELP_APP.length)}:${i + 1}`, text })),
);
const QUALIFIED =
  /subscriptions off|abuse ceiling|runaway|older daily limits|only bound|stops? runaway/i;

describe('help articles on built-in AI limits', () => {
  it('states a daily limit only as an abuse ceiling or as a server without subscriptions', () => {
    const bare = lines
      .filter(
        (l) =>
          /built-in/i.test(l.text) &&
          dailyAiLimitWording(l.text).length > 0 &&
          !QUALIFIED.test(l.text),
      )
      .map((l) => `${l.where}: ${l.text.slice(0, 120)}`);
    expect(bare).toEqual([]);
  });

  it('writes the credit allowances the tiers hold', () => {
    const stated = lines
      .filter((l) => /AI credits?/i.test(l.text))
      .flatMap((l) =>
        [
          ...l.text.matchAll(
            /(\d[\d,]*) (?:a month )?on Free, (\d[\d,]*) a member (?:a month )?on Pro/g,
          ),
        ].map((m) => ({ where: l.where, free: m[1], pro: m[2] })),
      );
    expect(stated.length).toBeGreaterThan(10);
    for (const s of stated) {
      expect(s, s.where).toMatchObject({
        free: String(AI_CREDITS_FREE),
        pro: String(AI_CREDITS_PRO),
      });
    }
  });
});
