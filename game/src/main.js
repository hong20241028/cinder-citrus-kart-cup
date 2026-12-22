// Cinder & Citrus Kart Cup — a complete kart racer in the browser.
// Eight karts on a grid, three laps around a volcano grove circuit,
// item crates, drift boosts, peels, bubbles and a finish to cross first.
// Keyboard and mouse, synthesized sound, no network, no libraries.

import { buildTrack, segmentAt, trackOutline, SEG_LEN, ROAD_W, DRAW_SEGMENTS, TOTAL_LAPS } from './track.js';
import { RACERS, drawKart, drawItemBox, drawPeel, drawRoadside, drawBackdrop } from './kart-art.js';
import { KartAudio } from './audio.js';

const W = 1280;
const H = 800;
const CAMERA_HEIGHT = 1080;
const CAMERA_DEPTH = 0.92;
const PLAYER_MAX_SPEED = 9650;
const BOOST_SPEED = 12600;
const OFFROAD_SPEED = 4300;

const ITEMS = {
  chili: { name: 'Chili Boost', icon: '🌶', blurb: 'A mouthful of volcano heat: big speed, briefly.' },
  bubble: { name: 'Bubble Shield', icon: '🫧', blurb: 'One bump or peel just pops the bubble.' },
  peel: { name: 'Citrus Peel', icon: '🍊', blurb: 'Drop it behind you. Someone will find it.' },
  starfruit: { name: 'Golden Starfruit', icon: '⭐', blurb: 'Boost and shield together. Rare and smug.' },
};

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new KartAudio();
const segments = buildTrack();
const LAP_LENGTH = segments.length * SEG_LEN;
const outline = trackOutline(segments);
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const selftestMode = params.get('selftest') === '1';

const state = {
  mode: 'title',            // title | countdown | racing | paused | finished
  time: 0,                  // wall-clock animation time
  raceTime: 0,
  countdown: 0,
  countdownShown: 4,
  player: null,
  rivals: [],
  peels: [],
  particles: [],
  confetti: [],
  message: '',
  messageUntil: 0,
  toast: '',
  toastUntil: 0,
  backdropShift: 0,
  shake: 0,
  place: 8,
  finalPlace: null,
  buttons: [],
  stats: { pickups: 0, itemsUsed: 0, bumps: 0, drifts: 0 },
  autopilot: false,
};

const keys = new Set();
let mouseSteer = 0;
let mouseDownAt = null;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function approach(v, target, step) {
  if (v < target) return Math.min(target, v + step);
  return Math.max(target, v - step);
}
function formatTime(t) {
  if (!isFinite(t) || t == null) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}

function makePlayer() {
  return {
    progress: 0, x: 0.45, speed: 0, steerVisual: 0,
    lapIndex: 0, lapStart: 0, lapTimes: [], bestLap: null,
    item: null, itemHeldFor: 0, boostUntil: 0, shieldUntil: 0,
    spinUntil: 0, driftCharge: 0, drifting: false, bumpCooldownUntil: 0,
    finished: false, finishTime: null,
  };
}

function makeRivals() {
  // Grid slots, front row first. The player starts 8th, back right,
  // with the whole field to hunt down over three laps.
  const slots = [
    { progress: 2400, x: -0.45 }, { progress: 2400, x: 0.45 },
    { progress: 1600, x: -0.45 }, { progress: 1600, x: 0.45 },
    { progress: 800, x: -0.45 }, { progress: 800, x: 0.45 },
    { progress: 60, x: -0.45 },
  ];
  const topSpeeds = [8720, 8640, 8580, 8500, 8430, 8360, 8280];
  return slots.map((slot, i) => ({
    racer: RACERS[i + 1],
    number: i + 2,
    progress: slot.progress,
    x: slot.x,
    lane: slot.x,
    speed: 0,
    maxSpeed: topSpeeds[i],
    phase: i * 1.37 + 0.6,
    spinUntil: 0,
    finished: false,
    finishTime: null,
    peelTimer: 14 + i * 7,
  }));
}

function resetRace() {
  state.player = makePlayer();
  state.rivals = makeRivals();
  state.peels = [];
  state.particles = [];
  state.confetti = [];
  state.raceTime = 0;
  state.place = 8;
  state.finalPlace = null;
  state.stats = { pickups: 0, itemsUsed: 0, bumps: 0, drifts: 0 };
  for (const seg of segments) {
    if (seg.itemBox) seg.itemBox.takenUntil = [0, 0, 0];
  }
}

function showMessage(text, seconds = 2.2) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}
function showToast(text, seconds = 2.4) {
  state.toast = text;
  state.toastUntil = state.time + seconds;
}

function startRace(skipCountdown = false) {
  resetRace();
  audio.resume();
  audio.startEngine();
  if (skipCountdown) {
    state.mode = 'racing';
  } else {
    state.mode = 'countdown';
    state.countdown = 3.6;
    state.countdownShown = 4;
  }
}

function currentPlace() {
  const p = state.player;
  let place = 1;
  for (const r of state.rivals) {
    if (r.finished && (!p.finished || r.finishTime <= p.finishTime)) place++;
    else if (!r.finished && r.progress > p.progress) place++;
  }
  return place;
}

function standings() {
  const rows = [
    { racer: RACERS[0], progress: state.player.progress, finished: state.player.finished, finishTime: state.player.finishTime, you: true },
    ...state.rivals.map((r) => ({ racer: r.racer, progress: r.progress, finished: r.finished, finishTime: r.finishTime, you: false })),
  ];
  rows.sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  return rows;
}

function grantItem() {
  const place = currentPlace();
  const roll = Math.random();
  let kind = 'chili';
  if (place <= 2) kind = roll < 0.45 ? 'peel' : roll < 0.8 ? 'bubble' : 'chili';
  else if (place <= 5) kind = roll < 0.4 ? 'chili' : roll < 0.65 ? 'bubble' : roll < 0.9 ? 'peel' : 'starfruit';
  else kind = roll < 0.45 ? 'chili' : roll < 0.7 ? 'starfruit' : roll < 0.9 ? 'bubble' : 'peel';
  state.player.item = kind;
  state.player.itemHeldFor = 0;
  state.stats.pickups++;
  showToast(`${ITEMS[kind].name}!  Space / click item to use`);
  audio.pickup();
}

function useItem() {
  const p = state.player;
  if (state.mode !== 'racing' || !p.item) return;
  const kind = p.item;
  p.item = null;
  state.stats.itemsUsed++;
  if (kind === 'chili') {
    p.boostUntil = state.raceTime + 2.6;
    showToast('CHILI BOOST!');
  } else if (kind === 'starfruit') {
    p.boostUntil = state.raceTime + 3.2;
    p.shieldUntil = state.raceTime + 6;
    showToast('GOLDEN STARFRUIT!');
  } else if (kind === 'bubble') {
    p.shieldUntil = state.raceTime + 9;
    showToast('Bubble shield up');
  } else if (kind === 'peel') {
    state.peels.push({ progress: p.progress - 520, x: p.x, owner: 'you', born: state.raceTime });
    showToast('Peel dropped!');
  }
  audio.useItem(kind);
}

function spinPlayer() {
  const p = state.player;
  if (state.raceTime < p.shieldUntil) {
    p.shieldUntil = 0;
    showToast('The bubble took that one!');
    audio.bump();
    return;
  }
  p.spinUntil = state.raceTime + 1.5;
  p.speed *= 0.32;
  state.shake = Math.max(state.shake, 0.45);
  showToast('You spun out!');
  audio.spin();
}

function updatePlayer(dt, input) {
  const p = state.player;
  const seg = segmentAt(segments, p.progress);
  const speedRatio = p.speed / PLAYER_MAX_SPEED;
  const boosting = state.raceTime < p.boostUntil;
  const spinning = state.raceTime < p.spinUntil;
  const offroad = Math.abs(p.x) > 1.02;

  let steer = input.steer;
  if (spinning) steer = 0;
  const wantDrift = input.drift && steer !== 0 && speedRatio > 0.42 && !offroad && !spinning;
  if (wantDrift) {
    if (!p.drifting) state.stats.drifts++;
    p.drifting = true;
    p.driftCharge = Math.min(1.6, p.driftCharge + dt);
    steer *= 1.6;
    if (Math.random() < 0.75) spawnDust(steer);
  } else {
    if (p.drifting && p.driftCharge > 0.55) {
      p.boostUntil = Math.max(p.boostUntil, state.raceTime + 0.7 + p.driftCharge * 0.8);
      showToast('Drift boost!');
      audio.useItem('chili');
    }
    p.drifting = false;
    p.driftCharge = 0;
  }

  p.x += steer * dt * (0.35 + 1.35 * Math.min(1, speedRatio + 0.25));
  // The curve throws the kart outward; steering is how you argue back.
  p.x -= seg.curve * speedRatio * speedRatio * dt * 0.145;
  p.x = clamp(p.x, -2.35, 2.35);
  p.steerVisual = lerp(p.steerVisual, steer, Math.min(1, dt * 9));

  let maxSpeed = boosting ? BOOST_SPEED : PLAYER_MAX_SPEED;
  if (offroad && !boosting) maxSpeed = OFFROAD_SPEED;
  if (spinning) maxSpeed = 1500;
  if (input.throttle && !spinning) {
    p.speed = approach(p.speed, maxSpeed, (boosting ? 7600 : 4700) * dt);
  } else if (input.brake) {
    p.speed = approach(p.speed, 0, 9800 * dt);
  } else {
    p.speed = approach(p.speed, Math.min(p.speed, maxSpeed), 2600 * dt);
    if (p.speed > maxSpeed) p.speed = approach(p.speed, maxSpeed, 5200 * dt);
  }
  if (offroad && p.speed > OFFROAD_SPEED && !boosting) {
    p.speed = approach(p.speed, OFFROAD_SPEED, 6400 * dt);
    if (Math.random() < 0.5) spawnDust(0);
    state.shake = Math.max(state.shake, 0.12);
  }

  const before = p.progress;
  p.progress += p.speed * dt;
  state.backdropShift += seg.curve * speedRatio * dt * 26;

  // Lap line crossings.
  const lapIndex = Math.floor(p.progress / LAP_LENGTH);
  if (lapIndex > p.lapIndex && !p.finished) {
    const lapTime = state.raceTime - p.lapStart;
    if (p.lapIndex >= 0 && state.raceTime > 4) {
      p.lapTimes.push(lapTime);
      p.bestLap = p.bestLap == null ? lapTime : Math.min(p.bestLap, lapTime);
    }
    p.lapStart = state.raceTime;
    p.lapIndex = lapIndex;
    if (p.progress >= TOTAL_LAPS * LAP_LENGTH) {
      finishRace();
    } else if (lapIndex === TOTAL_LAPS - 1) {
      showMessage('FINAL LAP!', 2.6);
      audio.lap(true);
    } else if (lapIndex > 0) {
      showMessage(`LAP ${lapIndex + 1} / ${TOTAL_LAPS}`, 2.0);
      audio.lap(false);
    }
  }
  if (before < TOTAL_LAPS * LAP_LENGTH && p.progress >= TOTAL_LAPS * LAP_LENGTH && !p.finished) {
    finishRace();
  }

  if (p.item) p.itemHeldFor += dt;

  // Item crates on this segment.
  const here = segmentAt(segments, p.progress);
  if (here.itemBox && !p.item) {
    here.itemBox.offsets.forEach((offset, i) => {
      if (!p.item && state.raceTime >= here.itemBox.takenUntil[i] && Math.abs(p.x - offset) < 0.38) {
        here.itemBox.takenUntil[i] = state.raceTime + 9;
        grantItem();
      }
    });
  }

  // Rival contact: a nudge if shielded or boosting, a speed tax if not.
  for (const r of state.rivals) {
    const gap = r.progress - p.progress;
    if (Math.abs(gap) < 330 && Math.abs(r.x - p.x) < 0.34 && state.raceTime >= p.bumpCooldownUntil) {
      p.bumpCooldownUntil = state.raceTime + 0.9;
      state.stats.bumps++;
      if (state.raceTime < p.shieldUntil || boosting) {
        r.spinUntil = state.raceTime + 1.7;
        showToast(`${r.racer.name} got bounced!`);
        audio.bump();
      } else if (p.speed > r.speed) {
        p.speed = Math.max(r.speed * 0.72, p.speed * 0.62);
        p.x += (p.x < r.x ? -0.16 : 0.16);
        state.shake = Math.max(state.shake, 0.3);
        showToast(`Bumped ${r.racer.name}!`);
        audio.bump();
      }
    }
  }

  // Peels bite everyone except their owner, briefly.
  for (const peel of state.peels) {
    if (peel.owner === 'you' && state.raceTime - peel.born < 4) continue;
    if (Math.abs(peel.progress - p.progress) < 280 && Math.abs(peel.x - p.x) < 0.34 && !spinning) {
      peel.progress = -1e12;
      spinPlayer();
    }
  }
  state.peels = state.peels.filter((peel) => peel.progress > p.progress - LAP_LENGTH * 0.6);
}

function updateRivals(dt) {
  const p = state.player;
  for (const r of state.rivals) {
    const seg = segmentAt(segments, r.progress);
    const spinning = state.raceTime < r.spinUntil;
    let target = r.maxSpeed * (1 - Math.abs(seg.curve) * 0.011);
    // Gentle rubber-banding keeps the pack honest but beatable.
    const gap = r.progress - p.progress;
    if (gap > 16000) target *= 0.965;
    if (gap < -16000) target *= 1.03;
    if (spinning) target = 1600;
    if (r.finished) target = Math.min(target, 5200);
    r.speed = approach(r.speed, target, (spinning ? 7000 : 2500) * dt);
    r.progress += r.speed * dt;

    let lane = r.lane + Math.sin(state.raceTime * 0.32 + r.phase) * 0.38;
    for (const peel of state.peels) {
      const ahead = peel.progress - r.progress;
      if (ahead > 0 && ahead < 1500 && Math.abs(peel.x - r.x) < 0.45) {
        lane = peel.x + (r.x <= peel.x ? -0.75 : 0.75);
      }
      if (Math.abs(peel.progress - r.progress) < 280 && Math.abs(peel.x - r.x) < 0.34 && !spinning) {
        peel.progress = -1e12;
        r.spinUntil = state.raceTime + 1.7;
        if (Math.abs(r.progress - p.progress) < 9000) showToast(`${r.racer.name} found a peel!`);
      }
    }
    r.x = approach(r.x, clamp(lane, -0.82, 0.82), dt * 0.55);

    // Rivals occasionally drop a peel for whoever is behind them.
    r.peelTimer -= dt;
    if (r.peelTimer <= 0) {
      r.peelTimer = 20 + Math.random() * 18;
      if (!r.finished && r.progress > p.progress && r.progress - p.progress < 26000) {
        state.peels.push({ progress: r.progress - 520, x: r.x, owner: r.racer.name, born: state.raceTime });
      }
    }

    if (!r.finished && r.progress >= TOTAL_LAPS * LAP_LENGTH) {
      r.finished = true;
      r.finishTime = state.raceTime;
    }
  }
}

function finishRace() {
  const p = state.player;
  p.finished = true;
  p.finishTime = state.raceTime;
  state.finalPlace = currentPlace();
  state.mode = 'finished';
  audio.stopEngine();
  audio.fanfare(state.finalPlace === 1);
  spawnConfetti(state.finalPlace === 1 ? 220 : 90);
}

function spawnDust(steer) {
  state.particles.push({
    x: W / 2 + (Math.random() - 0.5) * 220 - steer * 90,
    y: H - 88 + Math.random() * 26,
    vx: -steer * 130 + (Math.random() - 0.5) * 70,
    vy: -30 - Math.random() * 60,
    life: 0.55, age: 0, size: 9 + Math.random() * 16,
    color: 'rgba(214,178,138,',
  });
}

function spawnConfetti(count) {
  const colors = ['#ff7a1a', '#ffd23e', '#14b8a6', '#ff4f9a', '#3e7bfa', '#ffffff'];
  for (let i = 0; i < count; i++) {
    state.confetti.push({
      x: Math.random() * W, y: -30 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90, vy: 130 + Math.random() * 190,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
      w: 7 + Math.random() * 8, h: 4 + Math.random() * 6,
      color: colors[i % colors.length],
    });
  }
}

function readInput() {
  if (state.autopilot) return autopilotInput();
  let steer = mouseSteer;
  if (keys.has('arrowleft') || keys.has('a')) steer -= 1;
  if (keys.has('arrowright') || keys.has('d')) steer += 1;
  return {
    steer: clamp(steer, -1, 1),
    throttle: keys.has('arrowup') || keys.has('w') || mouseDownAt != null,
    brake: keys.has('arrowdown') || keys.has('s'),
    drift: keys.has('shift'),
  };
}

// The self-test drives the same physics a person does: aim for the next
// item crate when one is near, otherwise hold a racing line.
function autopilotInput() {
  const p = state.player;
  const seg = segmentAt(segments, p.progress);
  let targetX = clamp(-seg.curve * 0.055, -0.55, 0.55);
  const hereIndex = Math.floor((p.progress % LAP_LENGTH) / SEG_LEN);
  for (let ahead = 0; ahead < 46; ahead++) {
    const s = segments[(hereIndex + ahead) % segments.length];
    if (s.itemBox) {
      const live = s.itemBox.offsets.filter((_, i) => state.raceTime >= s.itemBox.takenUntil[i]);
      if (live.length) targetX = live[0];
      break;
    }
  }
  if (p.item && p.itemHeldFor > 0.8) useItem();
  return {
    steer: clamp((targetX - p.x) * 2.4 - seg.curve * 0.035, -1, 1),
    throttle: true,
    brake: false,
    drift: Math.abs(seg.curve) >= 6 && Math.abs(p.x) < 0.8,
  };
}

function update(dt) {
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 1.6);
  for (const pt of state.particles) {
    pt.age += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy -= 26 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.age < pt.life);
  for (const c of state.confetti) {
    c.x += c.vx * dt + Math.sin(state.time * 3 + c.rot) * 24 * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    if (c.y > H + 30) { c.y = -30; c.x = Math.random() * W; }
  }

  if (state.mode === 'countdown') {
    state.countdown -= dt;
    const shown = Math.ceil(state.countdown - 0.6);
    if (shown !== state.countdownShown && shown >= 0) {
      state.countdownShown = shown;
      audio.beep(shown === 0);
    }
    if (state.countdown <= 0) {
      state.mode = 'racing';
      showMessage('GO!', 1.1);
    }
    return;
  }
  if (state.mode !== 'racing') return;

  state.raceTime += dt;
  const input = readInput();
  updatePlayer(dt, input);
  if (state.mode === 'racing') updateRivals(dt);
  state.place = currentPlace();
  audio.setEngine(state.player.speed / BOOST_SPEED, state.raceTime < state.player.boostUntil);
}

// ---------- rendering ----------

function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function projectSegment(seg, cameraZ, cameraX, cameraY, loopOffset, xAcc, dx) {
  const relZ1 = seg.z1 + loopOffset - cameraZ;
  const relZ2 = seg.z2 + loopOffset - cameraZ;
  const scale1 = CAMERA_DEPTH / Math.max(60, relZ1);
  const scale2 = CAMERA_DEPTH / Math.max(60, relZ2);
  return {
    relZ1, relZ2,
    x1: W / 2 + scale1 * (0 - (cameraX - xAcc)) * W / 2,
    y1: H / 2 - scale1 * (seg.y1 - cameraY) * H / 2,
    w1: scale1 * ROAD_W * W / 2,
    x2: W / 2 + scale2 * (0 - (cameraX - xAcc - dx)) * W / 2,
    y2: H / 2 - scale2 * (seg.y2 - cameraY) * H / 2,
    w2: scale2 * ROAD_W * W / 2,
    scale1,
  };
}

function drawRoad() {
  const p = state.player;
  const cameraBack = state.mode === 'title' ? 2650 : state.mode === 'countdown' ? 1750 : 1180;
  const cameraZ = p.progress - cameraBack;
  const playerSeg = segmentAt(segments, p.progress);
  const frac = (p.progress % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.y1, playerSeg.y2, frac);
  const cameraY = playerY + CAMERA_HEIGHT;
  const cameraX = p.x * ROAD_W;
  const baseIndex = ((Math.floor(cameraZ / SEG_LEN) % segments.length) + segments.length) % segments.length;
  const basePct = ((cameraZ % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;

  const drawn = [];
  let xAcc = 0;
  let dx = -(segments[baseIndex].curve * basePct);
  let maxY = H;
  for (let n = 0; n < DRAW_SEGMENTS; n++) {
    const index = (baseIndex + n) % segments.length;
    const seg = segments[index];
    const loopOffset = Math.floor(cameraZ / LAP_LENGTH) * LAP_LENGTH
      + (baseIndex + n >= segments.length ? LAP_LENGTH : 0);
    const proj = projectSegment(seg, cameraZ, cameraX, cameraY, loopOffset, xAcc, dx);
    xAcc += dx;
    dx += seg.curve;
    seg.screen = proj;
    proj.index = index;
    proj.clipY = maxY;
    proj.visible = proj.relZ2 > 90 && proj.y2 < proj.y1 && proj.y2 < maxY;
    if (proj.visible) maxY = proj.y1;
    drawn.push({ seg, proj, n });
  }

  // Which rivals and peels sit in which drawn segment?
  const occupants = new Map();
  const place = (progress, draw) => {
    const rel = progress - cameraZ;
    if (rel < 260 || rel > DRAW_SEGMENTS * SEG_LEN) return;
    const index = ((Math.floor(progress / SEG_LEN) % segments.length) + segments.length) % segments.length;
    if (!occupants.has(index)) occupants.set(index, []);
    occupants.get(index).push({ progress, draw });
  };
  for (const r of state.rivals) {
    place(r.progress, (proj) => {
      const f = ((r.progress % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
      const cx = lerp(proj.x1, proj.x2, f) + r.x * lerp(proj.w1, proj.w2, f);
      const gy = lerp(proj.y1, proj.y2, f);
      const w = lerp(proj.w1, proj.w2, f) * 0.36;
      if (w > 7) {
        drawKart(ctx, cx, gy, w, r.racer, {
          number: r.number,
          bob: Math.sin(state.time * 17 + r.phase) * Math.min(3, w * 0.012),
          spin: state.raceTime < r.spinUntil,
          tilt: state.raceTime < r.spinUntil ? Math.sin(state.time * 22) * 0.3 : 0,
        });
        if (w > 62) {
          ctx.fillStyle = 'rgba(24,12,6,0.72)';
          const label = r.racer.name;
          ctx.font = '700 15px "Trebuchet MS", sans-serif';
          const tw = ctx.measureText(label).width + 16;
          roundRectPath(cx - tw / 2, gy - w * 0.86 - 24, tw, 22, 11);
          ctx.fill();
          ctx.fillStyle = '#fff7e8';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, cx, gy - w * 0.86 - 12);
        }
      }
    });
  }
  for (const peel of state.peels) {
    place(peel.progress, (proj) => {
      const f = ((peel.progress % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
      const cx = lerp(proj.x1, proj.x2, f) + peel.x * lerp(proj.w1, proj.w2, f);
      const gy = lerp(proj.y1, proj.y2, f);
      const w = lerp(proj.w1, proj.w2, f) * 0.24;
      if (w > 6) drawPeel(ctx, cx, gy, w);
    });
  }

  // Painter's algorithm: far segments first.
  for (let i = drawn.length - 1; i >= 0; i--) {
    const { seg, proj, n } = drawn[i];
    if (!proj.visible) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, proj.clipY);
    ctx.clip();

    const grass = seg.alt ? '#527a34' : '#486e2e';
    const rumble = seg.alt ? '#f97316' : '#fff7e8';
    const road = seg.alt ? '#403d47' : '#38353f';
    ctx.fillStyle = grass;
    ctx.fillRect(0, proj.y2, W, proj.y1 - proj.y2);
    polygon(proj.x1 - proj.w1 * 1.14, proj.y1, proj.x1 + proj.w1 * 1.14, proj.y1,
      proj.x2 + proj.w2 * 1.14, proj.y2, proj.x2 - proj.w2 * 1.14, proj.y2, rumble);
    polygon(proj.x1 - proj.w1, proj.y1, proj.x1 + proj.w1, proj.y1,
      proj.x2 + proj.w2, proj.y2, proj.x2 - proj.w2, proj.y2, road);

    if (seg.index < 2) drawCheckers(proj, seg.index);
    else if (seg.alt) {
      for (const laneX of [-0.34, 0.34]) {
        const lw1 = proj.w1 * 0.022;
        const lw2 = proj.w2 * 0.022;
        polygon(proj.x1 + laneX * proj.w1 - lw1, proj.y1, proj.x1 + laneX * proj.w1 + lw1, proj.y1,
          proj.x2 + laneX * proj.w2 + lw2, proj.y2, proj.x2 + laneX * proj.w2 - lw2, proj.y2,
          'rgba(255,247,232,0.85)');
      }
    }

    ctx.restore();
    ctx.save();
    const spriteScale = { citrusTree: 0.82, agave: 0.5, cinderRock: 0.66, bannerPole: 0.54, stoneArch: 1.05 };
    const sprites = [...seg.sprites].sort((a, b) => Math.abs(b.offset) - Math.abs(a.offset));
    for (const sprite of sprites) {
      const w = proj.w1 * (spriteScale[sprite.type] || 0.8);
      if (w < 5) continue;
      drawRoadside(ctx, sprite.type, proj.x1 + sprite.offset * proj.w1, proj.y1, w, state.time);
    }

    if (seg.itemBox) {
      seg.itemBox.offsets.forEach((offset, bi) => {
        if (state.raceTime < seg.itemBox.takenUntil[bi]) return;
        const w = proj.w1 * 0.21;
        if (w < 6) return;
        drawItemBox(ctx, proj.x1 + offset * proj.w1, proj.y1 - w * 0.95, w, state.time, bi * 2.1 + seg.index);
      });
    }

    const here = occupants.get(seg.index);
    if (here) {
      here.sort((a, b) => b.progress - a.progress);
      for (const occ of here) occ.draw(proj);
    }

    if (n > DRAW_SEGMENTS * 0.45) {
      const fog = Math.pow((n / DRAW_SEGMENTS - 0.45) / 0.55, 2) * 0.5;
      ctx.fillStyle = `rgba(238,150,104,${fog.toFixed(3)})`;
      ctx.fillRect(0, proj.y2, W, proj.y1 - proj.y2);
    }
    ctx.restore();
  }
}

function drawCheckers(proj, row) {
  const cols = 10;
  for (let c = 0; c < cols; c++) {
    if ((c + row) % 2 !== 0) continue;
    const t1 = -1 + (c / cols) * 2;
    const t2 = -1 + ((c + 1) / cols) * 2;
    polygon(proj.x1 + t1 * proj.w1, proj.y1, proj.x1 + t2 * proj.w1, proj.y1,
      proj.x2 + t2 * proj.w2, proj.y2, proj.x2 + t1 * proj.w2, proj.y2, '#fffdf4');
  }
  polygon(proj.x1 - proj.w1, proj.y1, proj.x1 + proj.w1, proj.y1,
    proj.x2 + proj.w2, proj.y2, proj.x2 - proj.w2, proj.y2, 'rgba(0,0,0,0)');
}

function roundRectPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function panel(x, y, w, h, fill = 'rgba(26,14,8,0.78)') {
  roundRectPath(x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,90,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawPlayerKart() {
  const p = state.player;
  const speedRatio = p.speed / PLAYER_MAX_SPEED;
  const bounce = Math.sin(state.time * (9 + speedRatio * 14)) * (1.5 + speedRatio * 2.4);
  const cx = W / 2 + p.steerVisual * 26;
  const gy = H - 34 + bounce * 0.4;
  const spinning = state.raceTime < p.spinUntil && state.mode === 'racing';
  drawKart(ctx, cx, gy, 352, RACERS[0], {
    number: 1,
    bob: bounce,
    boost: state.raceTime < p.boostUntil && state.mode === 'racing',
    shield: state.raceTime < p.shieldUntil && state.mode === 'racing',
    spin: spinning,
    tilt: spinning ? Math.sin(state.time * 20) * 0.32 : p.steerVisual * (p.drifting ? 0.16 : 0.07),
    time: state.time,
  });
  for (const pt of state.particles) {
    const a = 0.4 * (1 - pt.age / pt.life);
    ctx.fillStyle = `${pt.color}${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, pt.size * (1 + pt.age), pt.size * 0.55 * (1 + pt.age), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMinimap(x, y, size) {
  panel(x, y, size, size, 'rgba(26,14,8,0.66)');
  const pad = 14;
  const mapX = (pt) => x + pad + pt.x * (size - pad * 2);
  const mapY = (pt) => y + pad + pt.y * (size - pad * 2);
  ctx.strokeStyle = 'rgba(255,247,232,0.9)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  outline.forEach((pt, i) => {
    if (i === 0) ctx.moveTo(mapX(pt), mapY(pt));
    else ctx.lineTo(mapX(pt), mapY(pt));
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,50,45,0.9)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const dot = (progress, color, r) => {
    const idx = ((Math.floor(progress / SEG_LEN) % segments.length) + segments.length) % segments.length;
    let best = outline[0];
    let bestDist = 1e9;
    for (const pt of outline) {
      const d = Math.abs(pt.index - idx);
      const wrapped = Math.min(d, segments.length - d);
      if (wrapped < bestDist) { bestDist = wrapped; best = pt; }
    }
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(mapX(best), mapY(best), r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  };
  for (const r of state.rivals) dot(r.progress, r.racer.body, 4.5);
  dot(state.player.progress, '#ffffff', 6.5);
  dot(state.player.progress, RACERS[0].body, 4);
}

// Item icons drawn in code, so they render the same everywhere.
function drawItemIcon(kind, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  if (kind === 'chili') {
    ctx.strokeStyle = '#e5321e';
    ctx.lineWidth = r * 0.52;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.55);
    ctx.quadraticCurveTo(r * 0.75, -r * 0.25, r * 0.35, r * 0.85);
    ctx.stroke();
    ctx.strokeStyle = '#2f7d3a';
    ctx.lineWidth = r * 0.24;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.55);
    ctx.quadraticCurveTo(-r * 0.85, -r * 0.95, -r * 0.35, -r * 1.0);
    ctx.stroke();
  } else if (kind === 'bubble') {
    ctx.strokeStyle = 'rgba(150,230,255,0.95)';
    ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(150,230,255,0.20)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.38, r * 0.20, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.42, r * 0.36, r * 0.14, 0, Math.PI * 2); ctx.stroke();
  } else if (kind === 'peel') {
    drawPeel(ctx, 0, r * 0.55, r * 1.9);
  } else if (kind === 'starfruit') {
    ctx.fillStyle = '#ffd23e';
    ctx.strokeStyle = '#b97e00';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + i * Math.PI / 5;
      const rad = i % 2 === 0 ? r : r * 0.46;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawHUD() {
  const p = state.player;
  const lap = clamp(Math.floor(p.progress / LAP_LENGTH) + 1, 1, TOTAL_LAPS);
  ctx.textBaseline = 'middle';

  panel(18, 16, 252, 92);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 40px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${lap}/${TOTAL_LAPS}`, 36, 50);
  ctx.fillStyle = '#fff7e8';
  ctx.font = '800 25px "Trebuchet MS", sans-serif';
  ctx.fillText(`${ordinal(state.place)} of 8`, 36, 88);

  panel(462, 16, 356, 72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7e8';
  ctx.font = '900 34px "Trebuchet MS", sans-serif';
  ctx.fillText(formatTime(state.raceTime), W / 2, 44);
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffcf9e';
  const lastLap = p.lapTimes.length ? p.lapTimes[p.lapTimes.length - 1] : null;
  ctx.fillText(`last ${formatTime(lastLap)}   ·   best ${formatTime(p.bestLap)}`, W / 2, 72);

  drawMinimap(W - 176, 16, 158);

  // live tower
  panel(18, 122, 196, 8 * 27 + 16, 'rgba(26,14,8,0.62)');
  standings().forEach((row, i) => {
    const y = 122 + 22 + i * 27;
    ctx.fillStyle = row.racer.body;
    ctx.beginPath(); ctx.arc(42, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = row.you ? '#ffd23e' : '#fff7e8';
    ctx.font = `${row.you ? '900' : '700'} 16px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${row.racer.name}`, 58, y + 1);
  });

  // item slot
  const slot = { x: 24, y: H - 128, w: 104, h: 104, action: 'item' };
  state.buttons.push(slot);
  panel(slot.x, slot.y, slot.w, slot.h, p.item ? 'rgba(122,59,0,0.88)' : 'rgba(26,14,8,0.66)');
  ctx.textAlign = 'center';
  if (p.item) {
    drawItemIcon(p.item, slot.x + slot.w / 2, slot.y + 40, 30);
    ctx.fillStyle = '#fff7e8';
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText(ITEMS[p.item].name, slot.x + slot.w / 2, slot.y + 82);
  } else {
    ctx.fillStyle = 'rgba(255,247,232,0.55)';
    ctx.font = '900 40px "Trebuchet MS", sans-serif';
    ctx.fillText('?', slot.x + slot.w / 2, slot.y + 40);
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillText('item crate', slot.x + slot.w / 2, slot.y + 80);
  }
  if (p.drifting || p.driftCharge > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRectPath(slot.x, slot.y - 20, slot.w, 12, 6); ctx.fill();
    ctx.fillStyle = p.driftCharge > 0.55 ? '#ffd23e' : '#ff7a1a';
    roundRectPath(slot.x, slot.y - 20, slot.w * clamp(p.driftCharge / 1.2, 0, 1), 12, 6); ctx.fill();
  }

  // speedometer
  const sx = W - 128;
  const sy = H - 104;
  panel(sx - 88, sy - 62, 176, 124, 'rgba(26,14,8,0.66)');
  const ratio = clamp(p.speed / BOOST_SPEED, 0, 1);
  ctx.strokeStyle = 'rgba(255,247,232,0.25)';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(sx, sy + 16, 56, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke();
  ctx.strokeStyle = state.raceTime < p.boostUntil ? '#ffd23e' : '#ff7a1a';
  ctx.beginPath(); ctx.arc(sx, sy + 16, 56, Math.PI * 0.85, Math.PI * (0.85 + 1.3 * ratio)); ctx.stroke();
  ctx.fillStyle = '#fff7e8';
  ctx.font = '900 44px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(p.speed / 92)), sx, sy + 8);
  ctx.font = '700 15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffcf9e';
  ctx.fillText('km/h', sx, sy + 38);

  if (state.time < state.messageUntil) {
    ctx.font = '900 62px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(40,16,4,0.85)';
    ctx.strokeText(state.message, W / 2, 196);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(state.message, W / 2, 196);
  }
  if (state.time < state.toastUntil) {
    ctx.font = '800 24px "Trebuchet MS", sans-serif';
    const tw = ctx.measureText(state.toast).width + 44;
    panel(W / 2 - tw / 2, 238, tw, 44, 'rgba(26,14,8,0.8)');
    ctx.fillStyle = '#fff7e8';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, W / 2, 261);
  }
}

function drawButton(x, y, w, h, label, action, primary = true) {
  state.buttons.push({ x, y, w, h, action });
  roundRectPath(x, y, w, h, 16);
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (primary) { grad.addColorStop(0, '#ffb400'); grad.addColorStop(1, '#f97316'); }
  else { grad.addColorStop(0, 'rgba(255,247,232,0.22)'); grad.addColorStop(1, 'rgba(255,247,232,0.10)'); }
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(255,247,232,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = primary ? '#3a1c00' : '#fff7e8';
  ctx.font = '900 27px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function drawTitle() {
  ctx.textBaseline = 'middle';
  panel(190, 34, 900, 168, 'rgba(26,14,8,0.72)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 64px "Trebuchet MS", sans-serif';
  ctx.fillText('CINDER & CITRUS', W / 2, 92);
  ctx.fillStyle = '#fff7e8';
  ctx.font = '900 40px "Trebuchet MS", sans-serif';
  ctx.fillText('KART CUP  🏁', W / 2, 148);
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffcf9e';
  ctx.fillText('8 karts on the grid · 3 laps around the volcano grove · item crates · drift boosts', W / 2, 184);

  panel(238, H - 196, 804, 92, 'rgba(26,14,8,0.78)');
  ctx.fillStyle = '#fff7e8';
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  ctx.fillText('Drive: ↑ / W  ·  Steer: ← → or hold mouse side  ·  Brake: ↓ / S', W / 2, H - 166);
  ctx.fillText('Drift: hold Shift in a corner, release for boost  ·  Item: Space  ·  Pause: P  ·  Mute: M', W / 2, H - 134);
  drawButton(W / 2 - 170, H - 92, 340, 64, '🏁  START RACE', 'start');
  ctx.fillStyle = 'rgba(255,247,232,0.85)';
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.fillText('LAP 1/3 · you start 8th — cross the finish first', W / 2, 232);
}

function drawCountdown() {
  drawHUD();
  const n = Math.ceil(state.countdown - 0.6);
  const label = n <= 0 ? 'GO!' : String(n);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 150px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 18;
  ctx.strokeStyle = 'rgba(40,16,4,0.88)';
  ctx.strokeText(label, W / 2, 330);
  ctx.fillStyle = n <= 0 ? '#7CFC9a' : '#ffd23e';
  ctx.fillText(label, W / 2, 330);
  // start lights
  for (let i = 0; i < 3; i++) {
    const on = n <= 0 ? true : (3 - n) > i;
    ctx.fillStyle = 'rgba(20,10,5,0.85)';
    ctx.beginPath(); ctx.arc(W / 2 - 70 + i * 70, 205, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = n <= 0 ? '#37d67a' : on ? '#ef4444' : 'rgba(255,247,232,0.25)';
    ctx.beginPath(); ctx.arc(W / 2 - 70 + i * 70, 205, 20, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFinished() {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  const place = state.finalPlace || currentPlace();
  const won = place === 1;
  panel(340, 70, 600, 600, 'rgba(26,14,8,0.88)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '74px "Trebuchet MS", sans-serif';
  ctx.fillText(won ? '🏆' : place <= 3 ? '🥈' : '🏁', W / 2, 146);
  ctx.fillStyle = won ? '#ffd23e' : '#fff7e8';
  ctx.font = '900 54px "Trebuchet MS", sans-serif';
  ctx.fillText(won ? 'YOU WIN THE CUP!' : `FINISHED ${ordinal(place).toUpperCase()}`, W / 2, 216);
  ctx.fillStyle = '#ffcf9e';
  ctx.font = '700 21px "Trebuchet MS", sans-serif';
  ctx.fillText(won
    ? 'First across the line, three laps of cinder and citrus.'
    : 'The volcano keeps the trophy this time. One more run?', W / 2, 254);
  ctx.fillStyle = '#fff7e8';
  ctx.font = '800 22px "Trebuchet MS", sans-serif';
  ctx.fillText(`Your time ${formatTime(state.player.finishTime)}   ·   best lap ${formatTime(state.player.bestLap)}   ·   items ${state.stats.itemsUsed}`, W / 2, 290);

  standings().forEach((row, i) => {
    const y = 332 + i * 33;
    if (row.you) {
      roundRectPath(400, y - 15, 480, 30, 9);
      ctx.fillStyle = 'rgba(255,180,0,0.28)'; ctx.fill();
    }
    ctx.fillStyle = row.racer.body;
    ctx.beginPath(); ctx.arc(436, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = row.you ? '#ffd23e' : '#fff7e8';
    ctx.font = `${row.you ? '900' : '700'} 20px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${row.racer.name}`, 458, y + 1);
    ctx.textAlign = 'right';
    ctx.fillText(row.finished ? formatTime(row.finishTime) : 'on track', 848, y + 1);
    ctx.textAlign = 'center';
  });
  drawButton(W / 2 - 170, 592, 340, 58, '↻  RACE AGAIN', 'start');
}

function drawPaused() {
  ctx.fillStyle = 'rgba(18,8,4,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 250, 250, 500, 300, 'rgba(26,14,8,0.92)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 52px "Trebuchet MS", sans-serif';
  ctx.fillText('PAUSED', W / 2, 330);
  ctx.fillStyle = '#fff7e8';
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  ctx.fillText(`Lap ${clamp(Math.floor(state.player.progress / LAP_LENGTH) + 1, 1, TOTAL_LAPS)}/${TOTAL_LAPS} · ${ordinal(state.place)} of 8 · ${formatTime(state.raceTime)}`, W / 2, 382);
  drawButton(W / 2 - 150, 420, 300, 58, '▶  RESUME', 'resume');
}

function render() {
  state.buttons = [];
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 22, (Math.random() - 0.5) * state.shake * 14);
  }
  drawBackdrop(ctx, W, H, state.backdropShift, state.time);
  drawRoad();
  drawPlayerKart();
  ctx.restore();

  if (state.mode === 'title') drawTitle();
  else if (state.mode === 'countdown') drawCountdown();
  else if (state.mode === 'racing') drawHUD();
  else if (state.mode === 'paused') { drawHUD(); drawPaused(); }
  else if (state.mode === 'finished') drawFinished();
}

// ---------- staged states for screenshots & the self-test ----------

function stageShot(name) {
  resetRace();
  state.time = 12.4;
  if (name === 'cover') {
    state.mode = 'title';
  } else if (name === 'race') {
    state.mode = 'racing';
    state.raceTime = 74.6;
    const p = state.player;
    p.progress = LAP_LENGTH + 228 * SEG_LEN;
    p.x = -0.18; p.speed = 9050; p.lapIndex = 1; p.lapStart = 38.2;
    p.lapTimes = [36.4]; p.bestLap = 36.4; p.item = 'chili';
    const offsets = [5600, 3600, 1900, 700, -1500, -3400, -5600];
    state.rivals.forEach((r, i) => {
      r.progress = p.progress + offsets[i];
      r.x = [-0.5, 0.42, -0.15, 0.55, -0.45, 0.3, -0.2][i];
      r.speed = 8500;
    });
    state.place = currentPlace();
    showMessage('LAP 2 / 3', 99);
  } else if (name === 'item') {
    state.mode = 'racing';
    state.raceTime = 112.3;
    const p = state.player;
    p.progress = LAP_LENGTH * 1 + 414 * SEG_LEN;
    p.x = 0.34; p.speed = 11800; p.lapIndex = 1; p.lapStart = 74.0;
    p.lapTimes = [35.8]; p.bestLap = 35.8;
    p.boostUntil = state.raceTime + 2;
    p.shieldUntil = state.raceTime + 5;
    p.drifting = true; p.driftCharge = 1.05; p.steerVisual = 0.9;
    const offsets = [1500, 2900, 4700, -900, -2600, -4300, -6200];
    state.rivals.forEach((r, i) => {
      r.progress = p.progress + offsets[i];
      r.x = [-0.42, 0.3, -0.55, 0.45, -0.3, 0.15, -0.5][i];
      r.speed = 8400;
    });
    state.peels = [{ progress: p.progress + 2600, x: -0.1, owner: 'Mango Mae', born: state.raceTime - 2 }];
    state.place = currentPlace();
    showToast('CHILI BOOST!  Bubble shield up', 99);
  } else if (name === 'finish') {
    state.mode = 'finished';
    state.raceTime = 108.4;
    const p = state.player;
    p.progress = TOTAL_LAPS * LAP_LENGTH + 900;
    p.x = 0.1; p.speed = 7600; p.lapIndex = TOTAL_LAPS;
    p.lapTimes = [36.9, 35.8, 35.7]; p.bestLap = 35.7;
    p.finished = true; p.finishTime = 108.4;
    state.rivals.forEach((r, i) => {
      r.progress = TOTAL_LAPS * LAP_LENGTH - 2600 - i * 3400;
      r.x = [-0.45, 0.4, -0.2, 0.55, -0.5, 0.25, -0.35][i];
      r.speed = 8000;
      if (i < 2) { r.finished = true; r.finishTime = 110.2 + i * 1.9; r.progress = TOTAL_LAPS * LAP_LENGTH + 300 - i * 500; }
    });
    state.finalPlace = 1;
    state.stats.itemsUsed = 6;
    state.confetti = [];
    spawnConfetti(170);
    for (const c of state.confetti) c.y = Math.random() * H * 0.75;
  }
  render();
}

function runSelftest() {
  state.autopilot = true;
  startRace(true);
  let steps = 0;
  const dt = 1 / 30;
  while (state.mode === 'racing' && steps < 24000) {
    update(dt);
    steps++;
  }
  const result = {
    ok: state.mode === 'finished' && state.player.finished,
    mode: state.mode,
    place: state.finalPlace,
    raceTime: Math.round(state.raceTime * 10) / 10,
    laps: state.player.lapTimes.map((t) => Math.round(t * 10) / 10),
    pickups: state.stats.pickups,
    itemsUsed: state.stats.itemsUsed,
    bumps: state.stats.bumps,
    drifts: state.stats.drifts,
    steps,
    segments: segments.length,
  };
  window.__selftest = result;
  const el = document.getElementById('fallback');
  if (el) el.textContent = `SELFTEST ${JSON.stringify(result)}`;
  document.body.classList.remove('ready');
  render();
  return result;
}

// ---------- input ----------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  audio.resume();
  const pt = canvasPoint(event);
  for (const b of state.buttons) {
    if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
      if (b.action === 'start') startRace();
      else if (b.action === 'resume') state.mode = 'racing';
      else if (b.action === 'item') useItem();
      return;
    }
  }
  if (state.mode === 'racing') {
    mouseDownAt = pt;
    mouseSteer = pt.x < W / 2 ? -0.85 : 0.85;
  }
});
window.addEventListener('pointerup', () => {
  mouseDownAt = null;
  mouseSteer = 0;
});
canvas.addEventListener('pointermove', (event) => {
  if (mouseDownAt == null || state.mode !== 'racing') return;
  const pt = canvasPoint(event);
  mouseSteer = clamp((pt.x - W / 2) / (W * 0.32), -1, 1);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  audio.resume();
  if (key === 'shift') keys.add('shift');
  else keys.add(key);
  if (key === ' ' && state.mode === 'racing') useItem();
  if (key === 'enter' && (state.mode === 'title' || state.mode === 'finished')) startRace();
  if (key === 'r' && state.mode !== 'title') startRace();
  if (key === 'p' || key === 'escape') {
    if (state.mode === 'racing') { state.mode = 'paused'; audio.stopEngine(); }
    else if (state.mode === 'paused') state.mode = 'racing';
  }
  if (key === 'm') showToast(audio.toggleMute() ? 'Sound off' : 'Sound on');
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
});

// ---------- boot ----------

resetRace();
document.body.classList.add('ready');
if (selftestMode) {
  runSelftest();
} else if (shotMode) {
  stageShot(shotMode);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
