import { CONFIG, LEVEL_COUNT, levelValue } from './config.js';
import { LEVELS, MAX_ROWS, validateLevels } from './levels.js';
import { ITEMS, GOOD_COLOR, BAD_COLOR, assignItems, drawCapsule, drawItemIcon, mulberry32, CAPSULE_W, CAPSULE_H } from './powerups.js';
import { Effects } from './effects.js';
import * as audio from './audio.js';
import { PROMPT } from './prompt.js';

// ---------------------------------------------------------------------------
// Constants and setup
// ---------------------------------------------------------------------------

// Board geometry. These change when the container switches between the wide (4:3) and the
// tall (upright phone) board; see applyLayout().
let W = CONFIG.width;
let H = CONFIG.height;
let PORTRAIT = false;
let HUD_H = 52;
let CEILING = HUD_H + 2;
let BRICK_TOP = HUD_H + 40;
let R = CONFIG.ball.radius;
let PADDLE_Y = CONFIG.paddle.y;
const CELL_H = 24; // brick height in the level designs (scaled down on the tall board)
const STEP = 1 / 120; // fixed physics timestep
const PADDLE_H = CONFIG.paddle.height;
const DEG = Math.PI / 180;
const UI_FONT = '"Trebuchet MS", Verdana, system-ui, sans-serif';
const NUM_FONT = 'ui-monospace, "Cascadia Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';
const HIGH_SCORE_KEY = 'morty-brick-breaker.highscore';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const levelParam = parseInt(params.get('level'), 10);
const START_LEVEL = levelParam >= 1 && levelParam <= LEVEL_COUNT ? levelParam : 0;

validateLevels();

const gameEl = document.getElementById('game');
const stageEl = document.getElementById('stage');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);

const fx = new Effects(W, H);
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
fx.reduced = motionQuery.matches;
motionQuery.addEventListener?.('change', (e) => { fx.reduced = e.matches; });

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

const game = {
  state: 'title', // title | playing | paused | lifelost | gameover | levelcomplete | victory | secret
  level: 1,
  score: 0,
  displayScore: 0,
  lives: CONFIG.lives.start,
  highScore: loadHighScore(),
  highAtStart: 0,
  bricks: [],
  grid: [],
  layout: null,
  breakableLeft: 0,
  brokenThisLevel: 0,
  paddle: { x: W / 2, w: 128, vx: 0, lastDir: 1 },
  balls: [],
  capsules: [],
  effects: {}, // effect name -> seconds remaining
  stateTime: 0,
  levelBonus: 0,
  livesBonus: 0,
  nextFirework: 0,
  bannerTime: 0,
  time: 0,
};

const keys = { left: false, right: false };
let touchMode = false; // true once the player uses touch; switches hints and controls

function loadHighScore() {
  try {
    return parseInt(localStorage.getItem(HIGH_SCORE_KEY), 10) || 0;
  } catch {
    return 0;
  }
}

function saveHighScore() {
  if (game.score > game.highScore) game.highScore = game.score;
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(game.highScore));
  } catch {
    // storage may be blocked inside iframes
  }
}

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function shade(hex, amount) {
  // amount > 0 lightens towards white, < 0 darkens towards black
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

// ---------------------------------------------------------------------------
// Levels
// ---------------------------------------------------------------------------

function baseBallSpeed() {
  const c = CONFIG.ball;
  const boost = Math.min(c.speedUpCap, Math.floor(game.brokenThisLevel / c.speedUpEveryBricks) * c.speedUpStep);
  return levelValue(c.speed, game.level) * (1 + boost) * speedFactor();
}

function speedFactor() {
  return PORTRAIT ? CONFIG.portrait.speedFactor : 1;
}

function ballSpeed() {
  let s = baseBallSpeed();
  if (game.effects.slow) s *= CONFIG.items.slowFactor;
  if (game.effects.fast) s *= CONFIG.items.fastFactor;
  return s;
}

function targetPaddleWidth() {
  let w = levelValue(PORTRAIT ? CONFIG.portrait.paddleWidth : CONFIG.paddle.width, game.level);
  if (game.effects.wide) w *= CONFIG.items.wideFactor;
  if (game.effects.short) w *= CONFIG.items.shortFactor;
  return w;
}

function buildLevel(n) {
  const def = LEVELS[n - 1];
  const rows = def.grid.length;
  const cols = def.grid[0].length;
  const hpCap = CONFIG.bricks.maxHp[n - 1] ?? 3;
  const steelAllowed = n >= CONFIG.bricks.steelFromLevel;

  const bricks = [];
  const grid = [];
  for (let r = 0; r < rows; r++) {
    grid.push(new Array(cols).fill(null));
    for (let c = 0; c < cols; c++) {
      const ch = def.grid[r][c];
      if (ch === '.') continue;
      const entry = def.legend[ch];
      if (!entry) continue;
      let steel = entry.hp === Infinity;
      if (steel && !steelAllowed) steel = false;
      const hp = steel ? Infinity : Math.max(1, Math.min(entry.hp === Infinity ? 1 : entry.hp, hpCap));
      const brick = {
        r, c,
        x: 0, y: 0, w: 0, h: 0,
        color: steel ? '#8a94a6' : entry.color,
        hp,
        maxHp: hp,
        steel,
        dark: !steel && luminance(entry.color) < 70,
        item: null,
        flash: 0,
        cracks: null,
      };
      bricks.push(brick);
      grid[r][c] = brick;
    }
  }
  assignItems(bricks, n);

  game.bricks = bricks;
  game.grid = grid;
  game.layout = { rows, cols };
  game.breakableLeft = bricks.filter((b) => !b.steel).length;
  game.brokenThisLevel = 0;
  placeBricks();
}

// Positions the current level's bricks on the board. On the narrower tall board the whole
// picture shrinks evenly so it keeps its proportions.
function placeBricks() {
  const def = LEVELS[game.level - 1];
  const { rows, cols } = game.layout;
  const designW = def.cellW ?? Math.min(38, Math.floor((CONFIG.width - 24) / cols));
  const scale = Math.min(1, (W - 24) / (cols * designW));
  const cellW = Math.floor(designW * scale);
  const cellH = Math.round(CELL_H * Math.min(1, cellW / designW));
  const x0 = Math.round((W - cols * cellW) / 2);
  const y0 = BRICK_TOP + Math.round(((MAX_ROWS - rows) * cellH) / 2);
  const rng = mulberry32(game.level * 104729);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const crackRng = rng();
      const b = game.grid[r][c];
      if (!b) continue;
      b.x = x0 + c * cellW;
      b.y = y0 + r * cellH;
      b.w = cellW;
      b.h = cellH;
      b.cracks = makeCracks(cellW, cellH, mulberry32(Math.floor(crackRng * 1e9)));
    }
  }
  Object.assign(game.layout, { x0, y0, cellW, cellH, bottom: BRICK_TOP + MAX_ROWS * cellH });
}

// Pre-generated crack polylines (one per possible hit) so cracks don't flicker.
function makeCracks(w, h, rng) {
  const cracks = [];
  for (let i = 0; i < 2; i++) {
    const pts = [];
    let x = 3 + rng() * (w - 6);
    let y = 2;
    pts.push([x, y]);
    const steps = 3;
    for (let s = 1; s <= steps; s++) {
      x = Math.max(3, Math.min(w - 3, x + (rng() - 0.5) * w * 0.5));
      y = 2 + ((h - 4) * s) / steps;
      pts.push([x, y]);
    }
    const branch = pts[1 + Math.floor(rng() * 2)];
    cracks.push({ pts, branch: [branch, [branch[0] + (rng() > 0.5 ? 1 : -1) * w * 0.25, branch[1] + h * 0.2]] });
  }
  return cracks;
}

// ---------------------------------------------------------------------------
// Flow
// ---------------------------------------------------------------------------

const screens = ['title', 'paused', 'lifelost', 'gameover', 'levelcomplete', 'victory', 'secret'];

function showScreen(name, focusId) {
  for (const s of screens) $(`screen-${s}`).hidden = s !== name;
  if (focusId) {
    const el = $(focusId);
    if (el) requestAnimationFrame(() => el.focus({ preventScroll: true }));
  } else if (!name) {
    gameEl.focus({ preventScroll: true });
  }
}

function setState(state) {
  game.state = state;
  game.stateTime = 0;
  $('btn-pause').hidden = state !== 'playing';
}

function goTitle() {
  game.level = 1;
  buildLevel(1);
  game.balls = [];
  game.capsules = [];
  game.effects = {};
  $('title-hiscore').textContent = game.highScore > 0 ? `High Score: ${game.highScore}` : '';
  setState('title');
  showScreen('title', 'btn-start');
}

function newGame(level = 1) {
  fx.clear();
  game.score = 0;
  game.displayScore = 0;
  game.lives = CONFIG.lives.start;
  game.highAtStart = game.highScore;
  startLevel(level);
}

function startLevel(n) {
  game.level = n;
  buildLevel(n);
  game.capsules = [];
  game.effects = {};
  game.paddle.x = W / 2;
  game.paddle.vx = 0;
  game.paddle.w = targetPaddleWidth();
  serveBall();
  game.bannerTime = 2.2;
  setState('playing');
  showScreen(null);
}

function serveBall() {
  const ball = makeBall(game.paddle.x, PADDLE_Y - R, 0, -1, true, 0);
  ball.serve = true;
  game.balls = [ball];
}

function makeBall(x, y, vx, vy, stuck = false, offset = 0) {
  return { x, y, vx, vy, stuck, offset, serve: false, trail: [] };
}

function pause() {
  if (game.state !== 'playing') return;
  keys.left = keys.right = false;
  setState('paused');
  showScreen('paused', 'btn-resume');
}

function resume() {
  if (game.state !== 'paused') return;
  setState('playing');
  showScreen(null);
}

function clearEffects() {
  game.effects = {};
  game.capsules = [];
}

function loseLife() {
  game.lives -= 1;
  clearEffects();
  game.balls = [];
  fx.shake(8, 0.35);
  if (touchMode && !audio.isMuted()) {
    try { navigator.vibrate?.(120); } catch { /* not allowed in some frames */ }
  }
  keys.left = keys.right = false;
  if (game.lives > 0) {
    audio.sfx.lifeLost();
    $('lives-left').textContent = `Lives left: ${game.lives}`;
    setState('lifelost');
    showScreen('lifelost', 'btn-continue');
  } else {
    audio.sfx.gameOver();
    saveHighScore();
    $('gameover-score').textContent = `Final score: ${game.score}`;
    $('gameover-high').hidden = !(game.score > game.highAtStart && game.score > 0);
    setState('gameover');
    showScreen('gameover', null);
    requestAnimationFrame(() => document.querySelector('#screen-gameover [data-action="new-game"]').focus({ preventScroll: true }));
  }
}

function continueLevel() {
  if (game.state !== 'lifelost') return;
  game.paddle.vx = 0;
  game.paddle.w = targetPaddleWidth();
  serveBall();
  setState('playing');
  showScreen(null);
}

function levelCleared(last) {
  const cx = last.x + last.w / 2;
  const cy = last.y + last.h / 2;
  fx.burst(cx, cy, last.color, 60, 420);
  fx.burst(cx, cy, '#ffffff', 30, 300);
  fx.shake(10, 0.4);
  audio.sfx.explosion();
  clearEffects();
  game.balls = [];
  keys.left = keys.right = false;
  game.levelBonus = CONFIG.score.levelBonusBase + CONFIG.score.levelBonusPerLevel * game.level;
  game.score += game.levelBonus;

  if (game.level >= LEVEL_COUNT) {
    game.livesBonus = game.lives * CONFIG.score.lifeBonus;
    game.score += game.livesBonus;
    saveHighScore();
    setState('victory');
    game.nextFirework = 0;
    $('victory-score').textContent = '';
    $('victory-lives').textContent = '';
    $('victory-high').hidden = true;
    $('victory-buttons').hidden = true;
    showScreen('victory');
    audio.sfx.victory();
  } else {
    saveHighScore();
    setState('levelcomplete');
    $('level-bonus').textContent = 'Level bonus: +0';
    $('levelcomplete-next').hidden = true;
    $('level-caption').textContent = `Level ${game.level} cleared: ${shortName(game.level)}`;
    showScreen('levelcomplete');
    fx.confettiCorners(90);
    setTimeout(() => game.state === 'levelcomplete' && fx.confettiCorners(50), 450);
    audio.sfx.levelComplete();
  }
}

function shortName(level) {
  return LEVELS[level - 1].name;
}

function nextLevel() {
  if (game.state !== 'levelcomplete') return;
  fx.clear();
  startLevel(game.level + 1);
}

function revealSecret() {
  setState('secret');
  $('secret-text').textContent = PROMPT;
  $('secret-text').scrollTop = 0;
  $('copy-status').textContent = '';
  showScreen('secret', 'btn-copy');
}

async function copyPrompt() {
  const status = $('copy-status');
  let ok = false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(PROMPT);
      ok = true;
    }
  } catch {
    ok = false;
  }
  if (!ok) {
    const ta = document.createElement('textarea');
    ta.value = PROMPT;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus({ preventScroll: true });
    ta.select();
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
  }
  if (ok) {
    status.textContent = 'Copied!';
    audio.sfx.powerUp();
  } else {
    const range = document.createRange();
    range.selectNodeContents($('secret-text'));
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    status.textContent = touchMode ? 'Text selected: long-press it and choose Copy.' : 'Text selected: press Ctrl+C (or ⌘C) to copy.';
  }
  $('btn-copy').focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

function applyItem(type) {
  const info = ITEMS[type];
  const d = CONFIG.items.durations;
  const e = game.effects;
  game.score += CONFIG.score.itemCatch;
  const cancel = (a, b) => {
    // catching an effect while its opposite is active cancels both
    if (e[b]) { delete e[b]; return true; }
    e[a] = d[a];
    return false;
  };
  let label = info.label;
  switch (type) {
    case 'life':
      if (game.lives < CONFIG.lives.max) game.lives += 1;
      else { game.score += 250; label = 'Max lives! +250'; }
      break;
    case 'wide': if (cancel('wide', 'short')) label = 'Wide Paddle! (cancels Short)'; break;
    case 'short': if (cancel('short', 'wide')) label = 'Short Paddle… (cancels Wide)'; break;
    case 'slow': if (cancel('slow', 'fast')) label = 'Slow Ball! (cancels Fast)'; break;
    case 'fast': if (cancel('fast', 'slow')) label = 'Fast Ball… (cancels Slow)'; break;
    case 'sticky': e.sticky = d.sticky; break;
    case 'reverse': e.reverse = d.reverse; break;
    case 'multi': splitBalls(); break;
  }
  if (info.good) audio.sfx.powerUp();
  else audio.sfx.powerDown();
  fx.text(Math.max(140, Math.min(W - 140, game.paddle.x)), PADDLE_Y - 40, label, info.good ? GOOD_COLOR : BAD_COLOR);
}

function splitBalls() {
  let src = game.balls.find((b) => !b.stuck) || game.balls[0];
  if (!src) return;
  if (src.stuck) launchBall(src);
  const angle = Math.atan2(src.vx, -src.vy);
  for (const da of [-0.4, 0.4]) {
    if (game.balls.length >= CONFIG.items.maxBalls) break;
    const a = angle + da;
    const b = makeBall(src.x, src.y, Math.sin(a), -Math.cos(a));
    if (src.vy > 0) b.vy = Math.abs(b.vy);
    clampDirection(b);
    game.balls.push(b);
  }
}

// ---------------------------------------------------------------------------
// Physics
// ---------------------------------------------------------------------------

function clampDirection(b) {
  const len = Math.hypot(b.vx, b.vy) || 1;
  b.vx /= len;
  b.vy /= len;
  const maxA = CONFIG.ball.maxAngleFromVerticalDeg * DEG;
  const minVy = Math.cos(maxA);
  if (Math.abs(b.vy) < minVy) {
    b.vy = (b.vy < 0 ? -1 : 1) * minVy;
    b.vx = (b.vx < 0 ? -1 : 1) * Math.sin(maxA);
  }
}

function launchBall(b) {
  const half = game.paddle.w / 2;
  let rel = Math.max(-1, Math.min(1, b.offset / half));
  if (Math.abs(rel) < 0.08) rel = 0.25 * game.paddle.lastDir;
  const a = rel * CONFIG.ball.maxBounceAngleDeg * DEG;
  b.vx = Math.sin(a);
  b.vy = -Math.cos(a);
  b.stuck = false;
  b.serve = false;
  b.y = PADDLE_Y - R - 0.5;
}

function launchStuckBalls(includeServe = true) {
  let any = false;
  for (const b of game.balls) {
    if (b.stuck && (includeServe || !b.serve)) { launchBall(b); any = true; }
  }
  if (any) audio.sfx.launch();
}

function update(dt) {
  game.time += dt;
  if (game.bannerTime > 0) game.bannerTime -= dt;

  // timed effects
  for (const k of Object.keys(game.effects)) {
    game.effects[k] -= dt;
    if (game.effects[k] <= 0) {
      delete game.effects[k];
      if (k === 'sticky') launchStuckBalls(false);
    }
  }

  updatePaddle(dt);

  for (const b of game.balls) {
    if (b.stuck) {
      const half = game.paddle.w / 2 - R;
      b.offset = Math.max(-half, Math.min(half, b.offset));
      b.x = game.paddle.x + b.offset;
      b.y = PADDLE_Y - R;
    } else {
      moveBall(b, dt);
      if (game.state !== 'playing') return;
    }
    b.trail.push(b.x, b.y);
    if (b.trail.length > 20) b.trail.splice(0, 2);
  }

  const before = game.balls.length;
  game.balls = game.balls.filter((b) => b.y - R <= H);
  if (before > 0 && game.balls.length === 0) {
    loseLife();
    return;
  }

  updateCapsules(dt);
}

function updatePaddle(dt) {
  const p = game.paddle;
  const c = CONFIG.paddle;
  const maxSpeed = c.maxSpeed * (PORTRAIT ? CONFIG.portrait.paddleSpeedFactor : 1);
  let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (game.effects.reverse) dir = -dir;
  if (dir !== 0) {
    p.lastDir = dir;
    const accel = Math.sign(p.vx) === -dir ? c.deceleration : c.acceleration;
    p.vx += dir * accel * dt;
    p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));
  } else {
    const dec = c.deceleration * dt;
    p.vx = Math.abs(p.vx) <= dec ? 0 : p.vx - Math.sign(p.vx) * dec;
  }
  const target = targetPaddleWidth();
  p.w += (target - p.w) * Math.min(1, dt * 12);
  p.x += p.vx * dt;
  const half = p.w / 2;
  if (p.x < half) { p.x = half; p.vx = 0; }
  if (p.x > W - half) { p.x = W - half; p.vx = 0; }
}

function moveBall(b, dt) {
  const dist = ballSpeed() * dt;
  const n = Math.max(1, Math.ceil(dist / 3));
  const step = dist / n;
  for (let i = 0; i < n; i++) {
    // X axis
    b.x += b.vx * step;
    if (b.x - R < 0) { b.x = R; b.vx = Math.abs(b.vx); audio.sfx.wall(); }
    else if (b.x + R > W) { b.x = W - R; b.vx = -Math.abs(b.vx); audio.sfx.wall(); }
    let hit = findBrick(b);
    if (hit) {
      b.x -= b.vx * step;
      b.vx = -b.vx;
      hitBrick(hit);
      if (game.state !== 'playing') return;
    }

    // Y axis
    b.y += b.vy * step;
    if (b.y - R < CEILING) { b.y = CEILING + R; b.vy = Math.abs(b.vy); audio.sfx.wall(); }
    hit = findBrick(b);
    if (hit) {
      b.y -= b.vy * step;
      b.vy = -b.vy;
      hitBrick(hit);
      if (game.state !== 'playing') return;
    }

    if (paddleCollision(b)) {
      if (b.stuck) return;
    }
    if (b.y - R > H) return;
  }
}

function findBrick(b) {
  const L = game.layout;
  const c0 = Math.floor((b.x - R - L.x0) / L.cellW);
  const c1 = Math.floor((b.x + R - L.x0) / L.cellW);
  const r0 = Math.floor((b.y - R - L.y0) / L.cellH);
  const r1 = Math.floor((b.y + R - L.y0) / L.cellH);
  let best = null;
  let bestD = Infinity;
  for (let r = Math.max(0, r0); r <= Math.min(L.rows - 1, r1); r++) {
    for (let c = Math.max(0, c0); c <= Math.min(L.cols - 1, c1); c++) {
      const br = game.grid[r][c];
      if (!br) continue;
      if (b.x + R <= br.x || b.x - R >= br.x + br.w || b.y + R <= br.y || b.y - R >= br.y + br.h) continue;
      const d = Math.hypot(b.x - (br.x + br.w / 2), b.y - (br.y + br.h / 2));
      if (d < bestD) { bestD = d; best = br; }
    }
  }
  return best;
}

function hitBrick(br) {
  const cx = br.x + br.w / 2;
  const cy = br.y + br.h / 2;
  br.flash = 0.12;
  if (br.steel) {
    audio.sfx.steel();
    fx.burst(cx, cy, '#dfe6f0', 4, 120);
    return;
  }
  br.hp -= 1;
  if (br.hp > 0) {
    game.score += CONFIG.score.perHit;
    audio.sfx.crack();
    fx.burst(cx, cy, br.color, 5, 120);
    return;
  }
  game.grid[br.r][br.c] = null;
  br.dead = true;
  game.bricks = game.bricks.filter((x) => x !== br);
  game.breakableLeft -= 1;
  game.brokenThisLevel += 1;
  game.score += CONFIG.score.perBrick[br.maxHp] ?? 10;
  audio.sfx.brick(br.r);
  fx.burst(cx, cy, br.color, 14, 200);
  if (br.maxHp >= 2) fx.shake(4, 0.2);
  if (br.item) game.capsules.push({ x: cx, y: cy, type: br.item });
  if (game.breakableLeft <= 0) levelCleared(br);
}

function paddleCollision(b) {
  if (b.vy <= 0) return false;
  const p = game.paddle;
  if (b.y + R < PADDLE_Y || b.y > PADDLE_Y + PADDLE_H / 2) return false;
  if (Math.abs(b.x - p.x) > p.w / 2 + R * 0.75) return false;
  const rel = Math.max(-1, Math.min(1, (b.x - p.x) / (p.w / 2)));
  const a = rel * CONFIG.ball.maxBounceAngleDeg * DEG;
  b.vx = Math.sin(a);
  b.vy = -Math.cos(a);
  b.y = PADDLE_Y - R;
  if (game.effects.sticky) {
    b.stuck = true;
    b.offset = b.x - p.x;
  }
  audio.sfx.paddle();
  return true;
}

function updateCapsules(dt) {
  const p = game.paddle;
  for (const cap of game.capsules) {
    cap.y += CONFIG.items.fallSpeed * speedFactor() * dt;
    if (
      cap.y + CAPSULE_H / 2 >= PADDLE_Y &&
      cap.y - CAPSULE_H / 2 <= PADDLE_Y + PADDLE_H &&
      Math.abs(cap.x - p.x) <= p.w / 2 + CAPSULE_W / 2
    ) {
      cap.caught = true;
      applyItem(cap.type);
    }
  }
  game.capsules = game.capsules.filter((c) => !c.caught && c.y - CAPSULE_H / 2 < H);
}

// ---------------------------------------------------------------------------
// Per-frame (non-physics) updates
// ---------------------------------------------------------------------------

function updateFrame(dt) {
  game.stateTime += dt;
  for (const b of game.bricks) if (b.flash > 0) b.flash -= dt;

  // score counter
  if (game.displayScore < game.score) {
    const diff = game.score - game.displayScore;
    game.displayScore = Math.min(game.score, game.displayScore + Math.max(1, Math.ceil(diff * Math.min(1, dt * 3.5)), Math.ceil(400 * dt)));
  } else {
    game.displayScore = game.score;
  }

  if (game.state === 'levelcomplete') {
    const t = Math.min(1, game.stateTime / 1.6);
    $('level-bonus').textContent = `Level bonus: +${Math.round(game.levelBonus * t)}`;
    if (game.stateTime >= 2.5 && $('levelcomplete-next').hidden) {
      $('levelcomplete-next').hidden = false;
      requestAnimationFrame(() => $('btn-next').focus({ preventScroll: true }));
    }
  }

  if (game.state === 'victory' || game.state === 'secret') {
    const t = game.stateTime;
    game.nextFirework -= dt;
    const busy = game.state === 'victory' && t < 6;
    if (game.nextFirework <= 0) {
      fx.firework(80 + Math.random() * (W - 160), 90 + Math.random() * 300);
      const gap = busy ? 0.22 : 0.9;
      game.nextFirework = fx.reduced ? gap * 3 : gap;
    }
    if (game.state === 'victory') {
      const k = Math.min(1, t / 3);
      const before = game.score - game.levelBonus - game.livesBonus;
      $('victory-score').textContent = `Final score: ${Math.round(before + (game.levelBonus + game.livesBonus) * k)}`;
      if (t > 1) $('victory-lives').textContent = `Lives bonus: ${game.lives} × ${CONFIG.score.lifeBonus} = +${game.livesBonus}`;
      if (t > 3) $('victory-high').hidden = !(game.score > game.highAtStart);
      if (t >= 6 && $('victory-buttons').hidden) {
        $('victory-buttons').hidden = false;
        requestAnimationFrame(() => $('btn-reveal').focus({ preventScroll: true }));
      }
    }
  }

  fx.update(dt, () => audio.sfx.pop());
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

const background = document.createElement('canvas');
function paintBackground() {
  background.width = W;
  background.height = H;
  const b = background.getContext('2d');
  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#161d3a');
  g.addColorStop(1, '#251a45');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
  b.fillStyle = 'rgba(255,255,255,0.025)';
  for (let x = 0; x < W; x += 32) b.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 32) b.fillRect(0, y, W, 1);
  const rng = mulberry32(42);
  const stars = Math.round((W * H) / 9900);
  for (let i = 0; i < stars; i++) {
    b.fillStyle = `rgba(255,255,255,${0.15 + rng() * 0.35})`;
    const s = rng() < 0.85 ? 1 : 2;
    b.fillRect(Math.floor(rng() * W), Math.floor(HUD_H + rng() * (H - HUD_H)), s, s);
  }
}

function drawBrick(b) {
  const x = b.x + 1;
  const y = b.y + 1;
  const w = b.w - 2;
  const h = b.h - 2;
  if (b.steel) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#d5dce6');
    g.addColorStop(0.5, '#8a94a6');
    g.addColorStop(1, '#5d6678');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#3b4252';
    ctx.fillRect(x, y + h - 2, w, 2);
    ctx.fillRect(x + w - 2, y, 2, h);
    ctx.fillStyle = '#2b303b';
    for (const [rx, ry] of [[x + 3, y + 3], [x + w - 6, y + 3], [x + 3, y + h - 6], [x + w - 6, y + h - 6]]) ctx.fillRect(rx, ry, 3, 3);
    if (b.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x, y, w, h); }
    return;
  }
  const damage = b.maxHp - b.hp;
  const base = damage > 0 ? shade(b.color, -0.2 * damage) : b.color;
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = shade(b.color, 0.35 - 0.15 * damage);
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y, 2, h);
  ctx.fillStyle = shade(b.color, -0.35 - 0.1 * damage);
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x + w - 2, y, 2, h);
  if (b.dark) {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  }
  if (b.maxHp >= 2) {
    // tough bricks get faint corner studs (two pairs for 3-hit bricks)
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + 4, y + 4, 3, 3);
    ctx.fillRect(x + w - 7, y + h - 7, 3, 3);
    if (b.maxHp >= 3) {
      ctx.fillRect(x + w - 7, y + 4, 3, 3);
      ctx.fillRect(x + 4, y + h - 7, 3, 3);
    }
  }
  if (damage > 0) {
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < Math.min(damage, b.cracks.length); i++) {
      const c = b.cracks[i];
      ctx.beginPath();
      c.pts.forEach(([px, py], j) => (j ? ctx.lineTo(x + px, y + py) : ctx.moveTo(x + px, y + py)));
      ctx.moveTo(x + c.branch[0][0], y + c.branch[0][1]);
      ctx.lineTo(x + c.branch[1][0], y + c.branch[1][1]);
      ctx.stroke();
    }
  }
  if (b.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${b.flash * 4})`;
    ctx.fillRect(x, y, w, h);
  }
}

function drawPaddle() {
  const p = game.paddle;
  const x = Math.round(p.x - p.w / 2);
  const w = Math.round(p.w);
  const y = PADDLE_Y;
  ctx.save();
  let main = '#4cc9f0';
  let dark = '#1b6f9a';
  if (game.effects.reverse) { main = '#ff4d5e'; dark = '#8a1a26'; }
  else if (game.effects.sticky) { main = '#7ee08a'; dark = '#2a7a3a'; }
  ctx.shadowColor = main;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.roundRect(x, y, w, PADDLE_H, 7);
  const g = ctx.createLinearGradient(0, y, 0, y + PADDLE_H);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, main);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x + 8, y + 3, w - 16, 2);
  ctx.fillStyle = dark;
  ctx.fillRect(x + 4, y + 4, 4, PADDLE_H - 8);
  ctx.fillRect(x + w - 8, y + 4, 4, PADDLE_H - 8);
  ctx.restore();
}

function drawBall(b) {
  const t = b.trail;
  const n = t.length / 2;
  for (let i = 0; i < n - 1; i++) {
    const k = (i + 1) / n;
    ctx.globalAlpha = k * 0.35;
    ctx.fillStyle = game.effects.fast ? '#ff8a5c' : game.effects.slow ? '#7fd6ff' : '#ffe9a8';
    const s = R * (0.4 + k * 0.6);
    ctx.beginPath();
    ctx.arc(t[i * 2], t[i * 2 + 1], s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.shadowColor = '#fff6c0';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe28a';
  ctx.beginPath();
  ctx.arc(b.x + 1.5, b.y + 1.5, R * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function drawHeart(x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.45);
  ctx.bezierCurveTo(-s * 0.75, -s * 0.05, -s * 0.35, -s * 0.6, 0, -s * 0.2);
  ctx.bezierCurveTo(s * 0.35, -s * 0.6, s * 0.75, -s * 0.05, 0, s * 0.45);
  ctx.fill();
  ctx.restore();
}

function drawHud() {
  ctx.fillStyle = 'rgba(4,6,14,0.82)';
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = '#2b3558';
  ctx.fillRect(0, HUD_H, W, 2);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const label = (txt, x, y) => {
    ctx.font = `bold 14px ${UI_FONT}`;
    ctx.fillStyle = '#8fa3cc';
    ctx.fillText(txt, x, y);
    return x + ctx.measureText(txt).width + 8;
  };
  const value = (txt, x, y, color = '#ffffff') => {
    ctx.font = `bold 22px ${NUM_FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(txt, x, y + 1);
    return x + ctx.measureText(txt).width;
  };
  const score = String(Math.floor(game.displayScore)).padStart(6, '0');
  const hi = String(Math.max(game.highScore, Math.floor(game.displayScore))).padStart(6, '0');
  const buttonsLeft = $('hud-buttons').offsetLeft;
  const max = CONFIG.lives.max;
  const hearts = (right, y) => {
    for (let i = 0; i < max; i++) {
      const x = right - (max - 1 - i) * 24 - 12;
      drawHeart(x, y + 1, 18, i < game.lives ? '#ff4d6d' : 'rgba(255,255,255,0.12)');
    }
  };
  const levelText = (x, y) => {
    ctx.textAlign = 'center';
    ctx.font = `bold 22px ${UI_FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Level ${game.level}/${LEVEL_COUNT}`, x, y + 1);
    ctx.textAlign = 'left';
  };

  if (PORTRAIT) {
    // two rows: score + level + buttons, then high score + lives
    const y1 = 31;
    const y2 = 72;
    const scoreEnd = value(score, label('SCORE', 14, y1), y1);
    levelText((scoreEnd + buttonsLeft) / 2, y1);
    value(hi, label('HIGH', 14, y2), y2, '#ffd60a');
    hearts(W - 14, y2);
  } else {
    const y = HUD_H / 2;
    value(score, label('SCORE', 14, y), y);
    const hiEnd = value(hi, label('HIGH', 214, y), y, '#ffd60a');
    const heartsRight = buttonsLeft - 14;
    hearts(heartsRight, y);
    levelText((hiEnd + heartsRight - max * 24) / 2, y);
  }
}

function drawEffectsRow() {
  const active = Object.entries(game.effects);
  if (!active.length) return;
  let x = 12;
  const y = HUD_H + 8;
  for (const [type, left] of active) {
    const good = ITEMS[type].good;
    const color = good ? GOOD_COLOR : BAD_COLOR;
    const total = CONFIG.items.durations[type];
    const blink = left < 2 && Math.floor(left * 6) % 2 === 0;
    ctx.globalAlpha = blink ? 0.45 : 1;
    ctx.fillStyle = 'rgba(4,6,14,0.75)';
    ctx.beginPath();
    ctx.roundRect(x, y, 76, 26, 6);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    drawItemIcon(ctx, type, x + 14, y + 12, 13, color);
    ctx.font = `bold 15px ${NUM_FONT}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.ceil(left)}s`, x + 30, y + 12);
    ctx.fillStyle = color;
    ctx.fillRect(x + 4, y + 21, Math.max(0, Math.min(1, left / total) * 68), 2);
    ctx.globalAlpha = 1;
    x += 84;
  }
}

function drawReverseWarning() {
  if (!game.effects.reverse) return;
  const pulse = 0.5 + 0.5 * Math.sin(game.time * 12);
  ctx.save();
  ctx.strokeStyle = `rgba(255,77,94,${0.35 + pulse * 0.4})`;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, HUD_H + 6, W - 8, H - HUD_H - 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 30px ${UI_FONT}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  const txt = 'REVERSED CONTROLS!';
  const y = PADDLE_Y - 70;
  ctx.strokeText(txt, W / 2, y);
  ctx.fillStyle = `rgba(255,${90 + pulse * 120},${100 + pulse * 60},1)`;
  ctx.fillText(txt, W / 2, y);
  // swapped arrows
  const tw = ctx.measureText(txt).width / 2 + 40;
  for (const s of [-1, 1]) {
    const cx = W / 2 + s * tw;
    ctx.beginPath();
    ctx.moveTo(cx - 14, y - 5); ctx.lineTo(cx + 14, y - 5); ctx.lineTo(cx + 8, y - 11);
    ctx.moveTo(cx + 14, y + 5); ctx.lineTo(cx - 14, y + 5); ctx.lineTo(cx - 8, y + 11);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

// The strip under the paddle on the tall touch board, where the thumb usually rests.
function drawThumbLane() {
  if (!PORTRAIT || !touchMode) return;
  const y = PADDLE_Y + PADDLE_H + 26;
  const h = H - y - 18;
  if (h < 40) return;
  const waiting = game.balls.some((b) => b.serve);
  ctx.save();
  ctx.globalAlpha = waiting ? 0.55 + 0.2 * Math.sin(game.time * 4) : 0.22;
  ctx.fillStyle = 'rgba(76,201,240,0.08)';
  ctx.strokeStyle = 'rgba(76,201,240,0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.roundRect(24, y, W - 48, h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  const cy = y + h / 2;
  ctx.fillStyle = '#9fe3ff';
  ctx.font = `bold 20px ${UI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('drag anywhere to move', W / 2, cy);
  for (const s of [-1, 1]) {
    const x = W / 2 + s * 150;
    ctx.beginPath();
    ctx.moveTo(x + s * 14, cy);
    ctx.lineTo(x - s * 4, cy - 12);
    ctx.lineTo(x - s * 4, cy + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCenterText(txt, y, size, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${size}px ${UI_FONT}`;
  const fit = ctx.measureText(txt).width;
  if (fit > W - 40) ctx.font = `bold ${Math.floor((size * (W - 40)) / fit)}px ${UI_FONT}`;
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(txt, W / 2, y);
  ctx.fillStyle = color;
  ctx.fillText(txt, W / 2, y);
  ctx.restore();
}

let fps = 60;

function render() {
  ctx.drawImage(background, 0, 0);
  const shake = fx.shakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);

  if (game.state === 'title') {
    ctx.globalAlpha = 0.22;
    for (const b of game.bricks) drawBrick(b);
    ctx.globalAlpha = 1;
  } else {
    if (game.state === 'playing' || game.state === 'paused') drawThumbLane();
    for (const b of game.bricks) drawBrick(b);
    for (const cap of game.capsules) drawCapsule(ctx, cap, game.time);
    if (game.state !== 'secret' && game.state !== 'victory') drawPaddle();
    for (const b of game.balls) drawBall(b);
  }
  fx.draw(ctx);
  ctx.restore();

  if (game.state !== 'title') {
    drawHud();
    drawEffectsRow();
    if (game.state === 'playing') {
      drawReverseWarning();
      const top = game.layout.bottom;
      const gap = PADDLE_Y - top;
      if (game.bannerTime > 0) {
        const a = Math.min(1, game.bannerTime / 0.5);
        drawCenterText(`Level ${game.level}: ${LEVELS[game.level - 1].name}`, top + gap * 0.25, 34, '#ffffff', a);
      }
      const stuck = game.balls.some((b) => b.stuck);
      if (stuck) {
        const a = 0.55 + 0.45 * Math.sin(game.time * 5);
        const serving = game.balls.some((b) => b.serve);
        const how = touchMode ? 'Tap' : 'Press Space';
        drawCenterText(`${how} to ${serving ? 'launch' : 'release'}`, top + gap * 0.6, 22, '#ffe9a8', a);
      }
    }
  }
  fx.drawTexts(ctx);

  if (DEBUG) {
    ctx.save();
    ctx.font = `bold 14px ${NUM_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(8, H - 46, 250, 38);
    ctx.fillStyle = '#7CFC00';
    ctx.fillText(`FPS ${fps.toFixed(0)}  balls ${game.balls.length}`, 14, H - 42);
    ctx.fillText(`bricks left ${game.breakableLeft}  [N] clear`, 14, H - 25);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------

let last = performance.now();
let acc = 0;
let focusCheck = 0;

function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  if (dt > 0) fps += (1 / dt - fps) * 0.05;

  if (game.state === 'playing') {
    acc += dt;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
      if (game.state !== 'playing') { acc = 0; break; }
    }
  } else {
    acc = 0;
  }
  updateFrame(dt);
  render();

  focusCheck -= dt;
  if (focusCheck <= 0) { focusCheck = 0.5; updateFocusHint(); }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------
// Scaling, focus, full screen
// ---------------------------------------------------------------------------

let viewScale = 1; // screen px per board px
let layoutKey = '';

// Wide 4:3 board for desktops and sideways phones; a tall board that fills the screen for
// upright phones (and any container that is clearly taller than wide).
function computeLayout(cw, ch) {
  const P = CONFIG.portrait;
  if (cw > 0 && ch > 0 && cw / ch < P.whenAspectBelow) {
    const h = Math.round(Math.min(P.maxHeight, Math.max(P.minHeight, (P.width * ch) / cw)));
    const zone = Math.round(Math.min(P.thumbZone.max, Math.max(P.thumbZone.min, h * P.thumbZone.share)));
    return { portrait: true, w: P.width, h, hud: 92, radius: P.ballRadius, paddleY: h - zone };
  }
  return { portrait: false, w: CONFIG.width, h: CONFIG.height, hud: 52, radius: CONFIG.ball.radius, paddleY: CONFIG.paddle.y };
}

function applyLayout(next) {
  const flipped = next.portrait !== PORTRAIT;
  const old = { w: W, h: H, ceiling: CEILING, bottom: game.layout?.bottom ?? BRICK_TOP, paddleY: PADDLE_Y };
  W = next.w;
  H = next.h;
  PORTRAIT = next.portrait;
  HUD_H = next.hud;
  CEILING = HUD_H + 2;
  BRICK_TOP = HUD_H + 40;
  R = next.radius;
  PADDLE_Y = next.paddleY;
  canvas.width = W;
  canvas.height = H;
  stageEl.style.width = `${W}px`;
  stageEl.style.height = `${H}px`;
  gameEl.classList.toggle('portrait', PORTRAIT);
  fx.width = W;
  fx.height = H;
  paintBackground();
  if (!game.layout) return;

  // carry a game in progress over to the new board
  if (flipped) fx.clear();
  placeBricks();
  const sx = W / old.w;
  const from = [0, old.ceiling, old.bottom, old.paddleY, old.h];
  const to = [0, CEILING, game.layout.bottom, PADDLE_Y, H];
  const mapY = (y) => {
    for (let i = 1; i < from.length; i++) {
      if (y <= from[i] || i === from.length - 1) {
        const t = (y - from[i - 1]) / (from[i] - from[i - 1] || 1);
        return to[i - 1] + t * (to[i] - to[i - 1]);
      }
    }
    return y;
  };
  const p = game.paddle;
  p.w = targetPaddleWidth();
  p.x = Math.max(p.w / 2, Math.min(W - p.w / 2, p.x * sx));
  for (const b of game.balls) {
    b.trail = [];
    b.offset *= sx;
    if (b.stuck) {
      b.x = p.x + b.offset;
      b.y = PADDLE_Y - R;
      continue;
    }
    b.x = Math.max(R, Math.min(W - R, b.x * sx));
    b.y = mapY(b.y);
    if (findBrick(b)) b.y = game.layout.bottom + R + 2;
  }
  for (const c of game.capsules) {
    c.x *= sx;
    c.y = mapY(c.y);
  }
  // turning the phone mid-game: stop so the player can get a grip again
  if (flipped) pause();
}

function resize() {
  const cw = gameEl.clientWidth;
  const ch = gameEl.clientHeight;
  const next = computeLayout(cw, ch);
  const key = `${next.w}x${next.h}:${next.paddleY}`;
  if (key !== layoutKey) {
    layoutKey = key;
    applyLayout(next);
  }
  const s = Math.min(cw / W, ch / H) || 1;
  viewScale = s;
  stageEl.style.transform = `scale(${s})`;
  stageEl.style.left = `${Math.round((cw - W * s) / 2)}px`;
  stageEl.style.top = `${Math.round((ch - H * s) / 2)}px`;
}

window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(gameEl);

function updateFocusHint() {
  $('focus-hint').hidden = touchMode || document.hasFocus() || game.state === 'secret';
}

function setTouchMode(on) {
  if (touchMode === on) return;
  touchMode = on;
  gameEl.classList.toggle('touch', on);
  updateFocusHint();
}

window.addEventListener('blur', () => {
  keys.left = keys.right = false;
  touches.clear();
  pause();
  updateFocusHint();
});
window.addEventListener('focus', updateFocusHint);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

// Touch: drag anywhere to move the paddle (it follows the finger's sideways movement, so
// the finger never has to cover the paddle), tap anywhere to launch / release the ball.
const touches = new Map(); // pointerId -> { x, startX, startY, t0, moved }
const isTouch = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';

gameEl.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (isTouch(e)) setTouchMode(true);
  if (!e.target.closest('button, pre')) {
    e.preventDefault();
    gameEl.focus({ preventScroll: true });
    if (isTouch(e)) {
      touches.set(e.pointerId, { x: e.clientX, startX: e.clientX, startY: e.clientY, t0: performance.now(), moved: false });
      try { gameEl.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    }
  }
  setTimeout(updateFocusHint, 0);
});

gameEl.addEventListener('pointermove', (e) => {
  const t = touches.get(e.pointerId);
  if (!t) return;
  const dx = e.clientX - t.x;
  t.x = e.clientX;
  if (Math.hypot(e.clientX - t.startX, e.clientY - t.startY) > CONFIG.touch.tapMaxMove) t.moved = true;
  if (game.state === 'playing' && dx !== 0) dragPaddle((dx / viewScale) * CONFIG.touch.dragGain);
});

function endTouch(e, cancelled) {
  const t = touches.get(e.pointerId);
  if (!t) return;
  touches.delete(e.pointerId);
  const tap = !cancelled && !t.moved && performance.now() - t.t0 <= CONFIG.touch.tapMaxMs;
  if (tap && game.state === 'playing') launchStuckBalls();
}

gameEl.addEventListener('pointerup', (e) => { audio.unlock(); endTouch(e, false); });
gameEl.addEventListener('pointercancel', (e) => endTouch(e, true));
// iOS only unlocks audio on touchend
gameEl.addEventListener('touchend', () => audio.unlock(), { passive: true });

function dragPaddle(dx) {
  const p = game.paddle;
  if (game.effects.reverse) dx = -dx;
  const half = p.w / 2;
  p.x = Math.max(half, Math.min(W - half, p.x + dx));
  p.vx = 0;
  if (dx) p.lastDir = Math.sign(dx);
}

const fsButton = $('btn-fullscreen');
const fsSupported = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
if (!fsSupported) fsButton.hidden = true;

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

function toggleFullscreen() {
  if (!fsSupported) return;
  let result;
  if (isFullscreen()) {
    result = (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } else {
    result = (gameEl.requestFullscreen || gameEl.webkitRequestFullscreen).call(gameEl);
  }
  if (result && result.catch) result.catch(() => {});
}

function onFullscreenChange() {
  const on = isFullscreen();
  fsButton.classList.toggle('is-on', on);
  const label = on ? 'Exit full screen (F)' : 'Full screen (F)';
  fsButton.title = label;
  fsButton.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
  resize();
}
document.addEventListener('fullscreenchange', onFullscreenChange);
document.addEventListener('webkitfullscreenchange', onFullscreenChange);

const muteButton = $('btn-mute');
function refreshMuteButton() {
  const m = audio.isMuted();
  muteButton.classList.toggle('is-on', m);
  muteButton.title = m ? 'Unmute (M)' : 'Mute (M)';
  muteButton.setAttribute('aria-label', m ? 'Unmute' : 'Mute');
}
function toggleMute() {
  audio.setMuted(!audio.isMuted());
  refreshMuteButton();
}
refreshMuteButton();

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

function onButton(el, handler) {
  el.addEventListener('click', (e) => {
    audio.unlock();
    handler(e);
    // after a mouse click, give focus back to the game so Space doesn't re-trigger the button
    if (e.detail > 0 && el.closest('#hud-buttons')) gameEl.focus({ preventScroll: true });
  });
}

onButton($('btn-pause'), pause);
onButton(muteButton, toggleMute);
onButton(fsButton, toggleFullscreen);
onButton($('btn-start'), () => { audio.sfx.ui(); newGame(START_LEVEL || 1); });
onButton($('btn-resume'), resume);
onButton($('btn-continue'), () => { audio.sfx.ui(); continueLevel(); });
onButton($('btn-next'), () => { audio.sfx.ui(); nextLevel(); });
onButton($('btn-reveal'), () => { audio.sfx.ui(); revealSecret(); });
onButton($('btn-copy'), copyPrompt);
document.querySelectorAll('[data-action="new-game"]').forEach((el) => onButton(el, () => { audio.sfx.ui(); newGame(1); }));

// ---------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------

const SCROLL_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Spacebar', 'PageUp', 'PageDown', 'Home', 'End']);

function isSpace(e) {
  return e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar';
}

window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.key !== 'Unidentified' && e.key !== 'Process') setTouchMode(false);
  const target = e.target instanceof Element ? e.target : null;
  const onButtonEl = target && target.tagName === 'BUTTON';
  const inPre = target && target.id === 'secret-text';
  const playing = game.state === 'playing';

  if (SCROLL_KEYS.has(e.key) || isSpace(e)) {
    if (inPre) {
      // scroll the prompt panel ourselves so the parent page never scrolls
      const pre = target;
      const page = pre.clientHeight * 0.9;
      const amounts = { ArrowDown: 40, ArrowUp: -40, PageDown: page, PageUp: -page, ' ': page, Home: -1e9, End: 1e9 };
      if (e.key in amounts) pre.scrollTop += amounts[e.key];
      e.preventDefault();
    } else if (!(onButtonEl && !playing && isSpace(e))) {
      e.preventDefault();
    }
  }

  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

  if (key === 'ArrowLeft') { keys.left = true; return; }
  if (key === 'ArrowRight') { keys.right = true; return; }

  if (isSpace(e)) {
    if (playing) {
      if (!e.repeat) launchStuckBalls();
      if (onButtonEl) gameEl.focus({ preventScroll: true });
    } else if (!onButtonEl && !inPre && !e.repeat) {
      clickPrimaryButton();
    }
    return;
  }
  if (key === 'Enter' && !playing && !onButtonEl && !inPre && !e.repeat) {
    e.preventDefault();
    clickPrimaryButton();
    return;
  }

  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (key === 'p' || key === 'Escape') {
    if (playing) pause();
    else if (game.state === 'paused') resume();
    return;
  }
  if (key === 'm') { toggleMute(); return; }
  if (key === 'f') { toggleFullscreen(); return; }
  if (key === 'n' && DEBUG && playing) { debugClearLevel(); return; }
}, { capture: true });

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft') keys.left = false;
  if (e.key === 'ArrowRight') keys.right = false;
  const target = e.target instanceof Element ? e.target : null;
  if (isSpace(e) && target && target.tagName === 'BUTTON' && game.state === 'playing') e.preventDefault();
}, { capture: true });

// Space/Enter while the game container (not a button) has focus presses the overlay's main button.
function clickPrimaryButton() {
  const screen = document.querySelector('.screen:not([hidden])');
  if (!screen || screen.id === 'screen-secret') return;
  const btn = [...screen.querySelectorAll('button')].find((b) => b.offsetParent !== null);
  if (btn) btn.click();
}

function debugClearLevel() {
  const remaining = game.bricks.filter((b) => !b.steel);
  if (!remaining.length) return;
  const lastBrick = remaining[remaining.length - 1];
  for (const b of remaining) {
    game.grid[b.r][b.c] = null;
    game.score += CONFIG.score.perBrick[b.maxHp] ?? 10;
  }
  game.bricks = game.bricks.filter((b) => b.steel);
  game.breakableLeft = 0;
  levelCleared(lastBrick);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

setTouchMode(window.matchMedia('(pointer: coarse)').matches);
resize();
if (START_LEVEL) {
  game.highAtStart = game.highScore;
  newGame(START_LEVEL);
} else {
  goTitle();
}
gameEl.focus({ preventScroll: true });
updateFocusHint();
requestAnimationFrame(frame);

// Exposed for debugging in the console.
window.__brickBreaker = { game, CONFIG };
