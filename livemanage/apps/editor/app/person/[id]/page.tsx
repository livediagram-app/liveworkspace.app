// People can't be listed when the site is built, so one placeholder page is, and the Worker answers every
// `/person/<id>` with it. The page reads the id from its address.
import PersonPage from './person-page';

export const generateStaticParams = async () => [{ id: 'placeholder' }];

export default function Page() {
  return <PersonPage />;
}
