import { fileURLToPath } from 'node:url';
import { vi } from 'vitest';
import { categories } from '@liveworkspace/help-registry/slice/livemanage';
import { describeAppRouter } from '@liveworkspace/sites/app-router-testing';
import router from './index';

// The shared tests expect a pasted link to unfold, as it does in every other app. livemanage's never does
// (no-embed.test.ts), so here, and only here, the other apps' oEmbed step stands in for it.
vi.mock('./no-embed', async () => {
  const { createOEmbed } = await import('@liveworkspace/media/oembed');
  return { noEmbed: createOEmbed({ app: 'livemanage', untitled: 'Untitled Person' }) };
});

// The dispatch tests every app's router runs (@liveworkspace/sites/app-router-testing), against this one.
describeAppRouter({
  router,
  app: 'livemanage',
  editorBinding: 'EDITOR',
  apiItems: 'persons',
  pageSegment: 'person',
  signedInCookie: 'lpeople_signed_in',
  // `.href`: this worker's tsconfig loads two global `URL`s, and a string is the one argument both agree on.
  liveAppDir: fileURLToPath(new URL('../../editor/app', import.meta.url).href),
  helpCategorySlugs: categories.map((category) => category.slug),
  stagingTelemetryEnv: { TELEMETRY_DASHBOARD_URL: 'https://staging.liveworkspace.app/telemetry' },
});
