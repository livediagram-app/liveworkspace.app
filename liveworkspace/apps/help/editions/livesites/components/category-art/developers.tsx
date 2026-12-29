import { CODE_TONES, DevelopersArt as Scene } from '@liveworkspace/help-site/art/scenes/developers';
import { MiniWireframe } from '@liveworkspace/help-site/art/work';

// Developers: the shared scene (liveworkspace/docs/specs/017-help/help-centre.md "Category art"). `POST /api/designs` with one tab
// from the `wireframe-mobile-app` template, and the phone screens it makes. The REST API still names a site by its
// stored kind, a design (livesites/docs/specs/015-api).
export function DevelopersArt() {
  return (
    <Scene
      path="/api/designs"
      body={[
        [
          ['"name"', CODE_TONES.key],
          [': ', CODE_TONES.punctuation],
          ['"Coffee app"', CODE_TONES.string],
          [',', CODE_TONES.punctuation],
        ],
        [
          ['"tabs"', CODE_TONES.key],
          [': [{ ', CODE_TONES.punctuation],
          ['"template"', CODE_TONES.key],
          [':', CODE_TONES.punctuation],
        ],
        [['  "wireframe-mobile-app"', CODE_TONES.string]],
        [['}]', CODE_TONES.punctuation]],
      ]}
      name="Coffee app"
      result={
        <>
          <MiniWireframe x={290} y={90} w={34} h={62} />
          <MiniWireframe x={330} y={90} w={34} h={62} />
        </>
      }
    />
  );
}
