// Everything in Cinder & Citrus is drawn in code on a 2D canvas:
// the sunset volcano backdrop, the roadside grove, the item boxes and
// eight little karts seen from behind, driver helmets and all.

export const RACERS = [
  { name: 'Pip (You)', body: '#ff7a1a', trim: '#ffd23e', helmet: '#fff3d6', suit: '#14666b' },
  { name: 'Mango Mae', body: '#ffb400', trim: '#7a3b00', helmet: '#ff5d47', suit: '#5b2a86' },
  { name: 'Bruno', body: '#2ea86b', trim: '#eafff2', helmet: '#173f2c', suit: '#f2e3c6' },
  { name: 'Kiki', body: '#ff4f9a', trim: '#ffffff', helmet: '#7b2ff7', suit: '#ffd23e' },
  { name: 'Toro', body: '#3e7bfa', trim: '#dbeafe', helmet: '#102a5c', suit: '#ff7a1a' },
  { name: 'Suki', body: '#8b5cf6', trim: '#f5d0fe', helmet: '#ffffff', suit: '#14666b' },
  { name: 'Pico', body: '#ef4444', trim: '#fee2e2', helmet: '#facc15', suit: '#173f2c' },
  { name: 'Vera', body: '#14b8a6', trim: '#fef08a', helmet: '#7c2d12', suit: '#fff3d6' },
];

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// A kart from behind: fat rear tyres, a wing, the seat, and a driver
// whose helmet bobs. (cx, groundY) is the contact patch centre; w is
// the kart's full width on screen.
export function drawKart(ctx, cx, groundY, w, racer, opts = {}) {
  const h = w * 0.72;
  const bob = opts.bob || 0;
  const tilt = opts.tilt || 0;
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.rotate(tilt);
  ellipse(ctx, 0, -h * 0.02, w * 0.52, h * 0.09, 'rgba(20,10,5,0.35)');

  // rear tyres with hubcaps
  for (const side of [-1, 1]) {
    const tx = side * w * 0.40;
    roundRect(ctx, tx - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.07);
    ctx.fillStyle = '#191919'; ctx.fill();
    ellipse(ctx, tx, -h * 0.17, w * 0.055, h * 0.085, '#d9d9d9');
    ellipse(ctx, tx, -h * 0.17, w * 0.026, h * 0.04, racer.trim);
  }
  // front tyres peeking out
  for (const side of [-1, 1]) {
    roundRect(ctx, side * w * 0.34 - w * 0.07, -h * 0.46, w * 0.14, h * 0.22, w * 0.05);
    ctx.fillStyle = '#232323'; ctx.fill();
  }

  // chassis and side pods
  roundRect(ctx, -w * 0.36, -h * 0.44, w * 0.72, h * 0.30, w * 0.10);
  ctx.fillStyle = racer.body; ctx.fill();
  roundRect(ctx, -w * 0.36, -h * 0.44, w * 0.72, h * 0.10, w * 0.05);
  ctx.fillStyle = racer.trim; ctx.fill();
  ellipse(ctx, 0, -h * 0.30, w * 0.13, h * 0.085, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = '#fff8ea';
  ctx.font = `900 ${Math.max(9, w * 0.13)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (w > 46) ctx.fillText(String(opts.number || ''), 0, -h * 0.30);

  // exhausts, with boost flame when asked
  for (const side of [-1, 1]) {
    const ex = side * w * 0.20;
    ellipse(ctx, ex, -h * 0.16, w * 0.045, h * 0.045, '#555');
    if (opts.boost) {
      const flame = h * (0.30 + 0.12 * Math.sin((opts.time || 0) * 40 + side));
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + flame);
      grad.addColorStop(0, '#fff7ae');
      grad.addColorStop(0.45, '#ffb400');
      grad.addColorStop(1, 'rgba(255,77,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.05, -h * 0.16);
      ctx.lineTo(ex + w * 0.05, -h * 0.16);
      ctx.lineTo(ex, -h * 0.16 + flame);
      ctx.closePath(); ctx.fill();
    }
  }

  // seat back and driver
  const seatY = -h * 0.46 + bob;
  roundRect(ctx, -w * 0.20, seatY - h * 0.30, w * 0.40, h * 0.34, w * 0.09);
  ctx.fillStyle = '#2b211c'; ctx.fill();
  roundRect(ctx, -w * 0.155, seatY - h * 0.34, w * 0.31, h * 0.30, w * 0.10);
  ctx.fillStyle = racer.suit; ctx.fill();
  // arms to the wheel
  ctx.strokeStyle = racer.suit;
  ctx.lineWidth = Math.max(2, w * 0.055);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.14, seatY - h * 0.28);
    ctx.lineTo(side * w * 0.27, seatY - h * 0.16);
    ctx.stroke();
  }
  // helmet with a stripe and visor shadow
  const hy = seatY - h * 0.47;
  ellipse(ctx, 0, hy, w * 0.128, h * 0.165, racer.helmet);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, hy, w * 0.128, h * 0.165, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = racer.body;
  ctx.fillRect(-w * 0.036, hy - h * 0.18, w * 0.072, h * 0.36);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-w * 0.13, hy + h * 0.08, w * 0.26, h * 0.10);
  ctx.restore();

  // rear wing on two struts
  ctx.fillStyle = '#2b211c';
  ctx.fillRect(-w * 0.30, -h * 0.56 + bob * 0.4, w * 0.045, h * 0.18);
  ctx.fillRect(w * 0.255, -h * 0.56 + bob * 0.4, w * 0.045, h * 0.18);
  roundRect(ctx, -w * 0.42, -h * 0.63 + bob * 0.4, w * 0.84, h * 0.11, w * 0.04);
  ctx.fillStyle = racer.body; ctx.fill();
  roundRect(ctx, -w * 0.42, -h * 0.63 + bob * 0.4, w * 0.84, h * 0.04, w * 0.02);
  ctx.fillStyle = racer.trim; ctx.fill();

  if (opts.shield) {
    ctx.strokeStyle = 'rgba(125,230,255,0.85)';
    ctx.lineWidth = Math.max(2, w * 0.018);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.42, w * 0.58, h * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(125,230,255,0.10)';
    ctx.fill();
  }
  if (opts.spin) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = `900 ${Math.max(12, w * 0.22)}px "Trebuchet MS", sans-serif`;
    ctx.fillText('✦ ✦', 0, -h * 0.92);
  }
  ctx.restore();
}

// A floating item crate: a citrus crate with a glowing question gem.
export function drawItemBox(ctx, cx, cy, w, time, phase = 0) {
  const bob = Math.sin(time * 3 + phase) * w * 0.10;
  const squash = 0.82 + 0.18 * Math.cos(time * 4 + phase);
  ctx.save();
  ctx.translate(cx, cy + bob);
  ellipse(ctx, 0, w * 0.62 - bob, w * 0.42, w * 0.10, 'rgba(20,10,5,0.30)');
  const bw = w * squash;
  const bh = w * 0.92;
  const grad = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
  grad.addColorStop(0, '#ffe08a');
  grad.addColorStop(0.55, '#ffb400');
  grad.addColorStop(1, '#f97316');
  roundRect(ctx, -bw / 2, -bh / 2, bw, bh, w * 0.14);
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = Math.max(2, w * 0.05);
  ctx.strokeStyle = '#fff7d6'; ctx.stroke();
  ctx.strokeStyle = 'rgba(122,59,0,0.55)';
  ctx.lineWidth = Math.max(1.5, w * 0.035);
  ctx.beginPath();
  ctx.moveTo(-bw / 2, -bh * 0.18); ctx.lineTo(bw / 2, -bh * 0.18);
  ctx.moveTo(-bw / 2, bh * 0.20); ctx.lineTo(bw / 2, bh * 0.20);
  ctx.stroke();
  ctx.fillStyle = '#fffdf4';
  ctx.font = `900 ${w * 0.58}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255,140,0,0.9)';
  ctx.shadowBlur = w * 0.18;
  ctx.fillText('?', 0, w * 0.02);
  ctx.restore();
}

export function drawPeel(ctx, cx, groundY, w) {
  ctx.save();
  ctx.translate(cx, groundY);
  ellipse(ctx, 0, 0, w * 0.5, w * 0.12, 'rgba(20,10,5,0.30)');
  ctx.strokeStyle = '#ffb400';
  ctx.lineWidth = Math.max(2, w * 0.16);
  ctx.lineCap = 'round';
  for (const a of [-0.9, -0.35, 0.25, 0.85]) {
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.08);
    ctx.quadraticCurveTo(Math.sin(a) * w * 0.42, -w * 0.30, Math.sin(a) * w * 0.62, -w * 0.05);
    ctx.stroke();
  }
  ellipse(ctx, 0, -w * 0.12, w * 0.13, w * 0.11, '#f97316');
  ctx.restore();
}

// Roadside dressing. (cx, groundY) is the base; w the drawn width.
export function drawRoadside(ctx, type, cx, groundY, w, time = 0) {
  ctx.save();
  ctx.translate(cx, groundY);
  if (type === 'citrusTree') {
    ellipse(ctx, 0, 0, w * 0.42, w * 0.07, 'rgba(20,10,5,0.28)');
    ctx.fillStyle = '#5b3a22';
    ctx.fillRect(-w * 0.045, -w * 0.52, w * 0.09, w * 0.52);
    const blobs = [[0, -0.78, 0.42], [-0.30, -0.62, 0.30], [0.30, -0.62, 0.30], [0, -0.55, 0.34]];
    for (const [bx, by, br] of blobs) ellipse(ctx, bx * w, by * w, br * w, br * w * 0.88, '#2f7d3a');
    for (const [bx, by, br] of blobs) ellipse(ctx, bx * w - br * w * 0.25, by * w - br * w * 0.3, br * w * 0.55, br * w * 0.42, '#43a047');
    ctx.fillStyle = '#ff8c1a';
    const fruit = [[-0.28, -0.72], [0.18, -0.88], [0.34, -0.58], [-0.08, -0.58], [0.02, -0.76], [-0.38, -0.55]];
    for (const [fx, fy] of fruit) {
      ctx.beginPath(); ctx.arc(fx * w, fy * w, Math.max(1.6, w * 0.045), 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === 'agave') {
    ellipse(ctx, 0, 0, w * 0.4, w * 0.06, 'rgba(20,10,5,0.25)');
    ctx.strokeStyle = '#2e8b74';
    ctx.lineWidth = Math.max(2, w * 0.07);
    ctx.lineCap = 'round';
    for (const a of [-1.05, -0.65, -0.3, 0, 0.3, 0.65, 1.05]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.sin(a) * w * 0.3, -w * 0.3, Math.sin(a) * w * 0.52, -w * (0.42 - Math.abs(a) * 0.18));
      ctx.stroke();
    }
  } else if (type === 'cinderRock') {
    ellipse(ctx, 0, 0, w * 0.46, w * 0.07, 'rgba(20,10,5,0.3)');
    ctx.fillStyle = '#3a2c28';
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, 0); ctx.lineTo(-w * 0.28, -w * 0.42); ctx.lineTo(w * 0.05, -w * 0.58);
    ctx.lineTo(w * 0.38, -w * 0.34); ctx.lineTo(w * 0.5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#57413a';
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, -w * 0.42); ctx.lineTo(w * 0.05, -w * 0.58); ctx.lineTo(w * 0.16, -w * 0.2);
    ctx.lineTo(-w * 0.1, -w * 0.14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath(); ctx.arc(w * 0.02, -w * 0.34, Math.max(1.5, w * 0.035), 0, Math.PI * 2); ctx.fill();
  } else if (type === 'bannerPole') {
    ctx.fillStyle = '#4a2f1d';
    ctx.fillRect(-w * 0.03, -w * 1.5, w * 0.06, w * 1.5);
    const wave = Math.sin(time * 5 + cx * 0.01) * w * 0.05;
    const colors = ['#ff7a1a', '#ffd23e', '#14b8a6', '#ff4f9a'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = colors[i];
      const fy = -w * 1.48 + i * w * 0.30;
      ctx.beginPath();
      ctx.moveTo(0, fy);
      ctx.quadraticCurveTo(w * 0.34, fy + w * 0.08 + wave, w * 0.62, fy + w * 0.16 + wave);
      ctx.quadraticCurveTo(w * 0.32, fy + w * 0.22 + wave, 0, fy + w * 0.28);
      ctx.closePath(); ctx.fill();
    }
    ellipse(ctx, 0, -w * 1.54, w * 0.07, w * 0.07, '#ffd23e');
  } else if (type === 'stoneArch') {
    ctx.fillStyle = '#6b4a35';
    ctx.fillRect(-w * 0.42, -w * 0.95, w * 0.18, w * 0.95);
    ctx.fillRect(w * 0.24, -w * 0.95, w * 0.18, w * 0.95);
    ctx.fillRect(-w * 0.5, -w * 1.12, w, w * 0.2);
    ctx.fillStyle = '#86604a';
    ctx.fillRect(-w * 0.5, -w * 1.12, w, w * 0.07);
    ellipse(ctx, 0, -w * 1.02, w * 0.09, w * 0.09, '#ffb400');
  }
  ctx.restore();
}

// Sunset sky, the volcano, layered hills and a low sun. `shift` is the
// parallax offset earned by steering through curves. Each circuit
// brings its own sky: grove sunset, ashfall dusk, mesa gold.
export function drawBackdrop(ctx, W, H, shift, time, theme) {
  const skyColors = (theme && theme.sky) || ['#2b4c7e', '#7c5aa6', '#e86a5e', '#ffb35c'];
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, skyColors[0]);
  sky.addColorStop(0.42, skyColors[1]);
  sky.addColorStop(0.72, skyColors[2]);
  sky.addColorStop(1, skyColors[3]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // sun with a soft halo
  const sunX = W * 0.72 - shift * 0.15;
  const sunY = H * 0.34;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,236,170,0.95)');
  halo.addColorStop(0.35, 'rgba(255,180,92,0.55)');
  halo.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ellipse(ctx, sunX, sunY, 52, 52, '#fff3c4');

  // clouds drifting
  ctx.fillStyle = 'rgba(255,214,190,0.75)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 317 + time * (4 + i)) % (W + 320)) - 160 - shift * (0.1 + i * 0.03);
    const cy = 52 + i * 34;
    ellipse(ctx, cx, cy, 62, 20, 'rgba(255,214,190,0.55)');
    ellipse(ctx, cx + 42, cy + 7, 46, 15, 'rgba(255,214,190,0.48)');
    ellipse(ctx, cx - 40, cy + 8, 40, 13, 'rgba(255,214,190,0.42)');
    ellipse(ctx, cx + 6, cy - 12, 38, 16, 'rgba(255,226,204,0.5)');
  }

  // the volcano, snow-free and smoking gently
  const vx = W * 0.30 - shift * 0.35;
  const baseY = H * 0.60;
  ctx.fillStyle = '#5b3a4a';
  ctx.beginPath();
  ctx.moveTo(vx - 330, baseY);
  ctx.lineTo(vx - 62, H * 0.20);
  ctx.lineTo(vx + 62, H * 0.20);
  ctx.lineTo(vx + 340, baseY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4657';
  ctx.beginPath();
  ctx.moveTo(vx - 62, H * 0.20);
  ctx.lineTo(vx + 62, H * 0.20);
  ctx.lineTo(vx + 340, baseY);
  ctx.lineTo(vx + 60, baseY);
  ctx.closePath(); ctx.fill();
  ellipse(ctx, vx, H * 0.20, 62, 13, '#3d2733');
  ellipse(ctx, vx, H * 0.205, 34, 7, '#ff7a1a');
  ctx.strokeStyle = 'rgba(255,122,26,0.75)';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const [lx, len] of [[-26, 120], [8, 168], [34, 96]]) {
    ctx.beginPath();
    ctx.moveTo(vx + lx, H * 0.215);
    ctx.quadraticCurveTo(vx + lx * 2.1, H * 0.215 + len * 0.55, vx + lx * 3.0, H * 0.215 + len);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,240,230,0.55)';
  for (let i = 0; i < 4; i++) {
    const t = (time * 0.12 + i * 0.27) % 1;
    ellipse(ctx, vx + Math.sin(t * 9 + i) * 16 + t * 46, H * 0.19 - t * 92, 14 + t * 30, 9 + t * 15, `rgba(255,240,230,${0.5 - t * 0.38})`);
  }

  // far hills and the grove line
  const hill = (color, amp, base, off) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= W; x += 32) {
      ctx.lineTo(x, base - Math.abs(Math.sin((x + off) * 0.004)) * amp - Math.sin((x + off) * 0.011) * amp * 0.3);
    }
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  };
  hill((theme && theme.hills[0]) || '#7a4a56', 74, H * 0.60, shift * 0.6);
  hill((theme && theme.hills[1]) || '#4c5b3a', 46, H * 0.635, shift * 1.1 + 400);
  ctx.fillStyle = (theme && theme.ground) || '#3d5228';
  ctx.fillRect(0, H * 0.625, W, H * 0.375);
}
