// The Cinder & Citrus circuit: a closed loop of road segments wound
// around a sleeping volcano, through orange groves and black-sand flats.
// Every segment knows its curve, its height and what grows beside it.

export const SEG_LEN = 200;          // world units per segment
export const ROAD_W = 2100;          // half the road width, world units
export const DRAW_SEGMENTS = 110;    // how far the camera sees
export const TOTAL_LAPS = 3;

const LENGTH = { short: 28, medium: 46, long: 68 };
const CURVE = { easy: 2, medium: 4, hard: 6 };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].y2;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    y1: lastY(segments),
    y2: y,
    z1: n * SEG_LEN,
    z2: (n + 1) * SEG_LEN,
    sprites: [],
    itemBox: null,
    alt: Math.floor(n / 3) % 2 === 0,
    screen: null,
  });
}

function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

// One stretch of road: curve and height ease in, hold, then ease out.
function addRoad(segments, enter, hold, leave, curve, height) {
  const startY = lastY(segments);
  const endY = startY + height * SEG_LEN * 0.16;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, curve * (n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, curve * (1 - n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function addStraight(segments, count, height = 0) {
  addRoad(segments, count, count, count, 0, height);
}

// Deterministic scatter so every visit grows the same grove.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const ROADSIDE = [
  'citrusTree', 'citrusTree', 'citrusTree', 'agave', 'cinderRock',
  'bannerPole', 'citrusTree', 'stoneArch', 'agave', 'cinderRock',
];

function dressRoadside(segments) {
  const rand = seeded(20261223);
  for (const seg of segments) {
    const nearStart = seg.index < 14 || seg.index > segments.length - 10;
    if (nearStart) {
      if (seg.index % 4 === 0) {
        seg.sprites.push({ type: 'bannerPole', offset: -1.55 });
        seg.sprites.push({ type: 'bannerPole', offset: 1.55 });
      }
      continue;
    }
    if (seg.index % 3 === 0) {
      seg.sprites.push({ type: ROADSIDE[Math.floor(rand() * ROADSIDE.length)], offset: -(1.95 + rand() * 1.4) });
    }
    if (seg.index % 3 === 1) {
      seg.sprites.push({ type: ROADSIDE[Math.floor(rand() * ROADSIDE.length)], offset: 1.95 + rand() * 1.4 });
    }
    if (seg.index % 17 === 0) {
      seg.sprites.push({ type: 'citrusTree', offset: -(3.4 + rand()) });
      seg.sprites.push({ type: 'citrusTree', offset: 3.4 + rand() });
    }
  }
}

// Item boxes float in threes across the road at set points of the lap.
function placeItemBoxes(segments) {
  const rows = [90, 260, 430, 600, 770, 940, 1110, 1280, 1450, 1620, 1790];
  for (const at of rows) {
    if (at >= segments.length) continue;
    segments[at].itemBox = { offsets: [-0.55, 0, 0.55], takenUntil: [0, 0, 0] };
  }
}

export function buildTrack() {
  const segments = [];
  addStraight(segments, LENGTH.medium);                       // start / finish straight
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.short, CURVE.easy, 14);
  addRoad(segments, LENGTH.short, LENGTH.short, LENGTH.short, -CURVE.medium, -6);
  addStraight(segments, LENGTH.short, 10);
  addRoad(segments, LENGTH.long, LENGTH.medium, LENGTH.medium, CURVE.hard, 22);   // volcano climb
  addRoad(segments, LENGTH.medium, LENGTH.short, LENGTH.medium, -CURVE.easy, -12);
  addRoad(segments, LENGTH.short, LENGTH.medium, LENGTH.short, CURVE.medium, 8);
  addStraight(segments, LENGTH.medium, -18);                  // the long descent
  addRoad(segments, LENGTH.medium, LENGTH.long, LENGTH.medium, -CURVE.hard, -8);   // grove sweeper
  addRoad(segments, LENGTH.short, LENGTH.short, LENGTH.short, CURVE.easy, 6);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.short, CURVE.medium, -14);
  addStraight(segments, LENGTH.short);
  addRoad(segments, LENGTH.long, LENGTH.medium, LENGTH.long, -CURVE.medium, 10);
  addRoad(segments, LENGTH.short, LENGTH.short, LENGTH.medium, CURVE.hard, -16);
  addStraight(segments, LENGTH.medium);
  addRoad(segments, LENGTH.medium, LENGTH.short, LENGTH.medium, -CURVE.easy, 4);

  // Close the loop: ease the height back to the start line's level.
  const drift = lastY(segments);
  const tail = Math.min(90, segments.length);
  for (let i = 0; i < tail; i++) {
    const seg = segments[segments.length - tail + i];
    const t = (i + 1) / tail;
    seg.y1 -= drift * (i / tail);
    seg.y2 -= drift * t;
  }
  segments[segments.length - 1].y2 = segments[0].y1;

  dressRoadside(segments);
  placeItemBoxes(segments);
  return segments;
}

export function segmentAt(segments, z) {
  const total = segments.length * SEG_LEN;
  const wrapped = ((z % total) + total) % total;
  return segments[Math.floor(wrapped / SEG_LEN) % segments.length];
}

// A little outline of the whole circuit for the HUD minimap, traced by
// integrating each segment's curve into a heading.
export function trackOutline(segments) {
  const points = [];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  for (const seg of segments) {
    heading += seg.curve * 0.0042;
    x += Math.cos(heading);
    y += Math.sin(heading);
    if (seg.index % 6 === 0) points.push({ x, y, index: seg.index });
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const spanX = (maxX - minX) || 1;
  const spanY = (maxY - minY) || 1;
  return points.map((p) => ({
    index: p.index,
    x: (p.x - minX) / spanX,
    y: (p.y - minY) / spanY,
  }));
}
