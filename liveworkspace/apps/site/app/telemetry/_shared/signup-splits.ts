// How people sign in, and whether new visitors are likely people, on each app's Dashboard (liveworkspace/docs/specs/
// 008-telemetry/telemetry.md "How people sign in" and "Likely real and likely bots"). Each member is one kind from its
// one shared list, so the stacks are the same for every app and another method adds itself.

import {
  SIGN_IN_METHOD_TITLES,
  SIGN_IN_METHOD_TOKENS,
} from '@liveworkspace/auth-client/sign-in-methods';
import { VISITOR_KINDS } from '@liveworkspace/telemetry';
import type { Metric, MetricStack } from './metric-series';
import { methodLine } from './split-lines';

const byMethod = (action: string): Metric[] =>
  SIGN_IN_METHOD_TOKENS.map((type) => ({
    category: 'Session',
    action,
    type,
    title: SIGN_IN_METHOD_TITLES[type],
    line: methodLine(type),
  }));

const SIGN_UPS_BY_METHOD: MetricStack = {
  stack: true,
  title: 'Sign-Ups by Method',
  blurb:
    'Each sign-up by how the person signed in that time. Already Signed In is someone with a liveworkspace session open who came to this app for the first time.',
  members: byMethod('SignedUpWith'),
};

const SIGN_INS_BY_METHOD: MetricStack = {
  stack: true,
  title: 'Sign-Ins by Method',
  blurb:
    'Each sign-in by how the person signed in that time. Already Signed In is someone with a liveworkspace session open, so no method was used.',
  members: byMethod('SignedInWith'),
};

const NEW_VISITORS_BY_KIND: MetricStack = {
  stack: true,
  title: 'New Visitors, Real or Bot',
  blurb:
    'New visitors, split into likely real and likely bots. An estimate: a person on a VPN counts as real, and so does a bot that hides itself well.',
  members: VISITOR_KINDS.map(({ token, title }) => ({
    category: 'Participant',
    action: 'Judged',
    type: token,
    title,
  })),
};

export const SIGN_UP_SPLITS: MetricStack[] = [
  SIGN_UPS_BY_METHOD,
  SIGN_INS_BY_METHOD,
  NEW_VISITORS_BY_KIND,
];
