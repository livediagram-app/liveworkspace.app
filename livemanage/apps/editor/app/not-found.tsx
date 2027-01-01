'use client';

// In dev the static server answers `/person/<id>` with this page, since only the placeholder is built; the Worker rewrites it
// in production. So it draws the editor for a person's address and says so for any other.
import PersonPage from './person/[id]/person-page';

export default function NotFound() {
  return <PersonPage />;
}
