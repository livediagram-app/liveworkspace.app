'use client';
// A picture's switch, Picture, Video or Embed, and a video's and an embed's settings (docs/specs/030-site/
// video-and-embeds.md "In the editor", site-editor.md "Right panel"). What it is, is the same at every size, so it is
// set on the Desktop base; its shape and an embed's height may differ at each.
import { useState } from 'react';
import { Button, builtMarkup, htmlProps, isComposingKey } from '@livesites/ui';
import {
  artSvg,
  clock,
  clockSeconds,
  domainOf,
  embedLoads,
  embedName,
  FILE_KIND,
  MEDIA_LIMITS,
  parseVideoLink,
  safeCaptionsUrl,
  themeVariables,
  videoPoster,
  type MediaMode,
  type NodeProps,
  type SiteEmbed,
  type SiteVideo,
} from '@livesites/design/site';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import type { PropEditor } from '../SiteDesignPanel';
import { setSiteEditor, siteEditorState } from '../site-editor-store';
import { PanelSection } from '../site-ui';
import { Field, INPUT, MoreOptions, PictureChoice, SwitchField } from '../design/fields';
import { ImageField } from '../design/ImageField';
import { StepSlider, stepReadout } from '../design/StepSlider';
import {
  showAllTabs,
  SHARE_WORDS,
  shareErrorWords,
  stopSharing,
  type FileEmbed,
} from './media-edits';

const HINT = 'text-[12px] leading-snug text-slate-600 dark:text-slate-300';

/** A choice in words: PictureChoice's tiles with their words for a picture. */
function WordChoice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
}) {
  return (
    <PictureChoice
      label={label}
      value={value}
      options={options.map(([v, words]) => ({
        value: v,
        label: words,
        picture: <span className="px-1 text-xs font-medium">{words}</span>,
      }))}
      onChange={onChange}
    />
  );
}

/** Opens Add a Video or Add an Embed on the selected picture. */
function openFor(editor: PropEditor, mode: MediaMode, choosing = false) {
  const { selection } = siteEditorState();
  if (selection)
    setSiteEditor({
      mediaFor: { sectionId: selection.sectionId, nodeId: editor.node.id, mode, choosing },
    });
}

export function MediaSwitch({ base }: { base: PropEditor }) {
  const { media, video, embed } = base.props;
  return (
    <PanelSection title="Shows">
      <Field label="Shows" editor={base} inside>
        <WordChoice<'picture' | MediaMode>
          label="Shows"
          value={media ?? 'picture'}
          options={[
            ['picture', 'Picture'],
            ['video', 'Video'],
            ['embed', 'Embed'],
          ]}
          onChange={(v) => {
            if (v === 'picture') base.set({ media: undefined });
            // One it held before comes back; with none, its window asks for one, and the picture stays until then.
            else if (v === 'video' ? video : embed) base.set({ media: v });
            else openFor(base, v);
          }}
        />
      </Field>
    </PanelSection>
  );
}

/** A line of words kept as it is left (Enter or a press elsewhere), Escape putting it back. */
function Line({
  label,
  value,
  placeholder,
  max,
  type = 'text',
  onSave,
  read = (v) => v,
}: {
  label: string;
  value: string;
  placeholder?: string;
  max?: number;
  type?: 'text' | 'url';
  onSave: (v: string) => void;
  /** What is typed as it is kept, or null for something it can't be. */
  read?: (typed: string) => string | null;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const end = () => {
    if (draft === null) return;
    const kept = draft.trim() ? read(draft.trim()) : '';
    setBad(kept === null);
    if (kept !== null && kept !== value) onSave(kept);
    if (kept !== null) setDraft(null);
  };
  return (
    <label className="mb-3 block last:mb-0">
      <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <input
        type={type}
        className={INPUT}
        value={draft ?? value}
        placeholder={placeholder}
        maxLength={max}
        aria-invalid={bad || undefined}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={end}
        onKeyDown={(e) => {
          if (isComposingKey(e.nativeEvent)) return;
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape' && draft !== null) {
            e.stopPropagation();
            setDraft(null);
            setBad(false);
          }
        }}
      />
      {bad ? (
        <span role="alert" className="mt-1 block text-xs text-amber-700 dark:text-amber-300">
          That can&rsquo;t be used here.
        </span>
      ) : null}
    </label>
  );
}

function Card({
  editor,
  src,
  name,
  line,
  onReplace,
  onRemove,
}: {
  editor: PropEditor;
  src: string | undefined;
  name: string;
  line: string;
  onReplace: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="block h-[66px] w-[88px] shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-900/10 dark:bg-slate-800 dark:ring-white/10">
        {src ? (
          <img src={src} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : (
          <span
            aria-hidden
            className="block size-full [&>svg]:block [&>svg]:size-full"
            style={themeVariables(editor.site.theme)}
            {...htmlProps(builtMarkup(artSvg(editor.props.art ?? 'blob', editor.node.id)))}
          />
        )}
      </span>
      <div className="w-0 min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-slate-900 dark:text-slate-100">
          {name}
        </p>
        <p className="truncate text-xs text-slate-600 dark:text-slate-300">{line}</p>
        <div className="mt-1.5 flex gap-1.5">
          <Button variant="secondary" size="xs" onClick={onReplace}>
            Replace
          </Button>
          <Button variant="ghost" size="xs" onClick={onRemove}>
            Remove
          </Button>
        </div>
      </div>
    </div>
  );
}

function StillPicture({
  base,
  own,
  from,
  onChange,
}: {
  base: PropEditor;
  own: boolean;
  from: string;
  onChange: (own: boolean) => void;
}) {
  return (
    <Field label="Still Picture">
      <WordChoice
        label="Still Picture"
        value={own ? 'own' : 'source'}
        options={[
          ['source', from],
          ['own', 'My Own'],
        ]}
        onChange={(v) => onChange(v === 'own')}
      />
      {own ? (
        <div className="mt-3">
          <ImageField editor={base} />
        </div>
      ) : null}
    </Field>
  );
}

const WHERE = 'On a free address it opens in a new tab. On your own domain it';

function VideoControls({ base, video }: { base: PropEditor; video: SiteVideo }) {
  const link = parseVideoLink(video.url);
  const set = (patch: Partial<SiteVideo>) => base.set({ video: { ...video, ...patch } });
  const file = link?.provider === 'file';
  const from =
    link?.provider === 'youtube' ? 'YouTube' : link?.provider === 'vimeo' ? 'Vimeo' : 'Video file';
  const time = (v: string) => (clockSeconds(v) === null ? null : v);
  return (
    <PanelSection title="Video">
      <Card
        editor={base}
        src={videoPoster(video)}
        name={video.title ?? 'No title'}
        line={[from, video.length ? clock(video.length) : null].filter(Boolean).join(' · ')}
        onReplace={() => openFor(base, 'video')}
        onRemove={() => base.set({ media: undefined, video: undefined })}
      />
      <Line
        label="Title"
        value={video.title ?? ''}
        max={MEDIA_LIMITS.title}
        placeholder="Say what it is, for screen readers"
        onSave={(title) => set({ title: title || undefined })}
      />
      <StillPicture
        base={base}
        own={!!video.own}
        from="From the Video"
        onChange={(own) => set({ own: own || undefined })}
      />
      <Field label="When Played">
        <WordChoice
          label="When Played"
          value={video.large ? 'large' : 'place'}
          options={[
            ['place', 'In Place'],
            ['large', 'Opens Large'],
          ]}
          onChange={(v) => set({ large: v === 'large' || undefined })}
        />
      </Field>
      <MoreOptions label="Start, Captions and Length">
        <Line
          label="Starts At"
          value={video.start ? clock(video.start) : ''}
          placeholder="0:00"
          read={time}
          onSave={(v) => set({ start: clockSeconds(v) || undefined })}
        />
        <Line
          label="Length"
          value={video.length ? clock(video.length) : ''}
          placeholder="4:12"
          read={time}
          onSave={(v) => set({ length: clockSeconds(v) || undefined })}
        />
        {file ? (
          <Line
            label="Captions File (WebVTT)"
            type="url"
            value={video.captions ?? ''}
            placeholder="https://example.com/film.vtt"
            read={(v) => safeCaptionsUrl(v) ?? null}
            onSave={(v) => set({ captions: v || undefined })}
          />
        ) : (
          <SwitchField
            label="Captions On From the Start"
            hint="Where the video has them. A visitor can always turn them on."
            checked={!!video.captionsOn}
            onChange={(on) => set({ captionsOn: on || undefined })}
          />
        )}
      </MoreOptions>
      <p className={`mt-3 ${HINT}`}>
        {file
          ? 'Publishing keeps a copy of the file, up to 25 MB, so it plays on every address.'
          : `${WHERE} plays here. Nothing is asked of ${from} until a visitor presses play.`}
      </p>
    </PanelSection>
  );
}

const HEIGHTS = [0, 320, 400, 480, 560, 640, 720, 800, 960, 1200].map((h) =>
  h ? { value: h, label: `${h}`, detail: 'px' } : { value: 0, label: 'Its Shape' },
);
const nearest = (px: number | undefined) =>
  px
    ? HEIGHTS.slice(1).reduce(
        (best, h) => (Math.abs(h.value - px) < Math.abs(best - px) ? h.value : best),
        320,
      )
    : 0;

function EmbedControls({
  editor,
  base,
  embed,
}: {
  editor: PropEditor;
  base: PropEditor;
  embed: SiteEmbed;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const write = (next: SiteEmbed) => base.set({ embed: next });
  // The one shape of an edit, whichever of the three it is.
  const set = (patch: Record<string, unknown>) => write({ ...embed, ...patch });
  const file = embed.kind === 'file' ? embed : null;
  const share = async (run: (e: FileEmbed) => Promise<FileEmbed>) => {
    if (!file || busy) return;
    setBusy(true);
    setFailed(null);
    try {
      write(await run(file));
    } catch (error) {
      const words = shareErrorWords(error);
      setFailed(
        words === SHARE_WORDS.notAllowed
          ? 'Ask someone who can share this file to change it.'
          : words,
      );
    } finally {
      setBusy(false);
    }
  };
  const height = nearest(editor.props.mediaHeight);
  return (
    <PanelSection title="Embed">
      <Card
        editor={base}
        src={embed.poster}
        name={embedName(embed)}
        line={
          file ? `${FILE_KIND[file.app]} in ${file.app}` : domainOf((embed as { url: string }).url)
        }
        onReplace={() => openFor(base, 'embed', !!file)}
        onRemove={() => base.set({ media: undefined, embed: undefined })}
      />
      <Line
        label="Title"
        value={embed.title ?? ''}
        max={MEDIA_LIMITS.title}
        placeholder="Say what it is, for screen readers"
        onSave={(title) => set({ title: title || undefined })}
      />
      <StillPicture
        base={base}
        own={!!embed.own}
        from={file ? 'From the File' : 'From the Website'}
        onChange={(own) => set({ own: own || undefined })}
      />
      {embed.kind === 'card' ? (
        <p className={HINT}>
          A link card: {domainOf(embed.url)} can&rsquo;t be shown inside another site, so it opens
          in a new tab.
        </p>
      ) : (
        <>
          <Field label="Loads">
            <WordChoice
              label="Loads"
              value={embedLoads(embed)}
              options={[
                ['press', 'When Pressed'],
                ['near', 'As It Nears'],
              ]}
              onChange={(load) => set({ load })}
            />
          </Field>
          {embed.kind === 'web' ? (
            <Line
              label="Button"
              value={embed.button ?? ''}
              max={MEDIA_LIMITS.button}
              placeholder={`Open ${embedName(embed)}`}
              onSave={(button) => set({ button: button || undefined })}
            />
          ) : (
            <Field label="Tabs">
              <WordChoice
                label="Tabs"
                value={embed.tab ? 'one' : 'all'}
                options={[
                  ['one', 'This Tab Only'],
                  ['all', 'All Tabs'],
                ]}
                onChange={(v) => {
                  // One tab is chosen in the file's own list; every tab is a change to its link.
                  if (v === 'one') openFor(base, 'embed', true);
                  else void share((e) => showAllTabs(e, indexClient));
                }}
              />
            </Field>
          )}
          <Field
            label="Height"
            k="mediaHeight"
            editor={editor}
            readout={stepReadout(HEIGHTS, height)}
          >
            <StepSlider
              label="Height"
              value={height}
              steps={HEIGHTS}
              onChange={(h) => editor.set({ mediaHeight: h || undefined })}
            />
          </Field>
          <SwitchField
            label="Name and Open Link"
            checked={embed.bar !== false}
            onChange={(on) => set({ bar: on ? undefined : false })}
          />
          <p className={`mt-3 ${HINT}`}>
            {embed.kind === 'web' ? 'This website may set its own cookies when it opens. ' : ''}
            {WHERE} opens here.
          </p>
          {file ? (
            <div className="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className={HINT}>
                {file.code
                  ? 'Anyone who visits the site can see this file.'
                  : "This file isn't shared any more, so visitors see a message in its place. Choose it again with Replace."}
              </p>
              {file.code ? (
                <Button
                  variant="secondary"
                  size="xs"
                  className="mt-2"
                  disabled={busy}
                  onClick={() => void share((e) => stopSharing(e, indexClient))}
                >
                  Stop Sharing
                </Button>
              ) : null}
            </div>
          ) : null}
          {failed ? (
            <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">
              {failed}
            </p>
          ) : null}
        </>
      )}
    </PanelSection>
  );
}

/** The settings of the video or embed a picture holds, or how to give it one. */
export function MediaControls({ editor, base }: { editor: PropEditor; base: PropEditor }) {
  const { media, video, embed }: NodeProps = base.props;
  if (media === 'video' && video)
    return <VideoControls key={video.url} base={base} video={video} />;
  if (media === 'embed' && embed)
    return (
      <EmbedControls
        key={embed.kind === 'file' ? embed.itemId : embed.url}
        editor={editor}
        base={base}
        embed={embed}
      />
    );
  if (!media) return null;
  return (
    <PanelSection title={media === 'video' ? 'Video' : 'Embed'}>
      <Button className="w-full" onClick={() => openFor(base, media)}>
        {media === 'video' ? 'Add a Video' : 'Add an Embed'}
      </Button>
      <p className={`mt-2 ${HINT}`}>Until then the published page shows the picture.</p>
    </PanelSection>
  );
}
