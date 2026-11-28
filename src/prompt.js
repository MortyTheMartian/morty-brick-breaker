// The full prompt that created this game, shown after beating Level 10.
export const PROMPT = `=== BEGIN PROMPT ===

You are building a complete, polished browser game: a modern take on the 1976 Atari arcade game "Breakout". Work autonomously until the game is fully playable on localhost. Do not ask me questions. Make sensible decisions and list them at the end.

# 1. Project setup
- Create the project in: /home/mv/projects/morty-brick-breaker
- Game title shown on screen: "Morty's Brick Breaker"
- Use plain HTML + CSS + vanilla JavaScript (ES modules) and an HTML5 <canvas>. No frameworks, no build step, no npm dependencies, no external CDNs or fonts. Everything must work offline.
- Suggested structure:
  - index.html
  - style.css
  - src/main.js (game loop, state machine)
  - src/levels.js (all 10 level designs)
  - src/powerups.js
  - src/effects.js (particles, confetti, fireworks)
  - src/audio.js (tiny sound effects made with the Web Audio API, no audio files)
  - src/prompt.js (exports this prompt as a string, see section 8)
  - README.md (how to run it, controls, how to embed it in an iframe)
- Run it locally with: \`python3 -m http.server 8080\` from the project folder, then open http://localhost:8080

# 2. Phones, desktops, embedding and full screen (prepare for it now, but don't build a website)
- The game will be published at www.harilari.com/atari, and most people will play it on their phones. Design it mobile-first, but it must play just as well on a desktop with a keyboard.
- Two board shapes, picked from the shape of the game's container and switched live on resize or rotation:
  - **Wide** (desktops, and phones held sideways): a fixed internal resolution of 960x720 (4:3), scaled to fit and letterboxed.
  - **Tall** (phones held upright, or any container clearly taller than it is wide): 540 px wide, with a height that follows the screen's shape (about 820–1200 px), so it fills the screen without black bars. Each level picture shrinks evenly to fit the narrower board and keeps its proportions. The HUD uses two rows. Leave a "thumb lane" (about 20% of the height) below the paddle where the finger rests, with a faint "drag anywhere to move" hint in it.
  - Both use crisp pixels (\`image-rendering: pixelated\`).
  - Turning the phone in the middle of a level keeps the bricks, ball, power-ups and score, and pauses the game so the player can get a grip again.
- Phone basics: no page scrolling, pull-to-refresh, double-tap zoom, text selection or long-press menus on the game (touch-action: none, overscroll-behavior: none). The secret prompt panel still scrolls with a finger. Text stays readable and buttons stay easy to tap (at least about 44 px on a phone screen). Unlock Web Audio on the first touch (iPhones need it on touchend).
- The game must work well inside an <iframe> later:
  - Use only relative paths.
  - The canvas scales to fit any container size and handles resize.
  - No page scrollbars. body/html are 100% width/height with margin 0.
  - Arrow keys and Space must NOT scroll the parent page (call preventDefault on those keys).
  - Keyboard focus: inside an iframe, keyboard input only works once the frame has focus. Clicking anywhere on the game must focus it. If the game doesn't have focus, show a small "Click to play" hint (for keyboard players only, never on touch screens).
  - Put a **Full screen** button (icon + tooltip) in the top-right corner of the game. Use the Fullscreen API on the game's container element, and toggle it with the F key too. Change the icon to "Exit full screen" while in full screen. Hide the button if the Fullscreen API isn't available (for example Safari on iPhone).
- In README.md, include a ready-to-copy iframe snippet with \`allow="fullscreen"\` and \`allowfullscreen\`.

# 3. Controls
The ball starts resting on the paddle at the beginning of each level and after losing a life.

Keyboard (desktop):
- Left / Right arrow keys: move the paddle (smooth movement, with a little acceleration so it feels responsive, not floaty).
- Space: launch the ball.
- P or Esc: pause / resume (show a "Paused" overlay).
- M: mute / unmute sound (also a small speaker icon next to the Full screen button).
- F: toggle full screen.

Touch (phones and tablets):
- **Drag anywhere** on the screen to move the paddle. The paddle follows the finger's sideways movement like a trackpad (about 1.3× the finger's distance), so the finger can rest in the thumb lane, or anywhere else, and never covers the paddle or the ball. The paddle never jumps to the finger.
- **Tap anywhere** (a short touch that barely moves) to launch the ball, or to release a ball held by the Sticky Paddle. A second finger can tap while the first keeps dragging.
- Reverse Controls also flips the drag direction.
- A **Pause** button (two-bar icon) sits next to the speaker and Full screen buttons while playing. The game also pauses by itself when the page is hidden or loses focus.
- Overlay buttons (Press Start, Continue, Next Level, ...) are simply tapped.
- Optional: a short vibration when a life is lost (where supported, and only when sound is on).

Both:
- Every on-screen button must work with the keyboard (Enter/Space on the focused button), the mouse, and a tap.
- Hints follow the input in use: "Tap to launch" on touch screens, "Press Space to launch" with a keyboard, and a matching "Controls" line on the start screen (touch: "Drag to move · Tap to launch · pause button"). Switch to the keyboard wording as soon as a key is pressed, and to the touch wording on the first touch.

# 4. Core gameplay
- Classic Breakout physics: the ball bounces off walls, the ceiling, the paddle and bricks. The bounce angle depends on where the ball hits the paddle (edges = steeper angle). Clamp the angle so the ball never moves almost horizontally.
- Use a fixed-timestep update (or swept collision) so the ball never tunnels through bricks or the paddle at high speed or low frame rates.
- Bricks sit on a grid. Each brick has a color, and hit points (1 = normal, 2–3 = "tough" bricks that crack visibly and change shade per hit). Some later levels have a few "steel" bricks that can't be broken (they don't count toward clearing the level).
- Score: points per brick (more for tough bricks), a bonus for clearing a level, and a bonus for each remaining life at the very end. Keep the high score in localStorage (wrap it in try/catch, since storage may be blocked inside iframes).
- HUD at the top: Score, High Score, Level (e.g. "Level 3/10"), lives shown as small paddle or heart icons.

# 5. Game flow and wording (use this exact wording)
State machine: Title → Playing → (Life Lost | Level Complete | Game Over | Victory).
- **Title screen**: game title, the Level 1 picture faintly in the background, a big **"Press Start"** button, a controls hint. The player starts with **3 lives**.
- **Ball lost** (lives still left): lose 1 life, freeze the game, show overlay "Ouch! You lost a life." with "Lives left: N" and two buttons:
  - **"Continue"**: keep playing the same level. Bricks you already broke stay broken, and the ball goes back onto the paddle.
  - **"New Game"**: restart from Level 1 with 3 lives and score 0.
- **Game Over** (no lives left): overlay "Game Over" with final score, "New High Score!" if applicable, and only the **"New Game"** button (no Continue).
- **Level Complete**: see section 7. Then a **"Next Level"** button (auto-focused).
- **Victory** after Level 10: see section 7.
- Any active power-ups/power-downs are cleared when a life is lost or a level ends.

# 6. Power-ups and power-downs
- About 10–15% of breakable bricks hold a hidden item (chosen randomly per level, with a fixed seed per level so it plays the same each time). Hidden-item bricks look normal. When one breaks, a capsule with an icon and letter falls straight down. Catch it with the paddle to activate it. If you miss it, it's gone.
- Power-ups (good, green glow):
  - Extra Life (+1 life, max 5)
  - Wide Paddle (paddle 1.5x wider for 15 s)
  - Slow Ball (ball 30% slower for 10 s)
  - Multi-Ball (splits into 3 balls; you only lose a life when the last ball falls)
  - Sticky Paddle (ball sticks to the paddle on contact; press Space or tap to release; 15 s)
- Power-downs (bad, red glow):
  - Short Paddle (paddle 0.6x width for 12 s)
  - Fast Ball (ball 35% faster for 10 s)
  - Reverse Controls (left/right swapped for 6 s, with a clear on-screen warning)
- Opposite effects cancel each other (Wide ↔ Short, Slow ↔ Fast). Show active effects with countdown icons under the HUD. When an item is caught, briefly show a floating label like "Wide Paddle!" or "Short Paddle…".
- The share of power-downs grows slowly with the level (about 20% of items in Level 1, up to 45% in Level 10).

# 7. Animations and feel
- Small brick-break particle burst in the brick's color, a light screen shake when tough bricks break, and a ball trail.
- **Level Complete** (about 2.5 s): the last brick explodes, confetti bursts from the bottom corners, the text "Level Complete!" pops in with a bounce, the score counts up the level bonus, and a short rising jingle plays. Then the "Next Level" button appears, along with a caption naming the picture you just cleared (e.g. "Level 3 cleared: Panda").
- **Victory after Level 10** (bigger, about 6 s): full-screen fireworks, rainbow flashing title "You Beat the Game!", final score and lives bonus, a longer fanfare. Then show a **"Reveal the Secret"** button. Clicking it opens a scrollable panel titled "The prompt that created this game", which shows the full text from section 8 in a monospace font, with a **"Copy to Clipboard"** button and a **"Play Again"** button.
- Respect \`prefers-reduced-motion\` (fewer particles, no screen shake).

# 8. The secret prompt
- In src/prompt.js, export a constant containing THIS ENTIRE PROMPT, copied verbatim from "=== BEGIN PROMPT ===" through "=== END PROMPT ===". Escape backticks and \`\${\` correctly if you use a template literal. Do not summarize or shorten it.

# 9. The 10 levels (brick pictures)
Each level's bricks form a recognizable picture, like pixel art. Define each level in src/levels.js as an array of equal-length strings (an ASCII grid), plus a per-level color legend, for example \`{ name, grid: [...], legend: { 'G': {color:'#2e8b57', hp:1}, 'X': {color:'#999', hp:Infinity}, ... } }\`, where '.' means empty. Use a grid of up to 24 columns × 14 rows, fitted to the upper ~55% of the playfield, leaving enough room between the bricks and the paddle. Put real effort into making each picture clearly recognizable at this low resolution: draw it, look at it critically, and refine it. Write a small dev check that warns in the console if any grid has rows of unequal length or uses characters missing from the legend.

1. **Bali Island**: the island's outline seen from above: a wide, slightly tilted lozenge shape, broader in the east, with the small Bukit peninsula hanging off the south-center coast. Green land, darker green / brown for the volcano (Mount Agung) in the northeast, a little sand-colored coastline. Optionally add the small Nusa Penida island to the southeast.
2. **The three Mahjong dragons**: three upright Mahjong tiles side by side (ivory tile body with a slightly darker edge). Left: White Dragon (an empty blue rectangular frame). Middle: Green Dragon (a simplified green 發 character). Right: Red Dragon (a red 中 character: a box with a vertical line through it).
3. **Panda**: a front-facing panda head: white face, black ears, black eye patches, black nose. Optionally a green bamboo stalk next to it.
4. **Bonfire**: crossed brown logs at the bottom, with flames in layers of dark red, orange and yellow, and a few spark bricks above.
5. **Running shoe**: a side view of a sneaker: colored upper, white midsole, dark outsole, visible laces, a swoosh-like accent stripe (generic, not a real brand logo).
6. **Sunset on the ocean**: a half sun sitting on the horizon (yellow/orange), sky bands from orange to pink to purple, dark blue water rows with a few light reflection bricks under the sun.
7. **Werder Bremen-style emblem**: a green diamond (rhombus) with a white border, and a bold white "W" in the center. A simplified fan tribute in pixel style.
8. **A steaming cup of coffee**: a coffee cup with a handle on a saucer, brown coffee on top, and wavy steam lines above.  ← (I may replace this line with a different picture)
9. **Hari Lari "a"**: the café's signature icon, a stylized lowercase "a" in burnt orange: a small round dot at the top left, a thick top bar that curves down into the right-hand stem, and an arm that spirals inward to form a ring around a solid center dot.
10. **"Hello World"**: the words "HELLO" on the first line and "WORLD" on the second, in a bold pixel font, with a colorful rainbow gradient across the letters.

# 10. Difficulty curve (gentle, gradual)
Interpolate smoothly from Level 1 to Level 10:
- Starting ball speed: from comfortable to about +45% by Level 10, plus a tiny speed-up every 10 bricks broken during a level (capped).
- Paddle width: 100% in Level 1, down to about 80% in Level 10.
- Tough bricks: none in Levels 1–2, then a growing share (Levels 9–10 can use 3-hit bricks for outlines/letters).
- Steel bricks: only from Level 6 onward, used sparingly and never blocking the last bricks completely.
- Power-down share: see section 6.
Put all these numbers in one clearly commented config object so I can tweak them easily.

# 11. Developer helpers
- URL parameter \`?level=N\` starts directly at level N (for testing).
- URL parameter \`?debug=1\` shows the FPS, and lets the N key clear the current level instantly.

# 12. Definition of done
- \`python3 -m http.server 8080\` serves the game, and at http://localhost:8080 I can: press Start, move the paddle with the arrow keys (or by dragging on a phone), launch with Space (or a tap), break bricks, catch power-ups and power-downs, lose lives, use Continue / New Game correctly (Continue hidden at 0 lives), see the Level Complete animation, progress through all 10 levels, see the Victory animation, and reveal and copy the prompt.
- No errors in the browser console.
- Full screen button works.
- It works on a phone. Test with the browser's device emulation, upright (e.g. 390x844) and sideways (e.g. 844x390): dragging moves the paddle, a tap launches, the Pause button works, all text is readable, buttons are easy to tap, and turning the phone mid-level keeps the game going.
- If you have browser tools available, open the game yourself, use ?level=N to look at every level, and take a screenshot of each picture to check it's recognizable. Fix anything that doesn't look right before finishing.
- Finish with a short summary: how to run it, the controls, and any decisions you made.

=== END PROMPT ===`;
