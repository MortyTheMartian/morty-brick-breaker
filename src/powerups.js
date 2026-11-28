import { CONFIG, levelValue } from './config.js';

export const ITEMS = {
  life:    { good: true,  letter: 'L', label: 'Extra Life!' },
  wide:    { good: true,  letter: 'W', label: 'Wide Paddle!' },
  slow:    { good: true,  letter: 'S', label: 'Slow Ball!' },
  multi:   { good: true,  letter: 'M', label: 'Multi-Ball!' },
  sticky:  { good: true,  letter: 'C', label: 'Sticky Paddle!' },
  short:   { good: false, letter: 'N', label: 'Short Paddle…' },
  fast:    { good: false, letter: 'F', label: 'Fast Ball…' },
  reverse: { good: false, letter: 'R', label: 'Reverse Controls…' },
};

export const GOOD_COLOR = '#3ddc84';
export const BAD_COLOR = '#ff4d5e';

const GOOD_TYPES = Object.keys(ITEMS).filter((k) => ITEMS[k].good);
const BAD_TYPES = Object.keys(ITEMS).filter((k) => !ITEMS[k].good);

// Small deterministic PRNG so every level hides the same items each time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(types, rng) {
  const w = CONFIG.items.weights;
  const total = types.reduce((s, t) => s + w[t], 0);
  let r = rng() * total;
  for (const t of types) {
    r -= w[t];
    if (r < 0) return t;
  }
  return types[types.length - 1];
}

// Hides items in a fixed, per-level random selection of breakable bricks.
export function assignItems(bricks, level) {
  const rng = mulberry32(0xb21c4 + level * 7919);
  const pool = bricks.filter((b) => !b.steel);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const count = Math.round(pool.length * CONFIG.items.share);
  const badCount = Math.round(count * levelValue(CONFIG.items.powerDownShare, level));
  const kinds = [];
  for (let i = 0; i < count; i++) kinds.push(i < badCount);
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  for (let i = 0; i < count; i++) {
    pool[i].item = pickWeighted(kinds[i] ? BAD_TYPES : GOOD_TYPES, rng);
  }
}

// Simple vector icons, drawn centered at (cx, cy) inside a box of size s.
export function drawItemIcon(ctx, type, cx, cy, s, color = '#fff') {
  const h = s / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, s / 8);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const arrow = (x1, x2, y) => {
    const d = Math.sign(x2 - x1) * h * 0.4;
    ctx.beginPath();
    ctx.moveTo(x1, y); ctx.lineTo(x2, y);
    ctx.moveTo(x2 - d, y - h * 0.4); ctx.lineTo(x2, y); ctx.lineTo(x2 - d, y + h * 0.4);
    ctx.stroke();
  };
  switch (type) {
    case 'life': {
      ctx.beginPath();
      ctx.moveTo(0, h * 0.8);
      ctx.bezierCurveTo(-h * 1.3, -h * 0.1, -h * 0.6, -h * 1.1, 0, -h * 0.35);
      ctx.bezierCurveTo(h * 0.6, -h * 1.1, h * 1.3, -h * 0.1, 0, h * 0.8);
      ctx.fill();
      break;
    }
    case 'wide':
      arrow(0, -h, 0); arrow(0, h, 0);
      break;
    case 'short':
      arrow(-h, -h * 0.15, 0); arrow(h, h * 0.15, 0);
      break;
    case 'slow':
      ctx.beginPath();
      ctx.moveTo(-h * 0.2, -h * 0.6); ctx.lineTo(h * 0.3, 0); ctx.lineTo(-h * 0.2, h * 0.6);
      ctx.stroke();
      break;
    case 'fast':
      for (const ox of [-h * 0.7, -h * 0.05, h * 0.6]) {
        ctx.beginPath();
        ctx.moveTo(ox - h * 0.3, -h * 0.6); ctx.lineTo(ox + h * 0.2, 0); ctx.lineTo(ox - h * 0.3, h * 0.6);
        ctx.stroke();
      }
      break;
    case 'multi':
      for (const [x, y] of [[-h * 0.55, h * 0.35], [h * 0.55, h * 0.35], [0, -h * 0.5]]) {
        ctx.beginPath(); ctx.arc(x, y, h * 0.33, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'sticky':
      ctx.fillRect(-h, h * 0.45, s, h * 0.35);
      ctx.beginPath(); ctx.arc(0, -h * 0.05, h * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-h * 0.55, h * 0.8); ctx.lineTo(-h * 0.55, h); ctx.moveTo(h * 0.4, h * 0.8); ctx.lineTo(h * 0.4, h * 1.05); ctx.stroke();
      break;
    case 'reverse':
      arrow(-h, h, -h * 0.4); arrow(h, -h, h * 0.4);
      break;
  }
  ctx.restore();
}

export const CAPSULE_W = 48;
export const CAPSULE_H = 20;

export function drawCapsule(ctx, cap, time) {
  const info = ITEMS[cap.type];
  const color = info.good ? GOOD_COLOR : BAD_COLOR;
  const x = Math.round(cap.x - CAPSULE_W / 2);
  const y = Math.round(cap.y - CAPSULE_H / 2);
  const r = CAPSULE_H / 2;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 10 + Math.sin(time * 8) * 4;
  ctx.beginPath();
  ctx.roundRect(x, y, CAPSULE_W, CAPSULE_H, r);
  ctx.fillStyle = info.good ? '#0f3d24' : '#4a1016';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.stroke();
  // glossy highlight
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(x + 6, y + 3, CAPSULE_W - 12, 4);
  drawItemIcon(ctx, cap.type, x + 14, y + r, 12, color);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px "Trebuchet MS", Verdana, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(info.letter, x + 33, y + r + 1);
  ctx.restore();
}
