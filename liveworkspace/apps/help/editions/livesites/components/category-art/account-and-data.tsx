import { DocThumb } from '@liveworkspace/help-site/art/parts';
import { AccountAndDataArt as Scene } from '@liveworkspace/help-site/art/scenes/account-and-data';
import { MiniBlog, MiniLandingPage, MiniPortfolio } from '@liveworkspace/help-site/art/work';

// Account and Data: the shared scene (liveworkspace/docs/specs/017-help/help-centre.md "Category art"), with livesites's sites
// (a landing page, a portfolio and a blog) and its export formats (Exporting Tabs: PDF, PNG, SVG and JSON).
export function AccountAndDataArt() {
  return (
    <Scene
      formats={['PNG', 'SVG', 'PDF', 'JSON']}
      work={
        <>
          <DocThumb
            x={226}
            y={28}
            w={56}
            h={68}
            accent="brand"
            body={(b) => <MiniLandingPage {...b} />}
          />
          <DocThumb
            x={294}
            y={28}
            w={56}
            h={68}
            accent="violet"
            body={(b) => <MiniPortfolio {...b} />}
          />
          <DocThumb x={260} y={58} w={60} h={74} accent="brand" body={(b) => <MiniBlog {...b} />} />
        </>
      }
    />
  );
}
