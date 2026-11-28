# Morty's Brick Breaker

A modern take on Atari's 1976 arcade game *Breakout*: 10 levels where the bricks form pixel-art pictures, with power-ups, power-downs, particles, confetti and fireworks.

Plain HTML, CSS and vanilla JavaScript (ES modules) on an HTML5 canvas. No build step, no dependencies, no external fonts or CDNs, so it works fully offline.

## Run it

```bash
cd /home/mv/projects/morty-brick-breaker
python3 -m http.server 8080
```

Then open <http://localhost:8080>.

ES modules need to be served over HTTP, so opening `index.html` directly from disk won't work.

## Controls

**Phone / touch screen**

| Gesture | Action |
| --- | --- |
| Drag anywhere | Move the paddle. It follows your finger's sideways movement like a trackpad, so your thumb can rest below the paddle (or anywhere) without covering the ball |
| Tap anywhere | Launch the ball / release a ball held by the Sticky Paddle |
| Pause button (top right) | Pause. The game also pauses when you switch apps or turn the phone |
| Tap a button | Press it |

**Keyboard**

| Key | Action |
| --- | --- |
| ← / → | Move the paddle |
| Space | Launch the ball / release a ball held by the Sticky Paddle |
| P or Esc | Pause / resume (also the pause button, top right) |
| M | Mute / unmute (also the speaker button, top right) |
| F | Full screen (also the button, top right) |
| Enter / Space on a focused button | Press it (every button also works with the mouse) |

Hints on screen follow what you use: "Tap to launch" after a touch, "Press Space to launch" after a key press.

## Phones and desktops

- **Wide board** (desktops, phones held sideways): 960×720 (4:3), scaled to fit with black bars where needed.
- **Tall board** (phones held upright, or any window clearly taller than wide): 540 px wide with a height that matches the screen, so it fills an upright phone. The pictures shrink evenly to the narrower board, the HUD uses two rows, and there's a thumb lane under the paddle.
- Turning the phone mid-level keeps the game and pauses it.
- Board sizes, the thumb lane, ball/paddle sizes on the tall board and the touch drag speed are in `src/config.js` (`portrait` and `touch`).

## Power-ups and power-downs

About 12% of the breakable bricks hide a capsule. Catch it with the paddle.

- **Green (good):** L Extra Life, W Wide Paddle, S Slow Ball, M Multi-Ball, C Sticky Paddle
- **Red (bad):** N Short Paddle, F Fast Ball, R Reverse Controls

Catching an effect while its opposite is active (Wide/Short, Slow/Fast) cancels both.

## Publish it at harilari.com/atari

The simplest setup, and the best one for phones: copy the folder's files to `/atari/` on the web server, so `www.harilari.com/atari/` serves `index.html` directly. The game then fills the whole browser window on any device. All paths are relative, so no changes are needed.

Ask the server to revalidate the files (for example `Cache-Control: no-cache` for `.html`, `.js` and `.css`), otherwise browsers may keep running an old version for a while after an update.

## Embed it in a page

If it has to live inside another page instead, use an iframe. This one is 4:3 on wide screens and fills the screen height on upright phones:

```html
<iframe
  class="brick-breaker"
  src="/atari/index.html"
  title="Morty's Brick Breaker"
  allow="fullscreen; clipboard-write; autoplay"
  allowfullscreen
></iframe>
<style>
  .brick-breaker { display: block; width: 100%; max-width: 1200px; margin: 0 auto; border: 0; aspect-ratio: 4 / 3; }
  @media (max-aspect-ratio: 4/5) { .brick-breaker { aspect-ratio: auto; height: 100dvh; } }
</style>
```

- The game picks the wide or tall board from the iframe's shape and scales to any size.
- Keyboard input needs the frame to have focus. Clicking anywhere on the game focuses it, and a "Click to play" hint shows while it doesn't (only for keyboard players; touch needs no focus).
- Arrow keys and Space never scroll the parent page.
- `allow="fullscreen"` and `allowfullscreen` enable the full screen button. Without them the button is hidden.
- `clipboard-write` lets the "Copy to Clipboard" button on the secret screen work inside the frame. Without it, the text is selected so you can press Ctrl+C.

## Developer helpers

- `?level=N` starts directly at level N, e.g. <http://localhost:8080/?level=7>
- `?debug=1` shows the FPS and lets the **N** key clear the current level instantly
- Both can be combined: `?level=10&debug=1`

## Tweaking

- All difficulty numbers (ball speed, paddle width, item share, power-down share, durations, scoring) live in one commented object in `src/config.js`.
- Level pictures are ASCII grids with a color legend in `src/levels.js`. A dev check warns in the console if a grid has rows of unequal length or uses characters missing from its legend.

## Files

```
index.html        page, overlays and buttons
style.css         layout, scaling, overlay styling
src/main.js       game loop, state machine, physics, rendering, input
src/config.js     all tunable numbers
src/levels.js     the 10 level pictures
src/powerups.js   item types, seeded placement, capsule and icon drawing
src/effects.js    particles, confetti, fireworks, floating labels, screen shake
src/audio.js      synthesized sound effects (Web Audio API)
src/prompt.js     the prompt that created this game
```
