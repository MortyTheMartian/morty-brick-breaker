// All gameplay tuning lives here. Values written as { first, last } are
// interpolated linearly from Level 1 (first) to Level 10 (last).

export const CONFIG = {
  // Internal canvas resolution for desktops and phones held sideways (4:3).
  // The canvas is scaled to fit its container.
  width: 960,
  height: 720,

  // Upright phones (and any container taller than it is wide) get a tall board instead:
  // a fixed width and a height that follows the screen's shape, so it fills the screen.
  portrait: {
    whenAspectBelow: 0.85, // container width / height below this switches to the tall board
    width: 540,
    minHeight: 820,
    maxHeight: 1200,
    thumbZone: { share: 0.2, min: 120, max: 210 }, // room below the paddle for the thumb, px
    ballRadius: 8,
    paddleWidth: { first: 100, last: 80 },
    speedFactor: 1.15,       // ball and capsules travel further, so they move a bit faster
    paddleSpeedFactor: 0.75, // keyboard paddle speed on the narrower board
  },

  touch: {
    // The paddle follows the finger's sideways movement (like a trackpad), anywhere on screen.
    dragGain: 1.3,    // paddle moves 1.3× the finger's distance on screen
    tapMaxMove: 12,   // a touch that moves less than this many screen px...
    tapMaxMs: 350,    // ...and lifts within this time counts as a tap (launch / release)
  },

  lives: {
    start: 3, // lives at the start of a new game
    max: 5,   // Extra Life power-ups can't go above this
  },

  ball: {
    radius: 7,
    // Launch speed in pixels per second: comfortable at Level 1, about +45% by Level 10.
    speed: { first: 380, last: 550 },
    // Tiny speed-up while a level is in progress: +1.5% every 10 bricks broken, capped at +12%.
    speedUpEveryBricks: 10,
    speedUpStep: 0.015,
    speedUpCap: 0.12,
    // Paddle bounce: hitting the paddle edge sends the ball out at up to this angle from vertical.
    maxBounceAngleDeg: 60,
    // Safety clamp so the ball never travels almost horizontally (max angle from vertical).
    maxAngleFromVerticalDeg: 65,
  },

  paddle: {
    // Paddle width in pixels: 100% at Level 1 down to 80% at Level 10.
    width: { first: 128, last: 102 },
    height: 16,
    y: 668,            // top edge of the paddle
    maxSpeed: 820,     // px/s
    acceleration: 9000, // px/s² while an arrow key is held
    deceleration: 12000, // px/s² when keys are released or direction is reversed
  },

  bricks: {
    // Highest hit points allowed per level (index 0 = Level 1). Levels 1–2 have no tough
    // bricks; the level designs in levels.js decide which bricks are tough, and this caps them.
    maxHp: [1, 1, 2, 2, 2, 2, 2, 2, 3, 3],
    // Steel (unbreakable) bricks only appear from this level on. Before it they become normal bricks.
    steelFromLevel: 6,
  },

  items: {
    share: 0.12, // fraction of breakable bricks hiding a power-up or power-down (10–15%)
    // Fraction of hidden items that are power-downs: ~20% in Level 1 up to ~45% in Level 10.
    powerDownShare: { first: 0.20, last: 0.45 },
    fallSpeed: 150, // capsule fall speed, px/s
    // Relative odds of each item type within its group (good / bad).
    weights: { life: 1, wide: 3, slow: 3, multi: 3, sticky: 2, short: 3, fast: 3, reverse: 2 },
    durations: { wide: 15, slow: 10, sticky: 15, short: 12, fast: 10, reverse: 6 }, // seconds
    wideFactor: 1.5,
    shortFactor: 0.6,
    slowFactor: 0.7,  // ball 30% slower
    fastFactor: 1.35, // ball 35% faster
    maxBalls: 12,
  },

  score: {
    perHit: 5,                       // hitting a tough brick without breaking it
    perBrick: { 1: 10, 2: 25, 3: 50 }, // breaking a brick, by its starting hit points
    itemCatch: 50,
    levelBonusBase: 500,             // level bonus = base + perLevel × level number
    levelBonusPerLevel: 100,
    lifeBonus: 1000,                 // per remaining life after beating Level 10
  },
};

export const LEVEL_COUNT = 10;

// Interpolate a { first, last } range for a level number (1..10).
export function levelValue(range, level) {
  const t = Math.min(1, Math.max(0, (level - 1) / (LEVEL_COUNT - 1)));
  return range.first + (range.last - range.first) * t;
}
