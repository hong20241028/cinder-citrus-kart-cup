// The Cinder & Citrus circuits: three closed loops wound around a
// sleeping volcano, every one drivable forwards or in reverse —
// 3 circuits x 2 directions = 6 layouts. Every segment knows its
// curve, its height, what grows beside it, and the named corners
// are marked at their apexes so clean lines can be graded.

export const SEG_LEN = 200;          // world units per segment
export const ROAD_W = 2100;          // half the road width, world units
export const DRAW_SEGMENTS = 110;    // how far the camera sees
export const TOTAL_LAPS = 3;

const LENGTH = { short: 28, medium: 46, long: 68 };
const CURVE = { easy: 2, medium: 4, hard: 6 };

// Each circuit has its own palette, roadside mix and named corners.
// The corner names are handed out in order to the strongest apexes
// the builder finds, so every name sits on a real bend.
export const CIRCUITS = [
  {
    id: 'grove',
    name: 'Volcano Grove',
    tagline: 'Sunset climb, orange groves',
    seed: 20261223,
    roadside: [
      'citrusTree', 'citrusTree', 'citrusTree', 'agave', 'cinderRock',
      'bannerPole', 'citrusTree', 'stoneArch', 'agave', 'cinderRock',
    ],
    theme: {
      grass: ['#527a34', '#486e2e'],
      road: ['#403d47', '#38353f'],
      rumble: ['#f97316', '#fff7e8'],
      fog: '238,150,104',
      sky: ['#2b4c7e', '#7c5aa6', '#e86a5e', '#ffb35c'],
      hills: ['#7a4a56', '#4c5b3a'],
      ground: '#3d5228',
    },
    corners: [
      'Ember Hairpin', 'Citrus Chicane', 'Banner Bend', 'Caldera Climb',
      'Peel Corner', 'Grove Esses', 'Cinder Drop', 'Sunset Carousel',
      'Agave Alley', 'Lava Lip', 'Ashfall Sweep', 'Home Bend',
    ],
  },
  {
    id: 'ashfall',
    name: 'Ashfall Coast',
    tagline: 'Black sand, tight chicanes',
    seed: 20261224,
    roadside: [
      'cinderRock', 'agave', 'cinderRock', 'citrusTree', 'bannerPole',
      'cinderRock', 'agave', 'stoneArch', 'cinderRock', 'agave',
    ],
    theme: {
      grass: ['#3f5a52', '#354f47'],
      road: ['#34313d', '#2c2934'],
      rumble: ['#ff4f9a', '#fff7e8'],
      fog: '190,130,200',
      sky: ['#1d2440', '#4a3a6e', '#9a4a7e', '#e87a5e'],
      hills: ['#4a3550', '#33473e'],
      ground: '#2c4038',
    },
    corners: [
      'Black Sand Bend', 'Tidepool Turn', 'Ash Chicane', 'Emberfall Elbow',
      'Driftwood Dip', 'Violet Hairpin', 'Salt Flat Sweep', 'Cinder Teeth',
      'Dusk Carousel', 'Basalt Bend', 'Foam Corner', 'Lantern Turn',
    ],
  },
  {
    id: 'mesa',
    name: 'Citrus Mesa',
    tagline: 'Golden sweepers, mesa rim',
    seed: 20261225,
    roadside: [
      'stoneArch', 'citrusTree', 'bannerPole', 'agave', 'citrusTree',
      'bannerPole', 'cinderRock', 'citrusTree', 'stoneArch', 'agave',
    ],
    theme: {
      grass: ['#7a7a34', '#6b6c2e'],
      road: ['#4a4038', '#42382f'],
      rumble: ['#14b8a6', '#fff7e8'],
      fog: '255,190,110',
      sky: ['#3a6ea5', '#8a7ab8', '#f09a5e', '#ffd23e'],
      hills: ['#8a5a44', '#5f6136'],
      ground: '#565a2a',
    },
    corners: [
      'Mesa Rim', 'Golden Sweep', 'Archway Bend', 'Terrace Turn',
      'Sunspill Chicane', 'Coyote Corner', 'Rimrock Hairpin', 'Citrus Steps',
      'Banner Carousel', 'Dust Devil Dip', 'Amber Elbow', 'Summit Bend',
    ],
  },
];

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
    corner: null,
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

// The three layouts. Each is a different rhythm: the grove climbs and
// dives, the coast is tight and technical, the mesa is long sweepers.
function layRoads(segments, circuitIndex) {
  const { short: S, medium: M, long: L } = LENGTH;
  const { easy: E, medium: Md, hard: H } = CURVE;
  if (circuitIndex === 1) {
    // Ashfall Coast: short straights, hard alternating chicanes.
    addStraight(segments, M);
    addRoad(segments, S, S, S, H, 6);
    addRoad(segments, S, S, S, -H, -4);
    addRoad(segments, M, S, M, Md, 10);
    addStraight(segments, S, -8);
    addRoad(segments, S, M, S, -H, 12);
    addRoad(segments, S, S, M, E, -14);
    addRoad(segments, M, M, S, H, 4);
    addRoad(segments, S, S, S, -Md, -6);
    addStraight(segments, M, 8);
    addRoad(segments, M, S, M, -H, -10);
    addRoad(segments, S, M, S, Md, 14);
    addRoad(segments, S, S, S, -E, -4);
    addRoad(segments, M, M, M, H, -8);
    addStraight(segments, S);
    addRoad(segments, M, S, M, -Md, 6);
  } else if (circuitIndex === 2) {
    // Citrus Mesa: long fast sweepers and big elevation swings.
    addStraight(segments, L);
    addRoad(segments, L, L, M, Md, 18);
    addStraight(segments, M, 12);
    addRoad(segments, L, M, L, -Md, -20);
    addRoad(segments, M, L, M, E, 8);
    addRoad(segments, L, L, L, H, 24);      // rim climb
    addStraight(segments, M, -22);           // the long mesa drop
    addRoad(segments, L, M, M, -H, -6);
    addRoad(segments, M, M, L, Md, 12);
    addStraight(segments, L, -10);
    addRoad(segments, L, L, M, -Md, 16);
    addRoad(segments, M, S, M, H, -18);
    addStraight(segments, M);
    addRoad(segments, M, L, M, -E, 6);
  } else {
    // Volcano Grove: the original sunset circuit.
    addStraight(segments, M);
    addRoad(segments, M, M, S, E, 14);
    addRoad(segments, S, S, S, -Md, -6);
    addStraight(segments, S, 10);
    addRoad(segments, L, M, M, H, 22);      // volcano climb
    addRoad(segments, M, S, M, -E, -12);
    addRoad(segments, S, M, S, Md, 8);
    addStraight(segments, M, -18);          // the long descent
    addRoad(segments, M, L, M, -H, -8);     // grove sweeper
    addRoad(segments, S, S, S, E, 6);
    addRoad(segments, M, M, S, Md, -14);
    addStraight(segments, S);
    addRoad(segments, L, M, L, -Md, 10);
    addRoad(segments, S, S, M, H, -16);
    addStraight(segments, M);
    addRoad(segments, M, S, M, -E, 4);
  }
}

// Deterministic scatter so every visit grows the same grove.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function dressRoadside(segments, circuit) {
  const rand = seeded(circuit.seed);
  const mix = circuit.roadside;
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
      seg.sprites.push({ type: mix[Math.floor(rand() * mix.length)], offset: -(1.95 + rand() * 1.4) });
    }
    if (seg.index % 3 === 1) {
      seg.sprites.push({ type: mix[Math.floor(rand() * mix.length)], offset: 1.95 + rand() * 1.4 });
    }
    if (seg.index % 17 === 0) {
      seg.sprites.push({ type: 'citrusTree', offset: -(3.4 + rand()) });
      seg.sprites.push({ type: 'citrusTree', offset: 3.4 + rand() });
    }
  }
}

// Item boxes float in threes across the road, eleven rows a lap,
// spread by fraction so every circuit gets the same rhythm.
function placeItemBoxes(segments) {
  const rows = 11;
  for (let r = 0; r < rows; r++) {
    const at = Math.floor(((r + 0.55) / rows) * segments.length);
    segments[at].itemBox = { offsets: [-0.55, 0, 0.55], takenUntil: [0, 0, 0] };
  }
}

// Mark the strongest apexes as named corners. An apex is a local peak
// of |curve|; peaks closer than 80 segments merge into the stronger.
function nameCorners(segments, circuit) {
  const peaks = [];
  for (let i = 2; i < segments.length - 2; i++) {
    const c = Math.abs(segments[i].curve);
    if (c < 3.4) continue;
    if (c < Math.abs(segments[i - 1].curve) || c < Math.abs(segments[i + 1].curve)) continue;
    if (c < Math.abs(segments[i - 2].curve) || c < Math.abs(segments[i + 2].curve)) continue;
    peaks.push({ index: i, strength: c });
  }
  peaks.sort((a, b) => b.strength - a.strength);
  const chosen = [];
  for (const peak of peaks) {
    if (chosen.length >= circuit.corners.length) break;
    const tooClose = chosen.some((p) => {
      const d = Math.abs(p.index - peak.index);
      return Math.min(d, segments.length - d) < 80;
    });
    if (!tooClose) chosen.push(peak);
  }
  chosen.sort((a, b) => a.index - b.index);
  chosen.forEach((peak, i) => {
    segments[peak.index].corner = {
      name: circuit.corners[i % circuit.corners.length],
      apex: peak.index,
      strength: peak.strength,
    };
  });
  return chosen.length;
}

function buildForward(circuitIndex) {
  const circuit = CIRCUITS[circuitIndex] || CIRCUITS[0];
  const segments = [];
  layRoads(segments, circuitIndex);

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

  dressRoadside(segments, circuit);
  placeItemBoxes(segments);
  nameCorners(segments, circuit);
  return segments;
}

// Drive the same loop the other way: mirror every segment, flip its
// curve and its roadside, and keep the named corners (now taken in
// the opposite direction, which is exactly the point).
function reverseSegments(forward) {
  const n = forward.length;
  const boundaryY = forward.map((s) => s.y1);
  boundaryY.push(forward[n - 1].y2);
  const segments = [];
  for (let i = 0; i < n; i++) {
    const src = forward[n - 1 - i];
    segments.push({
      index: i,
      curve: -src.curve,
      y1: boundaryY[n - i],
      y2: boundaryY[n - i - 1],
      z1: i * SEG_LEN,
      z2: (i + 1) * SEG_LEN,
      sprites: src.sprites.map((s) => ({ type: s.type, offset: -s.offset })),
      itemBox: src.itemBox ? { offsets: [...src.itemBox.offsets], takenUntil: [0, 0, 0] } : null,
      corner: src.corner ? { name: src.corner.name, apex: i, strength: src.corner.strength } : null,
      alt: Math.floor(i / 3) % 2 === 0,
      screen: null,
    });
  }
  return segments;
}

export function buildTrack(circuitIndex = 0, reverse = false) {
  const forward = buildForward(circuitIndex);
  return reverse ? reverseSegments(forward) : forward;
}

// The named corners of a built track, in driving order.
export function cornerList(segments) {
  const corners = [];
  for (const seg of segments) {
    if (seg.corner) corners.push(seg.corner);
  }
  return corners.sort((a, b) => a.apex - b.apex);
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
