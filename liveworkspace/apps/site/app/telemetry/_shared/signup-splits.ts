// How people sign in, and whether new visitors are likely people, on each app's Dashboard (liveworkspace/docs/specs/
// 008-telemetry/telemetry.md "How people sign in" and "Likely real and likely bots"). Each member is one kind from its
// one shared list, so the stacks are the same for every app and another method adds itself.

import {
  METHOD_NOT_KNOWN,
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
    // Only when a method truly couldn't be read.
    hideEmpty: type === METHOD_NOT_KNOWN,
  }));

const SIGN_UPS_BY_METHOD: MetricStack = {
  stack: true,
  title: 'Sign-Ups by Method',
  blurb:
    'New liveworkspace accounts made from this app, each counted once, by the method that made it. The total isn’t this app’s sign-ups, which also count people who already had an account.',
  since: 'methods',
  members: byMethod('AccountCreated'),
};

const SIGN_INS_BY_METHOD: MetricStack = {
  stack: true,
  title: 'Sign-Ins by Method',
  blurb:
    'Each time someone signed in with a method from this app, counted once. The total isn’t this app’s sign-ins, which also count people who opened it already signed in.',
  since: 'methods',
  members: byMethod('AccountSignedIn'),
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
