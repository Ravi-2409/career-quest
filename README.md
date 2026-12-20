# Career Quest 🎮

A 3D, Mario-style side-scroller about your journey, from Class 10 (2016) to VegaPay.
Each chapter of your life is a level. You jump over or stomp the hindrances, collect knowledge, and reach the gate at the end to unlock that milestone. Your character also grows taller and changes outfits from chapter to chapter.

## Run it locally

You need a small local web server, because browsers block ES modules when you open a file by double-clicking it. Use either of these:

```bash
# Option A — Python (already on most machines)
cd career-quest
python3 -m http.server 5173

# Option B — Node.js
cd career-quest
npm start
```

Then open **http://localhost:5173** in Chrome, Edge, Firefox or Safari.
The game loads Three.js from a CDN, so you need to be online the first time.

## Controls

| Key | Action |
|---|---|
| ← → or A D | Move |
| Space / ↑ / W | Jump (hold for a higher jump) |
| Shift | Sprint |
| 1 2 3 4 | Flux Band — transform |
| P | Pause |
| M | Mute |
| Enter | Continue after a milestone |

On phones, on-screen buttons (and form icons) show up automatically.

**Testing tip:** open `http://localhost:5173/?chapter=3` to start straight at chapter 4 (LPU). Chapters are numbered from 0.

## The Flux Band

An original transformation gadget (not affiliated with any licensed character or
franchise) worn on your wrist. Press `1`–`4` to transform for 8 seconds (then a
4-second cooldown); press the same key again to revert early. Any form defeats
hindrances on contact — no stomp needed. Defined in `js/transform.js`:

| Key | Form | What it's for |
|---|---|---|
| 1 | **Titan** — rock-armoured brute | Smashes rockwalls |
| 2 | **Skyfin** — winged glider | Hold jump to float over wide glide gaps |
| 3 | **Pyra** — living flame | Melts frostwalls |
| 4 | **Voltrex** — lightning sprinter | Dashes straight through circuit gates |

These four obstacle types are generated throughout every chapter (`js/world.js`).
To tune how a form looks, edit its builder function in `js/transform.js`. To
change how often its obstacle appears, adjust the probability thresholds in
`World.build()`.

## Real building photos

The school, university and office chapters use real, freely-licensed photos
(instead of a flat-coloured box) for the landmark building at the start of the
level. Set per-chapter in `js/journey.js` as `photoURL`; loaded and cropped to
fit in `World.building()` in `js/world.js`. Credits (all via Wikimedia Commons):

- *Ida B. Wells High School, San Francisco* — King of Hearts, CC BY-SA 3.0
- *Hallidie Building, San Francisco* — Dllu, CC BY-SA 4.0
- *149 New Montgomery Street, San Francisco* — Alan McConchie, CC0

## Personalise it (no coding needed)

Everything about the story is in **`js/journey.js`**:

- `player.name`: your name (shown on the title screen and the ending)
- `skinTone`, `hairColor`, `hairStyle`, `beard`, `glasses`: change these so the character looks like you
- `chapters[]`: one entry per life chapter. Each one has:
  - `year`, `level` (the name shown while playing), `title` and `achievement` (shown in the milestone popup)
  - `hindrances`: the names on the enemies and walls in that level
  - `outfit`: what you wear in that chapter. Supported fields are `shirt`, `pants`, `shoes`, `tie`, `backpack`, `hoodie`, `blazer` and `lanyard`
  - `growth`: how tall you are in that chapter
  - `theme`: the colours of the sky, the ground and the enemies
  - `difficulty`: a higher number makes a longer level with more enemies

To add a new chapter, copy one of the entries in `chapters[]` and edit it. The level is generated for you.

## A realistic 3D avatar of yourself

The built-in character is stylised. For a realistic one:

1. Make a `.glb` 3D model of yourself. You can use any photo-to-3D-avatar tool that exports GLB, or ask a 3D artist. A rigged model with `idle`, `walk`, `run` and `jump` animations will look best.
2. Put the file at `assets/me.glb`.
3. In `js/journey.js`, set `avatarModel: "assets/me.glb"`.

The game scales the model to the right height and plays its animations if it has any.

## Project layout

```
career-quest/
├── index.html        page, HUD and popups
├── css/style.css     UI styling
├── js/journey.js     ← YOUR STORY (edit this)
├── js/main.js        game loop, physics, camera, game states
├── js/world.js       level generator: ground, blocks, enemies, gates, scenery
├── js/avatar.js      the 3D character, outfits and animation
├── js/hud.js         HUD, timeline and milestone and ending screens
└── js/sfx.js         synthesized sound effects
```

## Putting it live later

The whole game is static files, so you can host the folder as it is on Netlify (drag and drop), Vercel, GitHub Pages or Cloudflare Pages. You don't need a build step.
