// livesites's own settings as liveworkspace.app shows them: generated from its Settings catalogue by
// deriveCatalogue (../catalogue.ts). Don't edit by hand: run its settings-site-catalogue test with
// UPDATE_SITE_CATALOGUE=1.
import type { AppCatalogue } from '../catalogue';

export const CATALOGUE: AppCatalogue = {
  shared: [
    {
      key: 'dockButtonNames',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'DockButtonNamesOn',
        off: 'DockButtonNamesOff',
      },
    },
    {
      key: 'middleMousePan',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'MiddleMousePanOn',
        off: 'MiddleMousePanOff',
      },
    },
    {
      key: 'notificationsEnabled',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotificationsOn',
        off: 'NotificationsOff',
      },
    },
    {
      key: 'notifyActionAssigned',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotifyActionAssignedOn',
        off: 'NotifyActionAssignedOff',
      },
    },
    {
      key: 'notifyComments',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotifyCommentsOn',
        off: 'NotifyCommentsOff',
      },
    },
    {
      key: 'notifyInviteResponse',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotifyInviteResponseOn',
        off: 'NotifyInviteResponseOff',
      },
    },
    {
      key: 'notifyMentions',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotifyMentionsOn',
        off: 'NotifyMentionsOff',
      },
    },
    {
      key: 'notifyMilestones',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotifyMilestonesOn',
        off: 'NotifyMilestonesOff',
      },
    },
    {
      key: 'notifyTips',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotifyTipsOn',
        off: 'NotifyTipsOff',
      },
    },
    {
      key: 'reduceMotion',
      on: true,
      off: false,
      fallback: false,
      event: {
        category: 'UI',
        on: 'ReduceMotionOn',
        off: 'ReduceMotionOff',
      },
    },
    {
      key: 'suggestNextApp',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'SuggestionsOn',
        off: 'SuggestionsOff',
      },
    },
    {
      key: 'telemetryEnabled',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'TelemetryOn',
        off: 'TelemetryOff',
      },
    },
  ],
  categories: [
    {
      id: 'panels',
      label: 'Panels',
      aliases: ['layers', 'quickStyle', 'map', 'collaborate'],
      tile: 'panels',
      rows: [
        {
          kind: 'toggle',
          id: 'collaboratePanelEnabled',
          label: 'Enable Collaborate Panel',
          description:
            "Lists the tab's comments and actions, behind a corner button that shows once there are some. Off, they still work on the elements.",
          keywords: 'collaborate comments threads actions tasks panel enable hide show turn off',
          section: 'Collaborate',
          key: 'collaboratePanelEnabled',
          on: true,
          off: false,
          fallback: true,
          event: {
            category: 'UI',
            on: 'CollaboratePanelOn',
            off: 'CollaboratePanelOff',
          },
        },
      ],
    },
    {
      id: 'designs',
      label: 'Explorer',
      aliases: ['/designs'],
      tile: 'folder',
      rows: [
        {
          kind: 'toggle',
          id: 'autoOpenExplorer',
          label: 'Automatically Open Explorer',
          description:
            'Opening the homepage while signed in takes you straight to your Explorer. A link to the homepage from inside the app still shows it.',
          keywords:
            'automatically open explorer redirect home homepage start landing skip straight',
          key: 'autoOpenExplorer',
          on: true,
          off: false,
          fallback: false,
          event: {
            category: 'UI',
            on: 'AutoOpenExplorerOn',
            off: 'AutoOpenExplorerOff',
          },
        },
        {
          kind: 'toggle',
          id: 'homeBanner',
          label: 'Show Home Banner',
          description:
            "The greeting, status pills and large search at the top of Explorer Home. When it's hidden, Home's search sits in the header, as on every other Explorer page.",
          keywords: 'home banner hero greeting welcome header top search explorer hide show close',
          key: 'homeBanner',
          on: true,
          off: false,
          fallback: true,
          event: {
            category: 'UI',
            on: 'HomeBannerOn',
            off: 'HomeBannerOff',
          },
        },
      ],
    },
    {
      id: 'notifications',
      label: 'Account › Notifications',
      tile: 'account',
      rows: [
        {
          kind: 'toggle',
          id: 'notifyDesignJoin',
          label: 'Someone Joins My Site',
          description: 'A new person opens one of your shared sites.',
          keywords: 'email join collaborator opened',
          section: 'Email',
          key: 'notifyDesignJoin',
          on: true,
          off: false,
          fallback: true,
          event: {
            category: 'UI',
            on: 'NotifyDesignJoinOn',
            off: 'NotifyDesignJoinOff',
          },
        },
      ],
    },
  ],
};
