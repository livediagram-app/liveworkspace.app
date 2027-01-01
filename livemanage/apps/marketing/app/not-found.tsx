import { Brand, PageNotFound, RAIL_CLEAR_PADDING } from '@/site';

// Next carries this page in every other page's payload, so it holds only the logo and the card.
export default function NotFound() {
  return (
    <>
      <header className={`mx-auto flex max-w-7xl items-center ${RAIL_CLEAR_PADDING} py-4`}>
        <Brand href="/" />
      </header>
      <PageNotFound />
    </>
  );
}
