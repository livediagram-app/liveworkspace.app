import { MoodLine } from './mood-line';
import { Portrait } from './Portrait';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The gold of a person's banner: deep enough that the cream line and the white name both read. */
export const BANNER =
  'bg-[#664b00] [background-image:radial-gradient(60%_120%_at_85%_0%,rgb(250_204_21/0.38),transparent_70%),radial-gradient(50%_100%_at_10%_10%,rgb(234_179_8/0.24),transparent_70%)]';

/** The top of a person's file: their year as a line, their portrait and what you typed about them. */
export function Banner({ tall = false, draw = false }: { tall?: boolean; draw?: boolean }) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl text-white ${BANNER} ${tall ? 'h-64' : 'h-48'}`}
    >
      <div className="absolute inset-x-0 top-3 flex justify-around px-2 text-[11px] font-medium text-[#f7ecc9]">
        {MONTHS.map((m, i) => (
          <span key={m} className={i % 2 ? 'hidden @2xl:block' : ''}>
            {m}
          </span>
        ))}
      </div>
      <MoodLine
        tone="cream"
        dots
        faces={[11, 17]}
        faceSize={26}
        draw={draw}
        className={`absolute inset-x-0 top-10 ${tall ? 'h-32' : 'h-22'}`}
      />
      <div className="absolute inset-x-4 bottom-4 flex items-end gap-3.5">
        <Portrait who="priya" className="size-16 shrink-0 rounded-xl ring-3 ring-[#fdf5c4]" />
        <div className="min-w-0 pb-0.5 [text-shadow:0_1px_8px_rgb(43_30_0/0.9)]">
          <p className="truncate text-xl font-bold tracking-tight">Priya Nair</p>
          <p className="truncate text-[13px] text-[#fdf5c4]">
            Senior Engineer, Storefront · Every 2 weeks
          </p>
        </div>
      </div>
    </div>
  );
}
