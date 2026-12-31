'use client';

// One connected file, live, read with the reader's own access.
import type { ConnectedFile } from '@livepeople/people';
import { isLiveEmbedApp } from '@liveworkspace/element-model/live-item';
import { BRAND_APPS, BrandMark } from '@liveworkspace/brand';
import { useMenuButton } from '@liveworkspace/ui';
import {
  MenuActionRow,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { LiveEmbedView } from '@liveworkspace/workbench/components/live-embed/LiveEmbedView';
import { longDay } from '@/lib/person/dates';
import { useConnectedItems } from '@/lib/person/useConnectedItems';
import { GlyphButton } from './bits';
import { useCan, usePersonPage } from './context';
import * as Icon from './icons';
import { fileHref } from './SideCards';

export function FileEmbed({
  file,
  height,
  className = '',
}: {
  file: ConnectedFile;
  height: number;
  className?: string;
}) {
  const { person, as, change } = usePersonPage();
  const can = useCan();
  const menu = useMenuButton();
  const { loaded, byId } = useConnectedItems(person.files, as.who.id !== '');
  const item = byId.get(file.itemId);
  const { word, liveClass } = BRAND_APPS[file.app];
  const title = item ? item.title || 'Untitled' : loaded ? 'A File You Can’t Open' : 'Loading…';
  return (
    <section
      aria-label={title}
      style={{ height }}
      className={`flex min-w-0 flex-col overflow-hidden rounded-[14px] border border-edge bg-card shadow-card ${className}`}
    >
      <header className="flex items-center gap-3 border-b border-edge py-2.5 pr-1.5 pl-4">
        <BrandMark app={file.app} className="size-8 shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold text-ink">{title}</h3>
          <p className="truncate text-[13px] text-muted">
            <span className="font-semibold text-ink">
              <span className={liveClass}>live</span>
              {word}
            </span>
            {`, ${longDay(file.addedOn)}`}
          </p>
        </div>
        <GlyphButton label="More Options" {...menu.triggerProps}>
          <Icon.More />
        </GlyphButton>
        {menu.open && menu.trigger ? (
          <PortalMenu anchor={menu.trigger} onClose={menu.close}>
            <div className="min-w-44 py-1">
              <MenuActionRow
                plain
                icon={<Icon.Link size={16} />}
                label="Open"
                onClick={() => {
                  menu.close();
                  window.location.assign(fileHref(file));
                }}
              />
              {can('edit') ? (
                <MenuActionRow
                  plain
                  icon={<Icon.Close size={16} />}
                  label="Disconnect"
                  onClick={() => {
                    menu.close();
                    void change('DELETE', `files/${file.id}`);
                  }}
                />
              ) : null}
            </div>
          </PortalMenu>
        ) : null}
      </header>
      <div className="min-h-0 flex-1 bg-inner">
        {isLiveEmbedApp(file.app) ? (
          <LiveEmbedView
            liveItem={{ app: file.app, itemId: file.itemId }}
            liveName={item?.title}
            livePoster={undefined}
            hostName={person.name}
            canChoose={false}
            controlsAt="inside"
            chooseBy="button"
          />
        ) : (
          // A space and a site can't be shown inside another page.
          <a
            href={fileHref(file)}
            className="flex h-full flex-col items-center justify-center gap-3 text-sm font-medium text-ink hover:underline"
          >
            <BrandMark app={file.app} className="size-14" />
            {`Open in ${file.app}`}
          </a>
        )}
      </div>
    </section>
  );
}
