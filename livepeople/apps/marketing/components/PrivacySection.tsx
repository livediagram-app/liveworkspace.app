import {
  DataIsYoursArt,
  EncryptedArt,
  NoSaleArt,
  NoTrackersArt,
  OpenSourceArt,
  PrivateByDefaultArt,
} from '@liveworkspace/marketing-site/components/privacy/PrivacyArt';
import {
  PrivacySection as Section,
  type PrivacyPromise,
} from '@liveworkspace/marketing-site/components/privacy/PrivacySection';

// livepeople's own six. The shared set (privacy-promises.tsx) describes share links anyone can open, which
// a person never has.
const PROMISES: readonly PrivacyPromise[] = [
  {
    title: 'Yours until you share it',
    description:
      'In your own space, only you can open a person’s file. Before you share one, livepeople says how many records will be seen, and by whom.',
    art: <PrivateByDefaultArt />,
  },
  {
    title: 'No public links',
    description:
      'Every link to a person needs signing in and access. Nobody’s file can be published, embedded or posted to the Community.',
    art: <EncryptedArt />,
  },
  {
    title: 'Never sold, never used for training',
    description:
      'We don’t sell or trade what you write, and it is not used to train AI models. Nothing about a person is a source for AI in any of our apps.',
    art: <NoSaleArt />,
  },
  {
    title: 'No third-party analytics',
    description:
      'We count a few anonymous events from a fixed list of words, on our own service, and publish the totals. None can carry a name or a note.',
    art: <NoTrackersArt />,
  },
  {
    title: 'Take it or delete it',
    description:
      'Export a person as one JSON file with every record in it. Delete a record, a person or your account whenever you like.',
    art: <DataIsYoursArt noun="person" />,
  },
  {
    title: 'Open source',
    description:
      'The editor, the API and this site are on GitHub under the MIT licence, so what we say here can be checked against the code.',
    art: <OpenSourceArt />,
  },
];

export const PrivacySection = () => <Section promises={PROMISES} maker="a notebook" />;
