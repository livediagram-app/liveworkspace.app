// Real 3D's moments for the garden, water, fire, steam and lamp pieces (docs/specs/008-canvas/3d-engine.md "Moments",
// its table): leaves off a tree or a plant, butterflies off a planter, a pebble into the Pond and a coin into the
// Fountain, a fire's flare and sparks, steam or a cold puff, a lamp's flicker and a car's lamps.

import * as THREE from 'three';
import { KIND_HEIGHT, RISE } from '@/lib/real-3d/models/kit';
import { LAMP_SHADE_Z } from '@/lib/real-3d/models/lamps';
import { HAND_DRYER_Z } from '@/lib/real-3d/models/outdoor-boards';
import { wallY } from '@/lib/real-3d/models/outdoor-kit';
import { pondWaterHeight } from '@/lib/real-3d/models/pond';
import { fountainWaterZ, parkedCarLamps } from '@/lib/real-3d/models/rounded';
import {
  BALL_GEO,
  COIN_GEO,
  glowMaterial,
  inPlace,
  LEAF_GEO,
  litMaterial,
  pulse,
  rand,
  RING_GEO,
  rock,
  shiver,
  WING_GEO,
  type MomentAct,
  type MomentCtx,
  ringMaterial,
} from './moment-fx-kit';

/** Where the piece itself stands: the middle of its footprint, not of its box. */
const stand = (c: MomentCtx) =>
  c.p((c.f.foot.x0 + c.f.foot.x1) / 2, (c.f.foot.y0 + c.f.foot.y1) / 2);

function leaves(c: MomentCtx) {
  const { kind, away } = c;
  const tree = kind === 'tree';
  const { x: cx, y: cy } = stand(c);
  const n = tree ? 5 : 1;
  for (let i = 0; i < n; i++) {
    const mat = litMaterial(i === 2 ? 0xe2b33c : i % 2 ? 0x428c46 : 0x63ad5c);
    const leaf = new THREE.Mesh(LEAF_GEO, mat);
    leaf.scale.setScalar(tree ? 2.6 : 2);
    leaf.castShadow = true;
    const r0 = (tree ? 58 : 14) * (0.9 + rand(i + 1) * 0.15);
    // From the side of the crown facing you, so they fall in sight.
    const a0 = Math.atan2(-away.y, -away.x) + (rand(i + 7) - 0.5) * 2.2;
    const z0 = (tree ? 70 + rand(i + 3) * 35 : 34) * RISE;
    // A tree's drift out from its crown as they fall, so it never hides them; a plant's lands past its pot.
    const drift = tree
      ? { x: Math.cos(a0) * 14, y: Math.sin(a0) * 14 }
      : { x: away.x * 26, y: away.y * 26 };
    const delay = i * 0.08;
    c.add(
      leaf,
      mat,
      (t, o) => {
        const u = Math.max(0, (t - delay) / (1 - delay));
        o.position.set(
          cx + Math.cos(a0) * r0 + drift.x * u + Math.sin(u * 9 + i) * 5,
          cy + Math.sin(a0) * r0 * (tree ? 0.85 : 0.6) + drift.y * u,
          Math.max(0.5, z0 * (1 - u)),
        );
        o.rotation.set(u * 7 + i, u * 5, u * 9);
        return u < 0.8 ? 1 : (1 - u) / 0.2;
      },
      `leaf-${i}`,
    );
  }
}

function butterflies(c: MomentCtx) {
  const { away } = c;
  const { x: cx, y: cy } = stand(c);
  for (let i = 0; i < 2; i++) {
    const mat = litMaterial(i === 0 ? 0xf472b6 : 0xfde047);
    const fly = new THREE.Group();
    const l = new THREE.Mesh(WING_GEO, mat);
    const r = new THREE.Mesh(WING_GEO, mat);
    r.scale.x = -1;
    fly.add(l, r);
    fly.scale.setScalar(i === 0 ? 2.6 : 1.9);
    const delay = i * 0.25;
    c.add(
      fly,
      mat,
      (t, o) => {
        const u = Math.max(0, (t - delay) / (1 - delay));
        const flap = Math.sin(t * 90) * 0.9;
        l.rotation.y = flap;
        r.rotation.y = -flap;
        o.position.set(
          cx + away.x * u * 70 + Math.sin(u * 12) * 8,
          cy + away.y * u * 70 + Math.cos(u * 10) * 6,
          24 * RISE + u * 70 + Math.sin(u * 20) * 4,
        );
        return u === 0 ? 0 : u < 0.75 ? 1 : (1 - u) / 0.25;
      },
      `butterfly-${i}`,
    );
  }
}

/** A pebble (into the Pond) or a coin (into the Fountain) arcing in from your side, and two rings. */
function tossIn(c: MomentCtx) {
  const { kind, away, feet, box } = c;
  const coin = kind === 'fountain';
  let { cx, cy } = c;
  if (coin) {
    // Into the basin on your side, clear of the pedestal in its middle.
    const mid = stand(c);
    const dx = (feet?.x ?? mid.x - away.x) - mid.x;
    const dy = (feet?.y ?? mid.y - away.y) - mid.y;
    const d = Math.hypot(dx, dy) || 1;
    const out = ((c.f.foot.x1 - c.f.foot.x0) / 2) * 0.52;
    cx = mid.x + (dx / d) * out;
    cy = mid.y + (dy / d) * out * 0.8;
  }
  const mat = coin ? litMaterial(0xe0b13e) : litMaterial(0x9ca3af);
  const thing = new THREE.Mesh(coin ? COIN_GEO : BALL_GEO, mat);
  if (!coin) thing.scale.set(3.6, 3, 2.4);
  else thing.scale.setScalar(1.6);
  const sx = feet ? feet.x : cx - away.x * 40;
  const sy = feet ? feet.y : cy - away.y * 40;
  // The Pond's water lies below the floor (models/pond.ts).
  const water = coin ? fountainWaterZ(c.f) * RISE : pondWaterHeight(box.width, box.height);
  c.add(
    thing,
    mat,
    (t, o) => {
      const u = Math.min(1, t / 0.5);
      o.position.set(
        sx + (cx - sx) * u,
        sy + (cy - sy) * u,
        14 + 60 * u * (1 - u) * 1.4 + (water - 14) * u,
      );
      o.rotation.set(u * 12, u * 4, 0);
      return u < 1 ? 1 : 0;
    },
    coin ? 'coin' : 'pebble',
  );
  for (let i = 0; i < 2; i++) {
    const rm = ringMaterial(0xffffff);
    const ring = new THREE.Mesh(RING_GEO, rm);
    c.add(ring, rm, (t, o) => {
      const u = (t - 0.5 - i * 0.14) / 0.42;
      if (u <= 0) return 0;
      const r = 3 + u * (coin ? 12 : 30);
      o.position.set(cx, cy, water + 0.3);
      o.scale.set(r, r, 1);
      return Math.max(0, 0.95 * (1 - u));
    });
  }
}

/** Stoked: the flames flare up and settle, and sparks rise. */
function stoked(c: MomentCtx) {
  const campfire = c.kind === 'campfire';
  const baseZ = (campfire ? 8 : 13) * RISE;
  // A campfire's flames stand in its ring, the flare at their front; a fireplace's at the mouth of its firebox (models/outdoor.ts).
  const deep = campfire ? (c.f.foot.y0 + c.f.foot.y1) / 2 + 5 : c.f.foot.y1 - 3;
  const front = c.p(0, deep);
  const fm = glowMaterial(0xfb923c);
  const flare = new THREE.Mesh(BALL_GEO, fm);
  c.add(
    flare,
    fm,
    (t, o) => {
      const k = pulse(t, 0, 0.7);
      o.position.set(front.x, front.y, baseZ + 4 + k * 6);
      o.scale.set(6 + k * 4, 4 + k * 2, 5 + k * 9);
      return 0.55 * k;
    },
    'flare',
  );
  for (let i = 0; i < 10; i++) {
    const mat = glowMaterial(i % 3 ? 0xf59e0b : 0xfde047);
    const spark = new THREE.Mesh(BALL_GEO, mat);
    spark.scale.setScalar(1.4);
    const dx = (rand(i + 11) - 0.5) * 14;
    // Out of the fireplace's mouth, or anywhere over a campfire.
    const dy = (rand(i + 5) - (campfire ? 0.5 : -0.5)) * 8;
    const delay = rand(i + 2) * 0.35;
    c.add(spark, mat, (t, o) => {
      const u = (t - delay) / 0.6;
      if (u <= 0 || u >= 1) return 0;
      const at = c.q(dx + Math.sin(u * 8 + i) * 3, deep + dy);
      o.position.set(at.x, at.y, baseZ + u * 46);
      return 1 - u;
    });
  }
}

/**
 * Where a piece's puffs come from in its frame (model heights) and how far they go: up off a Kettle's spout where it
 * stands on its counter, down the front of a Fridge from its door, and down out of a Hand Dryer's nozzle.
 */
function puffsFrom(c: MomentCtx): { x: number; y: number; z: number; rise: number; out: number } {
  const { foot, D } = c.f;
  if (c.kind === 'fridge') return { x: 0, y: foot.y1 + 3, z: c.H * 0.6, rise: -34, out: 10 };
  if (c.kind === 'hand-dryer')
    return { x: 0, y: wallY(D) + 7, z: HAND_DRYER_Z - 5, rise: -24, out: 4 };
  return { x: 0, y: 0, z: KIND_HEIGHT['kitchen-counter']! + c.H + 3, rise: 22, out: 0 };
}

/** Puffs of steam or air: soft white balls rising (a Fridge's and a Hand Dryer's sinking) and spreading. */
function puffs(c: MomentCtx) {
  const { kind } = c;
  const from = puffsFrom(c);
  for (let i = 0; i < 3; i++) {
    const mat = glowMaterial(kind === 'fridge' ? 0xdbeafe : 0xffffff);
    const puff = new THREE.Mesh(BALL_GEO, mat);
    const delay = i * 0.18;
    c.add(
      puff,
      mat,
      (t, o) => {
        const u = (t - delay) / 0.55;
        if (u <= 0 || u >= 1) return 0;
        const at = c.q(from.x + Math.sin(u * 5 + i) * 3, from.y + from.out * u);
        o.position.set(at.x, at.y, from.z * RISE + from.rise * u);
        o.scale.setScalar(1.5 + u * 4);
        return 0.6 * (1 - u);
      },
      `puff-${i}`,
    );
  }
}

/** The lamp flickers: a warm halo round its shade goes off and on twice, then stays a beat. */
function flicker(c: MomentCtx) {
  const { kind, f, H } = c;
  const z = (LAMP_SHADE_Z[kind] ?? H) * RISE;
  const r = kind === 'floor-lamp' ? 20 : 12;
  const at = c.p(
    kind === 'desk-lamp' ? 9 : 0,
    kind === 'floor-lamp' ? (f.foot.y0 + f.foot.y1) / 2 : 0,
  );
  const mat = glowMaterial(0xffe2a0);
  const halo = new THREE.Mesh(BALL_GEO, mat);
  c.add(
    halo,
    mat,
    (t, o) => {
      o.position.set(at.x, at.y, z);
      o.scale.setScalar(r);
      const off = (t > 0.1 && t < 0.22) || (t > 0.34 && t < 0.44);
      return off
        ? 0
        : 0.32 * Math.sin(Math.min(1, t / 0.08) * (Math.PI / 2)) * (t > 0.6 ? (1 - t) / 0.4 : 1);
    },
    'halo',
  );
}

/** Unlocked: the car nearest you flashes its lamps twice. */
function headlamps(c: MomentCtx) {
  const { feet } = c;
  const cars = parkedCarLamps(c.f);
  const far = (x: number) => {
    const at = c.p(x, 0);
    return feet ? Math.hypot(at.x - feet.x, at.y - feet.y) : 0;
  };
  const pick = far(cars[0]!.x) <= far(cars[1]!.x) ? cars[0]! : cars[1]!;
  for (const [x, y, z] of pick.lamps) {
    const p = c.p(x, y);
    const mat = glowMaterial(0xfff7cc);
    const lamp = new THREE.Mesh(BALL_GEO, mat);
    c.add(lamp, mat, (t, o) => {
      o.position.set(p.x, p.y, z * RISE);
      const on = (t > 0.05 && t < 0.22) || (t > 0.34 && t < 0.51);
      o.scale.setScalar(on ? 5 : 0.01);
      return on ? 0.85 : 0;
    });
  }
}

export const NATURE_ACTS = {
  tree: { motion: rock(0.07), bits: leaves },
  plant: { motion: shiver(), bits: leaves },
  'outdoor-plant': { motion: shiver(), bits: butterflies },
  pond: { motion: inPlace, bits: tossIn },
  fountain: { motion: inPlace, bits: tossIn },
  fireplace: { motion: inPlace, bits: stoked },
  campfire: { motion: inPlace, bits: stoked },
  kettle: { motion: shiver(), bits: puffs },
  fridge: { motion: inPlace, bits: puffs },
  'hand-dryer': { motion: shiver(), bits: puffs },
  'floor-lamp': { motion: rock(0.1), bits: flicker },
  'table-lamp': { motion: inPlace, bits: flicker },
  'desk-lamp': { motion: inPlace, bits: flicker },
  'car-park': { motion: inPlace, bits: headlamps },
} satisfies Record<string, MomentAct>;
