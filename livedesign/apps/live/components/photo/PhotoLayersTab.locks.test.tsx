// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setLayer, type PhotoLayer } from '@livedesign/photo-engine';
import { photoOf, pixelLayer } from '@/lib/photo-editor/photo-test-utils';
import { runPhotoAction } from '@/lib/photo-editor/photo-actions';
import { PhotoLayersTab } from './PhotoLayersTab';
import { photoView } from './photo-view-test-utils';

// docs/specs/031-photo/photo-layers.md "The model" and "The Layers tab".
afterEach(() => cleanup());

const shown = (layers: PhotoLayer[]) => {
  const made = photoView(photoOf(16, 12, layers), {});
  const ui = () => <PhotoLayersTab photo={made.view} onOpenAdjust={() => {}} others={() => []} />;
  const { rerender } = render(ui());
  return { ...made, again: () => rerender(ui()) };
};
const row = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}, `) });
const mask = { pixels: { tiles: {} } };

describe('a layer held by Lock All', () => {
  it('keeps its settings and is not deleted', () => {
    const { view, s, commits, toasts } = shown([
      pixelLayer('bg'),
      pixelLayer('a', { locks: { all: true }, mask, effects: { overlay: undefined } }),
    ]);
    expect(screen.getByRole('slider', { name: 'Opacity' })).toHaveProperty('disabled', false);
    expect(screen.getByRole('slider', { name: 'Opacity' }).closest('fieldset')?.disabled).toBe(
      true,
    );
    for (const id of ['clip', 'delete-mask', 'toggle-mask', 'invert-mask', 'delete-layer'])
      act(() => runPhotoAction(id, view));
    expect(commits).toEqual([]);
    expect(toasts).toEqual(Array(5).fill('a is locked.'));
    expect(s.photo.layers).toHaveLength(2);
  });

  it('is not deleted with its group', () => {
    const { view, commits } = shown([
      pixelLayer('bg'),
      pixelLayer('a', { parent: 'g', locks: { all: true } }),
      { id: 'g', name: 'g', layerKind: 'group' },
    ]);
    act(() => view.session!.choose('g'));
    act(() => runPhotoAction('delete-layer', view));
    expect(commits).toEqual([]);
  });

  it('may still be unlocked, hidden and renamed', () => {
    const { s } = shown([pixelLayer('bg'), pixelLayer('a', { locks: { all: true } })]);
    act(() => s.choose('a'));
    fireEvent.click(screen.getByRole('button', { name: 'Lock All' }));
    expect(s.layer('a')?.locks).toBeUndefined();
  });
});

describe('a group’s blend mode', () => {
  it('may be Normal, which is not its Pass Through', () => {
    const { s, again } = shown([
      pixelLayer('bg'),
      pixelLayer('a', { parent: 'g' }),
      { id: 'g', name: 'g', layerKind: 'group' },
    ]);
    act(() => s.choose('g'));
    again();
    fireEvent.click(screen.getByRole('button', { name: 'Blend Mode: Pass Through' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Normal' }));
    expect(s.layer('g')?.blend).toBe('normal');
    again();
    fireEvent.click(screen.getByRole('button', { name: 'Blend Mode: Normal' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pass Through' }));
    expect(s.layer('g')?.blend).toBeUndefined();
  });
});

describe('several layers chosen', () => {
  const three = () => shown([pixelLayer('a'), pixelLayer('b'), pixelLayer('c')]);

  it('lets one go on a Ctrl or Cmd press', () => {
    const { s, again } = three();
    fireEvent.click(row('a'));
    again();
    fireEvent.click(row('b'), { ctrlKey: true });
    again();
    expect(s.inHand()).toEqual(['a', 'b']);
    fireEvent.click(row('b'), { ctrlKey: true });
    expect(s.inHand()).toEqual(['a']);
  });

  it('lets them go when a layer outside them is taken up', () => {
    const { s, again } = three();
    fireEvent.click(row('a'));
    again();
    fireEvent.click(row('b'), { ctrlKey: true });
    act(() => s.choose('c'));
    expect(s.inHand()).toEqual(['c']);
  });
});

describe('a layer’s effects', () => {
  const fx = { stroke: { colour: '#000000', size: 3, position: 'outside' as const } };

  it('open from its fx mark', () => {
    const { s, again } = shown([pixelLayer('a', { effects: fx }), pixelLayer('b')]);
    fireEvent.click(screen.getByRole('button', { name: 'a effects' }));
    again();
    expect(s.active).toBe('a');
    expect(screen.getByRole('group', { name: 'Effects' })).toBeTruthy();
  });

  it('make no step to undo when one it has is chosen again', () => {
    const { s, commits, again } = shown([pixelLayer('b'), pixelLayer('a', { effects: fx })]);
    act(() => s.choose('a'));
    again();
    fireEvent.click(screen.getByRole('button', { name: 'Effects' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stroke' }));
    expect(commits).toEqual([]);
  });
});

it('steps over a folded group’s layers', () => {
  const { s, view } = shown([
    pixelLayer('bg'),
    pixelLayer('a', { parent: 'g' }),
    { id: 'g', name: 'g', layerKind: 'group', collapsed: true },
    pixelLayer('top'),
  ]);
  act(() => s.choose('g'));
  act(() => runPhotoAction('select-layer-below', view));
  expect(s.active).toBe('bg');
  act(() => s.commitStack(setLayer(s.photo, 'g', { collapsed: undefined }), 'Fold'));
  act(() => runPhotoAction('select-layer-above', view));
  expect(s.active).toBe('a');
});
