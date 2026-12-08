# Shrey Singh — portfolio

A desk at night by a rainy window in New York, in the browser. Nothing is labelled; things open what
they hold:

| Object | Holds |
| --- | --- |
| GPU cards in the stepped rack | Work: the card moves into the test bench and its page opens on the monitor |
| The old beige monitor | An amber VT323 terminal (`app/room/engine/terminal.ts`): it boots, then a menu of about.txt (a pager), work/ (every job and project in résumé order, including ones with no card in the rack), writing/, online and the résumé. Keys and clicks drive it; the tube is a shader (curve, scanlines, warm-up). On a phone it fills the screen |
| The white projector | A loop of generative pieces (`app/room/engine/reel.ts`) |
| The Polaroid on the monitor | About |
| The phone | A lock screen on the desk; picked up, how to reach me |
| Paper tray | The résumé: the page is the link to the PDF |
| Books on the eye-level shelf | `assets/room/books.json`, read off the spines |
| Wall planner | This year's goals (`app/data/goals.ts`) |

The top bar has three titles (Work, Writing, About) in VT323 and two icons (sound, settings). Writing
leaves the room for its own pages (`/writing`): one serif column, light or dark, as on Felix's site. Rest the pointer
near an edge, or drag, to look around: as far as the projector and the shelves, never the back wall.
Typing presses the keys on the desk; the wall clock keeps your time (click it and the battery falls
out). Click the lamp to switch it off and on (the room is baked twice and crossfades), the curtains to
draw them, a poster to lift it off the wall. Next to the books stand ten vinyl figurines (One Piece,
Dragon Ball, Hunter x Hunter, Jujutsu Kaisen, Fullmetal Alchemist, Mob Psycho 100) and a four-star ball. The mug, plant and bench fan respond to clicks too. Settings are remembered per browser. The
URL hash mirrors the view (`/#work/inferbench`, `/#writing`, ...). Sound (rain and an original
music-box waltz, both synthesised) is off until the visitor turns it on; to use a recording instead,
put it in `public/room/` and set `MUSIC_URL` in `app/room/engine/audio.ts`.

Hidden things (none of them need a rebake):

- **Command line.** At the monitor, `:` (or `/`) opens a prompt. `help` lists most commands: the pages
  (`about`, `work`, `open inferbench`, `ls work`), the room (`lamp`, `curtains`, `sound`, `storm`, `chai`),
  `snake`, `whoami`, `date`, `uptime`, `neofetch`, `credits`, `reel` (winds the projector on). Unlisted:
  `color amber|green|white` (the tube's phosphor, remembered), `matrix`, `shutdown` (the picture folds to a
  line; any key boots it again), `reboot`, `hire`, `sudo`, `rm`, `42`, `vim`, `hello`, `xyzzy`, `weather`.
  Tab completes, Up recalls. On a touch screen the menu has a sixth line, `[6] command line`: the page
  keeps an unseen text field for the on-screen keyboard and the prompt mirrors it (a tablet shows the
  tube full screen, up top, while the keyboard is open).
- **Secrets.** Ten of the hidden things are counted as they are found (`SECRETS` in `app/room/RoomApp.tsx`,
  kept in `localStorage`): a note says "4 of 10" the first time, and `secrets` at the prompt lists the
  found ones by name and the rest as hints. Settings shows the count too, and the tenth sets the
  figurines off.
- **Snake** (`app/room/engine/snake.ts`) runs on the tube; the best score stays in the browser, and the
  game waits whenever the visitor leaves the desk. Arrows or WASD steer; on a touch screen, swipes.
- **Screensaver.** Thirty seconds with nobody at the desk and the tube shows its name and the time
  drifting about, until someone sits down.
- **Lightning** every minute or so behind the skyline (thunder follows if sound is on). Never with
  reduced motion.
- **The cheat code** (Up Up Down Down Left Right Left Right B A) sends the camera to the shelf, where
  the figurines hop in turn. Without keys: the eight directions as swipes across the room, then two taps.
- **The ball**, clicked seven times: a strike close by and the lamp dips for a second.
- Before five in the morning (the visitor's clock) the note on the desk asks if they're up late.
- **The mug** counts cups (a note at five and at twelve), and there is a note in the browser console.
- **The calendar outside** (`app/room/engine/occasions.ts`, by the visitor's clock): from 20 December to
  10 January the rain turns to snow (the rain's sound goes quiet, frost gathers in the window's
  corners); in the last five minutes of the year and the first hour of the next there are fireworks
  over the skyline, and on the evenings around Diwali too (the main day from the Delhi panchang, with
  the evening before and after, since elsewhere it can fall a day earlier; dates are listed to 2030).
  Add `?sky=snow`, `?sky=diwali` or `?sky=newyear` to the URL to see one any day. At the prompt,
  `fireworks` and `snow` (unlisted) do the same, and `weather` says what's outside.
- **The projector** has a sixth piece, Conway's Life; a click on the screen while looking at it skips
  to the next piece.

Built with Next.js 16, React 19, three.js and TypeScript. Inspired by felixrieseberg.com.

## The pages around the room

Case studies, posts, the CV, /now, the 404 and the reading view (`?plain=1`) are one system: documents
from the desk, in one of two lights (following the visitor's system; the toggle in the bar overrides it).

| Voice | Face | For |
| --- | --- | --- |
| What Shrey wrote | Newsreader | titles, prose, the CV |
| What the machine prints | VT323 | the bar, the way back, dates, readouts, figure labels |
| Objects from the room | Anybody | the GPU card a case study opens with |

Night is `#0d1418` (the window's sky gone dark) with the monitor's amber for links; paper is `#f4f4f1`
with the blue pen. Tokens are in `app/globals.css`. A case study opens with its card from the rack
(colours from `assets/room/cards.json`; projects with no card in the rack get theirs in
`app/data/cards.ts`), then the figure, then the write-up in one reading column with its contents
beside it. Inferbench's measured roofline draws itself the first time it's seen.

## How it's made

The room is modelled and lit in Blender from a script, then baked: each surface's finished, lit look
is rendered into a few texture atlases, so the browser only draws textured triangles and stays fast.

```
scripts/room/fetch.mjs     CC0 models + textures from Poly Haven -> assets/room/src (gitignored)
scripts/room/textures.py   card labels, ID badge, résumé page -> assets/room/src/gen
scripts/room/build.py      builds the room in Blender (Z-up) and renders previews
scripts/room/bake.py       bakes atlases + shade maps, exports public/room/room.glb and scene.json
scripts/room/blender.sh    runs Blender headless (system install or the Flathub app)
assets/room/cards.json     the cards, in rack order (shared by the build and the page)
```

```sh
npm run room:fetch                 # once
npm run room                       # textures -> bake (~1h45m on a GTX 1650) -> compress
scripts/room/blender.sh --python scripts/room/build.py -- preview /tmp/p.png   # quick look first
```

**Live surfaces** (the planner, the projector screen, posters, card labels, badge, résumé) are not
baked into the atlases. Each gets a small *shade* map instead: a bake of a white stand-in. The page
draws the picture and multiplies it by that shade, so it stays sharp up close and can change without
a rebake.

Glossy things (mug, phone, monitor, lamp, desk, frames) keep the baked light and add real reflections
from an environment map taken inside the room at load; the window and posters get a faint glass
reflection. On top of that (`app/room/engine/fx.ts`): a glow on the brightest things (lamp, projected slide,
lit windows), a vignette and fine grain, and the projector's beam with dust in it. On slow machines the
glow is the first thing dropped, then resolution.

The view out of the window is a real photograph, Midtown at night from Top of the Rock by
[Anthony Delanoix](https://unsplash.com/photos/aerial-photography-of-empire-state-building-during-nighttime-79HoTuHnNsc)
on Unsplash (Unsplash License), cropped and softened into `public/room/nyc.webp`. It sits 10 m behind
the glass for real parallax; a shader adds flickering windows, rain falling past and drops on the
glass (`app/room/engine/city.ts`).

## Where things are

| Path | What |
| --- | --- |
| `app/page.tsx` | Home: the room, over a plain server-rendered copy of the same content |
| `app/room/` | The room: engine, city, sound, surfaces, panels, styles |
| `app/room/script.ts` | Head script: WebGL 2 on a real GPU gets the room; software renderers get the plain page |
| `app/(pages)/` | Case studies, posts, CV, /now: documents from the desk (styles in `pages.css`, posts in `writing/writing.css`) |
| `app/type/` | The faces, one module each, so a route preloads only what it draws with |
| `app/components/pages/` | The pages' bar, foot, contents rail, the GPU card (`Card.tsx`) and Inferbench's roofline |
| `app/data/` | Content: projects, experience, skills, goals, site identity |
| `writing/` | Posts (plain Markdown, one file each) |

`?plain=1` shows the reading view; `?room=1` forces the room.

## Rules

Every number on the site traces to a project repo. Figures are labelled "measured" or "schematic".
