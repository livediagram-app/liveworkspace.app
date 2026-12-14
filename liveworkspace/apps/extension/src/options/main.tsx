import { createRoot } from 'react-dom/client';
import { Options } from './Options';
import { WELCOME_HASH, Welcome } from './Welcome';

// The first run opens Settings at #welcome (background onInstalled); any other visit is Settings itself.
createRoot(document.getElementById('root') as HTMLElement).render(
  location.hash === WELCOME_HASH ? <Welcome /> : <Options />,
);
