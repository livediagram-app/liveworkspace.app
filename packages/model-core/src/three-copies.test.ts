import { describe, expect, it, vi } from 'vitest';
import { settled, slotsOf } from './three-copies';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables".

const never = () => false;
const slots = (
  mine: number[],
  after: number[],
  n: number,
  written: (i: number) => boolean = never,
  orderLeft = vi.fn(),
) => ({
  list: slotsOf(mine, after, n, written, orderLeft).map((s) => [s.mine, s.before, s.after]),
  orderLeft,
});

describe('slotsOf', () => {
  it('keeps what neither changed, drops what they removed, and puts what they added in its place', () => {
    expect(slots([0, 1, 2], [0, -1, 2], 3).list).toEqual([
      [0, 0, 0],
      [-1, -1, 1],
      [2, 2, 2],
    ]);
    expect(slots([0], [-1, 0], 1).list).toEqual([
      [-1, -1, 0],
      [0, 0, 1],
    ]);
  });

  it('brings back what only the older copy has, and drops what it lacks unless they wrote in it', () => {
    expect(slots([-1, 0], [0], 1).list).toEqual([
      [0, -1, -1],
      [1, 0, 0],
    ]);
    expect(slots([0], [0, 1], 2).list).toEqual([[0, 0, 0]]);
    expect(slots([0], [0, 1], 2, (i) => i === 1).list).toEqual([
      [0, 0, 0],
      [-1, 1, 1],
    ]);
  });

  it('keeps the order of whoever moved them, theirs when both did', () => {
    expect(slots([1, 0], [0, 1], 2).list).toEqual([
      [0, 1, 1],
      [1, 0, 0],
    ]);
    const theirs = slots([0, -1, 1], [1, 0], 2);
    expect(theirs.list).toEqual([
      [2, 1, 0],
      [0, 0, 1],
      [1, -1, -1],
    ]);
    expect(theirs.orderLeft).not.toHaveBeenCalled();
    expect(slots([1, 0], [1, 0], 2).orderLeft).toHaveBeenCalledOnce();
  });
});

describe('settled', () => {
  it('is theirs where they changed it, told when the older copy had its own', () => {
    const leave = vi.fn();
    expect(settled('mine', 'was', 'theirs', leave)).toBe('theirs');
    expect(leave).toHaveBeenCalledExactlyOnceWith('mine');
    expect(settled('was', 'was', 'theirs', leave)).toBe('theirs');
    expect(settled('theirs', 'was', 'theirs', leave)).toBe('theirs');
    expect(settled(undefined, 'was', 'theirs', leave)).toBe('theirs');
    expect(settled(undefined, undefined, 'theirs', leave)).toBe('theirs');
    expect(leave).toHaveBeenCalledOnce();
  });

  it('is the older copy where they did not, and theirs where it has none', () => {
    const leave = vi.fn();
    expect(settled('mine', 'was', 'was', leave)).toBe('mine');
    expect(settled('mine', 'was', undefined, leave)).toBe('mine');
    expect(settled(undefined, 'was', 'was', leave)).toBe('was');
    expect(leave).not.toHaveBeenCalled();
  });
});
