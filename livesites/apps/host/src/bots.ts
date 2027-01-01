// Known bots and link previewers, by user agent (docs/specs/040-publishing/site-dashboard.md "What is counted"): what
// crawls, previews a shared link, watches uptime or fetches with a library. Some bots pass as people, so this is close,
// not exact. Pure; plain substrings, read once each.

/** Words a person's browser never says of itself, in lower case. */
const BOT_WORDS = [
  // Crawlers name themselves with one of these.
  'bot/',
  'bot;',
  'bot ',
  'bot)',
  'bot-',
  'bots',
  'crawl',
  'spider',
  'slurp',
  'archiver',
  'scrapy',
  'indexer',
  'feedfetcher',
  'mediapartners',
  'google-inspectiontool',
  'googleother',
  'google-extended',
  'adsbot',
  'bingpreview',
  'yandex.com/bots',
  'chatgpt-user',
  'oai-searchbot',
  'claude-user',
  'claude-web',
  'perplexity-user',
  'meta-externalagent',
  'meta-externalfetcher',
  'cohere-ai',
  // A shared link's preview.
  'facebookexternalhit',
  'facebookcatalog',
  'whatsapp',
  'skypeuripreview',
  'embedly',
  'vkshare',
  'quora link preview',
  'link preview',
  'outbrain',
  'tumblr/',
  'iframely',
  'mastodon/',
  'livesites-unfurl',
  // Uptime, speed and screenshots.
  'pingdom',
  'uptime',
  'statuscake',
  'site24x7',
  'newrelicpinger',
  'monitor',
  'lighthouse',
  'pagespeed',
  'gtmetrix',
  'ptst/',
  'headless',
  'phantomjs',
  'prerender',
  'selenium',
  'playwright',
  'puppeteer',
  // Libraries and command lines.
  'curl/',
  'wget',
  'python',
  'aiohttp',
  'httpx',
  'axios',
  'node-fetch',
  'undici',
  'go-http-client',
  'okhttp',
  'java/',
  'apache-httpclient',
  'libwww',
  'ruby',
  'guzzle',
  'postman',
  'insomnia',
  'httpie',
  'dart:io',
] as const;

/** Phones whose maker's name ends in "bot". */
const PEOPLE = ['cubot'] as const;

/** Whether a user agent is a known bot's, or says too little to be a browser's. */
export function isBot(userAgent: string | null): boolean {
  if (!userAgent) return true;
  // Every browser's user agent has begun with this since the nineties.
  let ua = userAgent.slice(0, 1024).toLowerCase();
  if (!ua.startsWith('mozilla/') && !ua.startsWith('opera/')) return true;
  for (const word of PEOPLE) ua = ua.replaceAll(word, '');
  return ua.endsWith('bot') || BOT_WORDS.some((w) => ua.includes(w));
}
