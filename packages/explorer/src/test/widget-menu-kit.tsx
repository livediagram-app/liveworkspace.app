// A stand-in for the workbench's widget menu kit (@liveworkspace/workbench/components/widget-menu/explorer-panel), which
// this package can't import: the same contract (widget-menu-kit.ts), plain enough that the panel's own tests read what
// it asks the menu to show and press its rows. The workbench's tests cover the real menu and opener.
import type {
  PanelWidgetMenuKit,
  PanelWidgetMenuOpener,
  PanelWidgetMenuPoint,
  PanelWidgetMenuSource,
} from '../panel/widget-menu-kit';

const isMenuKey = (e: { key: string; shiftKey: boolean }) =>
  e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey);

function useTestOpener<K>(
  enabled: boolean,
  open: (key: K, at: PanelWidgetMenuPoint, el: HTMLElement, source: PanelWidgetMenuSource) => void,
): PanelWidgetMenuOpener<K> {
  return {
    onPointerDown: () => {},
    onContextMenu: (key, e) => {
      if (!enabled || e.defaultPrevented) return;
      e.preventDefault();
      open(key, { x: e.clientX, y: e.clientY }, e.currentTarget, 'pointer');
    },
    onKeyDown: (key, e, opts) => {
      const enter = !!opts?.enter && e.key === 'Enter' && e.target === e.currentTarget;
      if (!enabled || (!enter && !isMenuKey(e))) return false;
      e.preventDefault();
      open(key, { x: 0, y: 0 }, e.currentTarget, 'keyboard');
      return true;
    },
  };
}

export const TEST_WIDGET_MENU: PanelWidgetMenuKit = {
  useOpener: useTestOpener,
  Menu: ({ title, onCustomise, groups = [], onRemove, onClose }) => {
    const act = (fn: () => void) => () => {
      onClose();
      fn();
    };
    return (
      <div role="dialog" aria-label="Widget menu">
        <h2>{title}</h2>
        {onCustomise ? (
          <button type="button" onClick={act(onCustomise)}>
            Customise…
          </button>
        ) : null}
        {groups.flat().map((row) => (
          <button key={row.id} type="button" disabled={row.disabled} onClick={act(row.onSelect)}>
            {row.label}
          </button>
        ))}
        {onRemove ? (
          <button type="button" onClick={act(onRemove)}>
            Remove
          </button>
        ) : null}
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    );
  },
};
