// Sign-Ups by Source on each app's Dashboard (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come
// from"): one member a channel, `Session·Attributed·<Channel>`, which every app's api sends with each sign-up. The
// channels are one closed list (@liveworkspace/attribution), so the stack is built from it, the same for every app.

import { SIGNUP_CHANNELS, SIGNUP_CHANNEL_TITLES } from '@liveworkspace/attribution';
import type { Metric, MetricStack } from './metric-series';

export const SIGN_UP_SOURCES: readonly Metric[] = SIGNUP_CHANNELS.map((channel) => ({
  category: 'Session',
  action: 'Attributed',
  type: channel,
  title: SIGNUP_CHANNEL_TITLES[channel],
}));

export const SIGN_UPS_BY_SOURCE: MetricStack = {
  stack: true,
  title: 'Sign-Ups by Source',
  blurb:
    'Each sign-up by the channel that first brought the browser here: a tagged link, the page it landed on, or the site that sent it. Not Known is a browser that kept no first touch, as when telemetry was off.',
  members: [...SIGN_UP_SOURCES],
};
