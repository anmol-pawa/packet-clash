# packet-clash progress log

Each hourly routine run appends an entry: date (IST), task, what changed, how it was verified, and what's next.

## 2026-10-12: planning
- Added CLAUDE.md (run protocol, art quality bar, rules) and ROADMAP.md. The hourly routine starts from the first unchecked task.

## 2026-10-12 (06:45 IST): 0.1 scaffold
- Next.js 16 + React 19 + TypeScript + Tailwind 4 + Vitest + ESLint, configs copied from Query Clash (PGlite/CodeMirror parts dropped; pixi.js installed for 0.2). Static export with `BASE_PATH=/packet-clash`, manifest, `PwaRegister`, offline `scripts/gen-sw.mjs` (worker `#fragment` fix kept, cache prefix `packet-clash-`). `ci.yml` runs lint/typecheck/test/`build:pages`; `pages.yml` deploys to gh-pages.
- Pixel art pipeline: `lib/pixel.ts` (palette + character-grid sprites, parse/validate, flip, nearest-neighbour RGBA), `components/ui/PixelSprite.tsx` (canvas renderer with frame cycling), `scripts/png.mjs` + `scripts/gen-icons.mjs` (`npm run icons`) render all icons from the sprite in-repo.
- Original mascot **Bitling** (32×32, shaded body/envelope/LED ramps, outline, 2-frame LED blink) used for the title screen and the app icons (instead of literal "PC" letters: the creature reads better at icon size).
- Title screen: banded pixel night sky with twinkling stars, Press Start 2P title + Pixelify Sans body font, bobbing mascot on a grass platform, handheld-style PRESS START button and message box; 404 page.
- Verified: lint, typecheck, 5 tests, `build:pages` (44 files precached). Playwright at 1280×800 and iPhone 14: no console errors, no horizontal overflow, service worker registers, manifest 200.
- Next: 0.2 port the Pixi battle engine and get a demo battle running.

## 2026-10-12 (11:15 IST): 0.2 battle engine + demo battle
- Ported from Query Clash: `game/render/{tween,particles,fx,textures}.ts` (tween engine, pooled particles, camera shake / hit-stop / flash), `game/audio/synth.ts` (Web Audio SFX + music; `cast(pitch)` replaces SQL attack kinds), `lib/save.ts` (localStorage save with XP, badges, Packetdex seen/caught, settings). The UI kit was rewritten as pixel components instead of copied (Query Clash's kit depends on `motion` and a glassy look).
- New pure reducer `game/engine/battle.ts`: intro → menu → player-move / foe-move → resolve → victory / defeat. One question per turn: a right answer is your move (streak bonus, crit from the 3rd right answer in a row), a wrong one gives the foe a free hit. 7 reducer tests.
- `game/render/stage.ts`: Pixi stage at 256×192 logical pixels: banded dithered sky, drifting clouds, stepped hills, relay towers with blinking LEDs, grass with tufts, pixel-ellipse platforms with soil rims. Intro = 8-bar screen wipe + flash, then both creatures slide in. Moves: lunge, a pixel **packet** sprite flies on an arc, a 3-frame spark sprite, white-flash blinks + recoil, shake, hit-stop and pixel damage numbers ("CRITICAL!"); faint = sink + fade. `pixelTex.ts` turns palette-grid sprites into nearest-neighbour textures with white silhouettes.
- `/battle` demo: Bitling vs Glitchling (a palette-swapped stand-in foe), HP boxes, typed-out message box, a 2×2 tap-friendly move menu of answers, explanation after every answer, NEXT, then AGAIN/TITLE. PRESS START on the title now opens it.
- Content: 6 demo questions (`content/demo.ts`); numeric answers come from `lib/net/basics.ts` (`usableHosts`, `transmissionDelay`, `propagationDelay`), tested against textbook values (/26 → 62 hosts, 1,000 B on 1 Mbps → 8 ms). Every answer has a test.
- Verified: lint, typecheck, 18 tests, `build:pages` (66 files precached). Playwright on the static export at 1280×800 and iPhone 14: played a whole battle (one wrong answer, then right answers to victory), no console errors, no horizontal overflow; screenshots reviewed.
- Next: 0.3 real creature art: a starter and a boss at 64×64/96×96 with front + back sprites and idle/attack/hurt/faint/evolve frames, plus an illustrated background (replace the Bitling stand-ins on the stage; the player should show a back sprite).

## 2026-10-12 (11:50 IST): 0.3a starter creature + sprite viewer
- Split 0.3 into 0.3a–d in ROADMAP (starter, boss, illustrated background, evolve).
- `lib/paint.ts`: a pure pixel painter. Ellipsoids, tapered tubes and polygons are shaded as 3-D volumes lit from the upper left and quantised onto palette ramps (light 2×2 dither between steps), parts get darker rim lines where they overlap earlier parts, and `outline()` closes the silhouette with a 1-px outline. Poses are just numbers, so every animation frame is the same drawing re-posed.
- **Pingkit**, the starter (`game/art/creatures/pingkit.ts`): an original teal kit fox with a glowing fibre-optic tail tip, ear-tip signal LEDs, a Wi-Fi-arc forehead mark and a red collar with a gold jack tag. 64×64, 5-step body ramp + cream/glow/collar ramps. Front and back sprites, each with idle (4 frames: breathing, tail sway, glow pulse, ear twitch), attack (wind-up, open-mouth lunge), hurt (eyes squeezed, ears flattened, glow dims) and faint (KO eyes, ears drooping, slump).
- Stage: `PixelActor` now takes a named animation set; idle loops and `play()` runs attack/hurt/faint once (faint holds). The demo battle uses Pingkit's back sprite for the player (attack frames on the lunge, hurt frames under the white flash, faint before the sink); Glitchling stays as the foe until 0.3b.
- `/dev/sprites`: every creature's front/back animations, the white evolve silhouette and move effects, on a grass checkerboard with ×2/×3/×4 zoom.
- Tests: 8 new (every anim present at 64×64 for front and back, 2–4 distinct idle frames, poses differ from idle, palette ≤ 26 colours, every edge pixel is outline; painter shading, outline, rim and silhouette).
- Verified: lint, typecheck, 26 tests, `build:pages` (73 files precached). Playwright on the static export at 1280×800 and iPhone 14: sprite viewer + 4 battle turns, no console errors, no horizontal overflow; screenshots reviewed (hurt silhouette shows the flattened-ear frame).
- Next: 0.3b a 96×96 boss creature to replace the Glitchling stand-in.

## 2026-10-12 (16:25 IST): 0.3b boss creature Braidwyrm
- **Braidwyrm** (`game/art/creatures/braidwyrm.ts`), the Physical-layer boss: an original coiled cable serpent, 96×96. Violet jacket (5-step ramp) ringed with copper bands, white dielectric belly plates down the neck, a cobra-like hood lined with woven copper braid (cross-hatch weave), copper contact pins on its crown, slit yellow eyes, and a tail that ends in a screw-on connector (shaded hex nut + copper centre pin) throwing cyan sparks. The back sprite shows the hood's coax cross-section emblem (jacket → braid → dielectric → core). 24-colour palette.
- Animations, front and back: idle 4 frames (head sway, coil breathing, tongue flick, hood pulse, sparks flicker), attack 2 (rear back with the hood flared and mouth open, then strike with copper-pin fangs), hurt 2 (recoil, eyes squeezed, gritted teeth, sparks out), faint 2 (head sinks onto the coil, KO eyes, hood folds).
- Demo battle: Braidwyrm (Lv 8) replaces the Glitchling stand-in as the foe at scale 1; its move is now SPARK COIL. The foe platform moved down and widened (190,97 r50) and the foe's home is y=102 so the 96-px boss fits the 256×192 stage. Glitchling's sprite stays in `mascot.ts` (still tested) but is no longer used in battle.
- `/dev/sprites` lists Braidwyrm under Pingkit. Tests: the shared creature checks now run on Braidwyrm too (sizes, 2–4 distinct idle frames, poses differ, palette ≤ 26, closed outline), plus a boss test (96×96, top 8 rows empty so rearing up never clips, coil anchored to the frame bottom).
- Verified: lint, typecheck, 31 tests, `build:pages` (74 files precached). Playwright on the static export at 1280×800 and iPhone 14: battle intro, two turns (foe strike + hurt flash and damage numbers), sprite viewer; no console errors, no horizontal overflow; screenshots reviewed.
- Next: 0.3c an illustrated pixel battle background (sky, terrain, props) replacing the vector-ish demo field.

## 2026-10-12 (17:25 IST): 0.3c illustrated battle background
- **Copperfield** (`game/art/backgrounds/copperfield.ts`), the Physical-layer area, painted procedurally into one 512×320 palette grid (55 colours) that covers the 256×192 stage plus margins for wide screens and camera shake: a Bayer-dithered sky ramp with a haloed sun at the upper left (where the light comes from), snow-capped peaks with lit/shadow faces, a wandering crease, gullies and base haze, sloped-shaded mid hills, a line of wooden utility poles with insulators and sagging copper lines, a lumpy outlined tree line, a relay hut (lit window, antenna light), a meadow with perspective blade strokes, a winding dirt path, shaded outlined rocks, a copper cable reel with a trailing end, tufts and wildflowers. Both platforms are pixel art: lit grassy top, overhanging blades, soil side with stones, ground shadow and a 1-px outline.
- Clouds are generated puff sprites (3-step shading) that drift; pole tops and the hut antenna carry blinking lights. `BattleBackground` type (`game/art/backgrounds/types.ts`) holds the image, clouds, lights and platform spots; `BattleStage` takes an optional `background` (defaults to Copperfield), draws it as one nearest-neighbour sprite and places the creatures from the platform spots. The old vector field (bands, rect hills, Graphics towers) is gone.
- `/dev/sprites` shows the 256×192 stage frame, the clouds and the full painted area (scrollable inside its box on phones).
- Tests: 6 new (covers stage + margins with no holes, palette 30–64 with a varied horizon strip, deterministic, sky above / meadow below, outlined platforms under each creature spot, lights and cloud sprites).
- Verified: lint, typecheck, 37 tests, `build:pages` (74 files precached). Playwright on the static export at 1280×800 and iPhone 14: battle intro and one turn (foe hit), sprite viewer; no console errors, no horizontal overflow; screenshots reviewed.
- Next: 0.3d the evolve animation (white silhouette morph) and a second Pingkit form.

## 2026-10-12 (18:25 IST): 0.3d evolve animation + Tracevix
- **Tracevix** (`game/art/creatures/tracevix.ts`), Pingkit's evolved form: an original tall, sitting fox, 64×64, with antenna ears tipped with LEDs, a cream ruff of shaded tufts streaked with gold fibre, a gold jack amulet, a cream chest between wide-set front legs, three "hop" lights joined by a trace across the brow (a traceroute), and **two** glowing fibre-optic tails that fan out left and right, so its silhouette clearly differs from Pingkit's. Deeper blue 5-step body ramp, 25-colour palette. Front and back sprites with idle (4), attack (2), hurt (2) and faint (2) frames.
- `game/art/evolve.ts` (pure): `EVOLUTIONS` / `evolutionOf()`, `morphFrames()` (white silhouettes that dissolve from one shape into the other in 4×4 Bayer order, padded to a shared size and anchored bottom centre; shared pixels stay lit) and `evolveSchedule()` (old silhouette pulse → old/new silhouettes swapping faster and faster with a stretch on every swap → dissolve frames → the new silhouette holds).
- Stage: `BattleStage.evolve(side, to, onSwap)` glows the creature into white, plays the schedule with rising sparkles, then flashes the screen, shakes the camera a little and reveals the new form in colour. `PixelActor` got `setAnims()` and `showSilhouette()`. Synth: `evolveTick(i)` (a chime that rises with each swap) and `evolved()`.
- Demo battle: after you beat Braidwyrm, "What? PINGKIT is evolving!" → morph → "Congratulations! Your PINGKIT evolved into TRACEVIX!". The HP box is renamed, and AGAIN/TITLE appear once it's done. `/dev/sprites` lists Tracevix and has an EVOLUTIONS section with the looping morph and each silhouette frame.
- Tests: 11 new (Tracevix goes through the shared creature checks; the evolution map; the silhouettes differ; the morph starts and ends on the two silhouettes, all white, moves monotonically, the middle frame is a real mix, shared pixels stay lit, bottom-centre padding; the schedule accelerates and lasts 2–5 s).
- Verified: lint, typecheck, 48 tests, `build:pages` (74 files precached). Playwright on the static export at 1280×800 and iPhone 14: played the demo battle to victory and watched the whole evolution (mid-dissolve and finished screenshots), plus the sprite viewer; no console errors, no horizontal overflow; screenshots reviewed.
- Next: 0.4 GBA-style battle screen polish (XP box, menu layout per the roadmap item).

## 2026-10-12 (21:30 IST): 0.4 handheld battle screen
- Note: the 13:02 UTC run left its routine lock in place without a progress entry; the lock was stale (>70 min) so this run took it over.
- **Status boxes** (`HpBox`): separate foe/player shapes, a dark HP track, the HP counter drains step by step with the bar (`useStepTo`), and the player box has a blue **EXP bar**.
- **XP and levels** (`game/engine/xp.ts`, pure): total XP to reach a level is level³, `xpReward` scales with the foe's level (bosses ×1.5), plus `levelFor`, `xpProgress` and `gainXp` (lists each level reached). After the boss falls the demo now runs win → "PINGKIT gained 205 EXP. Points!" (bar fills, sweep sound) → "grew to Lv 6!" → "grew to Lv 7!" (level-up jingle) → the evolution. Each step auto-advances or advances on a tap of the message box.
- **Message box** (`MessageBox`): typed text, tap to finish, and a bouncing ▼ when there is more to read.
- **FIGHT panel** (`MoveMenu`): the four answers in one handheld window with a ▶ cursor (hover/focus), keys 1–4 or arrows + Enter, and an info strip (QUESTION n/6 · PICK A MOVE / STREAK ×n / CORRECT! / MISSED!).
- Layout: on wide screens (`lg`) the message box sits left of the move panel, so the whole battle fits at 1280×800; phones keep the stacked layout.
- Tests: 5 new for XP (level³ table, `levelFor` inverts it, rewards, progress, the demo's 150 + 205 XP → Lv 7 with [6, 7]).
- Verified: lint, typecheck, 53 tests, `build:pages` (74 files precached). Playwright on the static export at 1280×800 (one answer by keyboard) and iPhone 14: played to victory through EXP, both level-ups and the evolution; no console errors, no horizontal overflow; screenshots reviewed.
- Next: 1.1 the overworld map (towns = subnets, routes = links, 9 gyms) — split it into sub-tasks first.

## 2026-10-12 (22:20 IST): 1.1a world data + painted overworld map
- Split 1.1 into 1.1a (data + map page), 1.1b (walking sprite and map animation), 1.1c (gym flow and badges) and 1.1d–i (the other eight bosses).
- **IPv4/CIDR helper** (`lib/net/ipv4.ts`, pure): parse/format, masks, network/broadcast, host range, usable hosts (including /31 RFC 3021 and /32), containment, overlap, RFC 1918 ranges. Tests use textbook worked examples (Forouzan 167.199.170.82/27 → .64–.95, a /26, Kurose & Ross 200.23.16.0/20).
- **World** (`content/world.ts`): nine towns, one gym per chapter 2.1–2.9 (Layer Landing, Copperfield with Braidwyrm, Octet Harbor, Hopwood, Synport, Resolvia, Cipher Keep, Waypoint, Backbone Summit). Each has a 10.0.N.0/24 LAN with its gateway at .1, a boss name and a badge. Eleven routes are /30 point-to-point links (10.255.0.0/30, .4/30, and so on). Three of them are redundant, so the map is a mesh, which later routing lessons can use. Also: unlock order (each badge opens the next town), open routes, the current town, and BFS reachability.
- **Overworld painting** (`game/art/world/overworld.ts`): a 320×224 island painted procedurally. It has sea that deepens away from the coast, with foam and wave marks, sandy beaches, grass shaded by slope, a highland ridge with snow-capped outlined mountains in the north, outlined forest clusters, lakes and harbour bays, wobbly dirt roads that turn into plank bridges over water, and in each town a gym (antenna light, badge emblem) plus two houses with roofs in the town's colour and cast shadows.
- **`/map`** (`components/map/WorldMap.tsx`): the map scaled with nearest-neighbour filtering, a badge case with 9 gem sockets, 44 px tap targets on every town, padlocks on locked towns, a bobbing ▼ on the current town and a blinking cursor on the selected one. The town window shows the topic, LAN, gateway, host count, leader, badge, and each link with its medium, /30 and router addresses. Copperfield's "CHALLENGE BRAIDWYRM" opens the battle once it is unlocked. PRESS START now goes to the map.
- Tests: 16 new (6 IPv4, 6 world, 4 overworld painting: full grid, palette ≤ 96, island with towns on land, roads painted at every route, many colours per town, deterministic).
- Verified: lint, typecheck, 65 tests, `build:pages` (81 files precached). Playwright on the static export at 1280×800 and iPhone 14: title → map, picked Copperfield while locked and again with the Layer Badge saved. No console errors, no horizontal overflow; screenshots reviewed.
- Next: 1.1b, an animated player sprite walking routes between unlocked towns, plus water shimmer and blinking lights on the map.

## 2026-10-13 (02:25 IST): 1.1b walking the map
- **Courier** (`game/art/world/courier.ts`): the player on the overworld, an original 12×16 packet courier with a blue cap and antenna light, a red jacket with a gold messenger-bag strap, and outlined, shaded art in a 17-colour palette. It has front, back and left-profile sprites, each with a 4-frame walk cycle (stand, step, stand, other step), and the right profile is the mirrored left. It is drawn at the map's own pixel scale with a soft ground shadow and a 1-px bob on steps.
- **Travel** (`game/world/travel.ts`, pure): the courier walks the *painted* roads. `roadSamples` was pulled out of the overworld painter so the walker and the painting share one centre line. Each leg runs doorstep → around the front of the buildings → road → doorstep. `journey()` finds the shortest open path by road length with Dijkstra (the Path line in the town window shows the routes and the distance). `walker()` gives the position and facing for any distance walked, using a look-ahead so road wobble doesn't flicker the facing.
- **Living map** (`game/art/world/mapAnim.ts`, pure `mapFrame(tick, badges)`), drawn on an overlay canvas: shoreline foam laps (the checkerboard swaps every 0.5 s), glints drift across the deep sea, open gyms' antenna lights blink with a glow while locked ones are dark, and a packet of light runs back and forth along every open link.
- `/map`: tapping an open town (or **▶ WALK TO …**) walks the courier there. The position is saved (`mapTown` in the save), CHALLENGE only shows once you're standing in the town, and with reduced motion (OS setting or the save setting) the courier arrives instantly and the map stays still.
- Painting fix: big mountain and tree stamps spilled over Route 5 and Route 8. Roads are now laid back over the stamps (as passes), and a test caught this.
- `/dev/sprites` has an OVERWORLD COURIER section showing each direction's walk cycle and every frame.
- Tests: 8 new (legs are continuous and stay on the map, roads stay on road pixels, the same length either way, Dijkstra matches a brute-force shortest path between every pair of towns, closed routes are never used, walker position and facing, courier frames, gym lights sit on the painted antennae, and the foam, blink and packet behaviour).
- Verified: lint, typecheck, 73 tests, `build:pages` (81 files precached). Playwright on the static export at 1280×800 and iPhone 14, with the Layer Badge saved: tapped Copperfield, screenshotted mid-walk and after arrival. The position was saved and the CHALLENGE button appeared. Also checked the sprite viewer. No console errors, no horizontal overflow; screenshots reviewed.
- Next: 1.1c the gym flow (enter the gym from its town, fight its boss, get the badge with a badge-get screen, unlock the next town).

## 2026-10-13 (03:30 IST): 1.1c gym flow and badges
- **Gyms** (`content/gyms.ts`, pure): `gymTown` (validates `?n=`), `gymFoe` (leaders get tougher; gym 2 is the demo's Lv 8 / 100 HP Braidwyrm), `gymOpen` (a gym opens once its leader has art), `winBadge` (no duplicates, gym order) and `unlockedBy`. Leader art is looked up by `bossSprite` in `game/art/bosses.ts`.
- **`/gym?n=N`** (`components/gym/GymGate.tsx`, inside a Suspense boundary for the static export): checks the gym exists, its town is unlocked and its leader has art, else shows a GYM CLOSED window back to the map. The map's town window now offers **▶ ENTER GYM · VS BRAIDWYRM** (or **REMATCH** once won) when you stand in the town.
- **BattleScreen gym mode**: leader intro ("GYM LEADER BRAIDWYRM wants to battle!"), gym header and ◀ MAP, the badge is saved the moment the leader faints, then win → EXP → level-ups → **badge-get screen**. Defeat offers TRY AGAIN / WORLD MAP. The demo battle at `/battle` is unchanged (still ends with the evolution).
- **Badge art** (`game/art/world/badges.ts`): nine original 24×24 pixel medals: an octagonal gem in the gym colour, dome-shaded from the upper left, in an outlined 4-tone gold bezel, with an engraved emblem per chapter (stack, square wave, mask slash, forking path, window, magnifier, key, globe, star) and a 10-frame glint sweep. Plus a 7×7 sparkle sprite. The map's badge case uses them, and `/dev/sprites` has a GYM BADGES section.
- **Badge-get screen** (`components/battle/BadgeGet.tsx`): the badge pops in over stepped turning rays with twinkling sparkles and the glint, "You received the FRAME BADGE from LEADER BRAIDWYRM!", the badge case with the new gem lit, "OCTET HARBOR IS NOW OPEN!", and ▶ WORLD MAP (focused). It has a new `sfx.badge()` fanfare, and its animations stop with reduced motion.
- Tests: 8 new (gym lookup and bad queries, leader scaling, open gyms have 96×96 art, `winBadge`, the nine-badge unlock chain, badge sprites are outlined octagons with every ramp and symmetric, distinct emblems, the glint sweeps and comes to rest).
- Verified: lint, typecheck, 81 tests, `build:pages` (89 files precached). Playwright on the static export at 1280×800 and iPhone 14, with the Layer Badge saved and standing in Copperfield: ENTER GYM → intro → answered all six → victory, EXP, level-ups → badge-get screen → the save holds badges [1, 2] → the map shows Octet Harbor unlocked with the Frame Badge in the case. `/gym?n=4` shows GYM CLOSED. Sprite viewer checked. No console errors, no horizontal overflow; screenshots reviewed (made the emblems engraved after light gems read poorly).
- Next: 1.1d Stackadon, the gym 1 boss (96×96, front/back, full animations), wired to Layer Landing so a fresh save can win its first badge.

## 2026-10-13 (07:40 IST): 1.1d Stackadon, the gym 1 boss
- **Stackadon** (`game/art/creatures/stackadon.ts`): an original 96×96 plate-backed beast carrying the TCP/IP stack on its back. Four stone slabs, widest at the bottom, stand for link, network, transport and application. Each has a glowing seam in its own colour (gold, green, cyan, magenta), ports along it, and a crystal antenna on top. It has a teal hide with dorsal scutes, pale belly armour, a snout horn, stubby clawed legs and a square "1" bit-club tail. The palette has 25 colours: a 4-tone hide, a 4-tone stone, a 3-tone belly and a bright/dim pair per layer.
  - Idle (4 frames): a packet of light climbs the stack one layer per frame (link → application) while it breathes and the top slabs sway. Attack: it rears up, then lunges with the whole stack lit and leaning in. Hurt: eyes shut, gritted teeth, slabs knocked out of line, seams dark. Faint: it sinks while the slabs topple and slide off. The back view shows the rear, the tail club in front and the back of the head turned towards the foe.
  - The front art is drawn facing right because the stage mirrors foes (`facing −1`), so in battle it faces the player with the light still from the upper left.
- Wired to **Layer Landing** (`bossSprite: "stackadon"`, `BOSS_ART`), so a fresh save can now take on gym 1 and earn the Layer Badge. It also appears in `/dev/sprites`.
- **Signature moves**: `CreatureArt.signature`. The foe's hit message uses it ("STACKADON used LAYER SLAM!", Braidwyrm keeps SPARK COIL) instead of the hard-coded line.
- Tests: 6 new (Stackadon through the shared creature checks: every animation at 96×96, distinct idle frames, ≤ 26 colours, closed outline; the boss frame check for both bosses; a signature move; the idle loop lights exactly one layer per frame, in order, and hurt/faint frames go dark; gym 1 is open on a fresh save; Layer Landing → stackadon).
- Verified: lint, typecheck, 87 tests, `build:pages` (89 files precached). Rendered every frame to a sheet and reviewed it (stubbier legs, a smaller belly, and mirrored the front after seeing it face away in battle). Playwright on the static export at 1280×800 and iPhone 14 with a fresh save: the map offers ENTER GYM · VS STACKADON, the leader intro and a hit play out, the battle ends on the badge-get screen ("LAYER BADGE from LEADER STACKADON", Copperfield now open), and the save holds badges [1]. The sprite viewer was checked too. No console errors, no horizontal overflow.
- Note: every gym still uses the Copperfield battle background; per-area backgrounds can come with the chapter content.
- Next: 1.1e Cidrab, the gym 3 boss (Octet Harbor, subnetting crab).

## 2026-10-13 (08:15 IST): 1.1e Cidrab, the gym 3 boss
- **Cidrab** (`game/art/creatures/cidrab.ts`): an original 96×96 harbour crab that splits address space. It has a broad coral shell with spiky rim points and a lit central ridge, barnacles, cream eye stalks, a pale underside with mouthparts, six jointed walking legs, a small claw and a great claw with a serrated finger and the CIDR "/" etched on its palm. The palette has 18 colours: a 4-tone shell, a 3-tone underside, barnacle greys, lamp colours and eyes/mouth.
  - **Bit-lamps:** eight lamps along the shell rim show the last octet of its subnet mask (bit 7 leads, a pale notch marks the network/host boundary). The idle loop borrows one host bit per frame: /25, /26, /27, /28 (…128, .192, .224, .240). Attack: claws raised wide and then snapped shut in a lunge with every lamp lit. Hurt: lamps dark, eyes shut, claws flinch. Faint: it sinks, legs splay, claws droop and the eye stalks fold down. The back view shows the shell's plate seams with the claws and eyes on the far side.
  - Front art is mirrored, so in battle the big claw leads towards the player.
- Wired to **Octet Harbor** (`bossSprite: "cidrab"`, `BOSS_ART`), signature move **SUBNET SNIP**, and added to `/dev/sprites`.
- Tests: 9 new (Cidrab through the shared creature and boss checks; the lit lamp count of each idle frame equals the popcount of the /25–/28 mask's last octet; the lamps read as a contiguous run of ones from bit 7 in both views, like a valid mask; all lamps lit on attack, all dark on hurt/faint; Octet Harbor → cidrab). The tests caught the arm covering the lamps and the attack claw touching the frame edge, which are both fixed.
- Verified: lint, typecheck, 96 tests, `build:pages` (89 files precached). Rendered every frame to a sheet and reviewed it (bigger lamps, a bigger great claw, splayed crab legs, barnacles moved off the lamps). Playwright on the static export at 1280×800 and iPhone 14 with badges [1, 2] standing in Octet Harbor: the map offers ENTER GYM · VS CIDRAB and `/gym?n=3` opens the battle with Cidrab facing the player. Sprite viewer checked. No console errors, no horizontal overflow.
- Note: gym battles still use the Copperfield background and the shared demo question set; per-gym backgrounds and questions come with chapter content.
- Next: 1.1f Hootpath, the gym 4 boss (Hopwood, a router owl).

## 2026-10-13 (12:20 IST): 1.1f Hootpath, the gym 4 boss
- Took over a stale lock (03:43 UTC, over 3 hours old) left by a run that never finished. Main was green.
- **Hootpath** (`game/art/creatures/hootpath.ts`): an original 96×96 great horned owl perched on a mossy branch. Its ear tufts are a router's twin antennae with blinking beads. It has a cream facial disc with big amber eyes and a hooked beak, a pale chevron-barred chest, barred folded wings, and feathered feet with hooked talons. The palette has 26 colours: 4-tone plumage, 3-tone pale feathers, eyes and beak, talons, lamp greens, antenna beads, bark and leaves.
  - **Route lamps:** a small weighted network (S–A 4, S–B 1, A–B 2, A–C 1, B–C 5) is etched into its chest (and across its back), with a lamp on every node. The idle loop runs Dijkstra from S and settles one node per frame (S, B, A, C at distances 0, 1, 3, 4). Each node lights when it is settled, along with the shortest-path-tree link that reached it. The weights are chosen so that the cheapest route to A goes through B (3) rather than the direct link (4): fewest hops is not least cost. `dijkstra()` is exported and tested.
  - Attack: the wings spread into fingered primaries, then it lunges with its talons up, its brows lowered, its beak open and the whole network lit. Hurt: eyes shut, tufts knocked back, lamps dark. Faint: it sinks onto the branch with its wings drooping, the tufts folding and X eyes. The back view shows the back of the head, the barred mantle with the network, and the wings.
- Wired to **Hopwood** (`bossSprite: "hootpath"`, `BOSS_ART`) with the signature move **SHORTEST PATH**, and added to `/dev/sprites`.
- Tests: 7 new. Hootpath goes through the shared creature and boss checks. Dijkstra gives the settle order and distances, which match a brute force over all simple paths and never decrease. Each idle frame lights exactly the settled prefix at the lamp centres in both views, and the tree links appear once a node is reached. Every lamp is lit on the attack and all are dark when hurt or fainting. Hopwood → hootpath. The frame checks caught the tufts and the attack rear-up entering the top rows and the faint wing tips touching the bottom row, and both are fixed.
- Verified: lint, typecheck, 103 tests, `build:pages` (89 files precached). Rendered every frame to a sheet and reviewed it: a bigger body and head, taller antenna tufts, bigger high-contrast lamps, and a branch perch added after the first pass looked small. Playwright on the static export at 1280×800 and iPhone 14 with badges [1, 2, 3], standing in Hopwood: the map offers ▶ ENTER GYM · VS HOOTPATH, and `/gym?n=4` opens the battle with Hootpath on its perch facing the player. Sprite viewer checked. No console errors, no horizontal overflow.
- Next: 1.1g Synackle, the gym 5 boss (Handshake Harbor, a TCP handshake twin-creature).

## 2026-10-13 (13:25 IST): 1.1g Synackle, the gym 5 boss
- **Synackle** (`game/art/creatures/synackle.ts`): an original 96×96 pair of harbour otters sitting on a mooring rock, joined by one shared tail that arches over both heads (the connection). The teal twin is the *client* and the gold twin the *server*. They have broad flat heads with small low ears, pale face masks with whiskered muzzles, plump cream bellies, and a state lamp on a strap across each chest. The palette has 24 colours: two 4-tone fur ramps, a 3-tone cream, a 3-tone rock, four lamp colours, eyes/nose/mouth and the glow.
  - **Handshake idle (4 frames):** a segment of light with a trail runs along the arch: SYN from the client, then SYN-ACK back, then ACK. On the last frame both twins are ESTABLISHED and their paws clasp. The lamps follow RFC 793: blue LISTEN, amber SYN_SENT/SYN_RCVD, green ESTABLISHED. Attack: paws thrown up, then a lunge with clasped paws while the whole arch lights. Hurt: eyes shut, the arch kinks, the lamps go dark. Faint: they sink with X eyes and the arch sags. The back view shows the backs of their heads and the arch, with the client on the right.
  - `handshake(x, y)` builds the three segments (SYN seq=x; SYN-ACK seq=y ack=x+1; ACK seq=x+1 ack=y+1, mod 2^32) and `HANDSHAKE_STATES` lists both ends' states step by step.
- Wired to **Synport** (`bossSprite: "synackle"`, `BOSS_ART`) with the signature move **THREE WAY GRIP**, and added to `/dev/sprites`.
- Tests: 10 new. Synackle goes through the shared creature and boss checks. `handshake(42, 79)` matches Kurose & Ross's Telnet example (SYN 42, SYN-ACK 79/43, ACK 43/80), and the sequence numbers wrap at 2^32. The state table matches RFC 793, and only the end that just sent changes state at each step. Each idle frame's lamp colours (read at the lamp centres, in both views) match that step's states. The segment's core sits on the sender's half of the arch on frames 1–3 and is gone on frame 4. Both lamps are green on the attack and dark when hurt or fainting. Synport → synackle. The frame checks caught the lunge pushing the arch off the right edge and the fainting rock touching the bottom row, and both are fixed.
- Verified: lint, typecheck, 113 tests, `build:pages` (90 files precached). Rendered every frame to a sheet and reviewed it. After the first pass looked like teddy bears, I gave them flatter otter heads with low ears, face masks and whiskers, made the arch a smooth curve and made the segment bigger with a trail. Playwright on the static export at 1280×800 and iPhone 14 with badges [1–4], standing in Synport: the map shows VS SYNACKLE, and `/gym?n=5` opens the battle with the twins under their arch. Sprite viewer checked. No console errors, no horizontal overflow.
- Next: 1.1h Oraclynx, the gym 6 boss (Resolvia, a DNS oracle).

## 2026-10-13 (17:15 IST): 1.1h Oraclynx, the gym 6 boss
- Took over a stale lock (08:43 UTC, 3 hours old) from a run that never finished. Main was green.
- **Oraclynx** (`game/art/creatures/oraclynx.ts`): an original 96×96 seer lynx sitting on a stone dais. It has tall ears with black tufts, a pale cheek ruff of pointed tufts, violet almond eyes with slit pupils, a brow gem, a spotted flank and a black-tipped bobtail. A crystal orb (its resolver cache) sits at its forepaws, and three rune stones float behind it. The stones are the DNS hierarchy, top to bottom: root, TLD and authoritative, notched 1/2/3 for depth. The palette has 23 colours: 4-tone fur, 3-tone ruff, 3-tone stone, 3-tone orb, gem lit/dark, eyes, nose and gold.
  - **Lookup idle (4 frames):** an iterative resolution. Frame 1 asks the root, frame 2 the TLD and frame 3 the authoritative server: each stone lights with sparks when it is queried. On frame 4 the answer lands in the orb as a gold core. Attack: it rears up and then lunges with every stone and the orb blazing. Hurt: eyes shut, ears back, stones knocked askew and dark. Faint: it sinks with X eyes while the stones drop. The back view shows the back of the head with a dark stripe and the ruff from behind, and the forelegs are hidden by the body.
  - `resolveIteratively(name)` follows referrals (longest delegated suffix) from the root over a small server table taken from Kurose & Ross §2.4.2. `messageCount()` counts the DNS messages for a recursive host query with an iterative local server.
- Wired to **Resolvia** (`bossSprite: "oraclynx"`, `BOSS_ART`) with the signature move **ROOT REFERRAL**, and added to `/dev/sprites`.
- Tests: 9 new. Oraclynx goes through the shared creature and boss checks. gaia.cs.umass.edu resolves root → edu → dns.umass.edu → 128.119.245.12 in **8 messages**, as in the textbook. Names are case-insensitive. The longest delegation wins and unknown names give NXDOMAIN. Each idle frame lights exactly the stone for that step of the lookup at the gem centres (both views), and the orb's gold appears only on the last frame. Every stone is lit on the attack and nothing glows when hurt or fainting. Resolvia → oraclynx. The frame checks caught the ear tufts and the root stone's sparks entering the top rows and an orb spark touching the right edge on the lunge, and all are fixed.
- Verified: lint, typecheck, 122 tests, `build:pages` (90 files precached). I rendered every frame to a sheet and reviewed it (bigger gems with a glow, a bigger orb, thicker forelegs, tufted ruff instead of round cheeks, almond eyes, hidden forelegs in the back view). Playwright on the static export at 1280×800 and iPhone 14 with badges [1–5], standing in Resolvia: the map shows the Oraclynx leader, and `/gym?n=6` opens the battle with Oraclynx and its stones on the dais. Sprite viewer checked. No console errors, no horizontal overflow.
- Next: 1.1i Keyvern, the gym 7 boss (Cipher Keep, a TLS/crypto wyvern).

## 2026-10-13 (18:20 IST): 1.1i Keyvern, the gym 7 boss
- Main was green and the lock was free.
- **Keyvern** (`game/art/creatures/keyvern.ts`): an original 96×96 slate-scaled wyvern perched on a battlement of the keep. It has swept-back ivory horns, a gold eye under a heavy brow, pale belly plates down its chest and neck, bat wings with three finger bones and scalloped violet membranes, gripping talons, and a tail that ends in a brass key bit. A brass padlock hangs from a chain collar on its chest. The palette has 24 colours: 4-tone scales, 3-tone belly/brass, 3-tone membrane, 3-tone stone, horn, eyes/mouth, the two gem colours plus a dark gem, and the glow.
  - **TLS 1.3 idle (4 frames)**, following RFC 8446 §2: the near wing's cyan gem is the client's key share and the far wing's amber gem the server's. Frame 1, ClientHello + key_share (client gem lights with sparks). Frame 2, ServerHello + key_share and the encrypted {EncryptedExtensions}{Certificate}{CertificateVerify}{Finished} (server gem lights, and the keyhole glows because both sides can now derive the shared secret). Frame 3, the client's {Finished}. Frame 4, the shackle snaps shut and [Application Data] sparks circle the lock. Attack: wings spread, then a lunge with everything lit. Hurt: eyes shut, wings fold, head recoils, all dark. Faint: the head and wings sink with X eyes. The back view shows a dark crest, back spines and the lock on its chain.
  - `TLS13_HANDSHAKE` lists the flights, `lockState(step)` derives the lamps from the messages sent, and `diffieHellman(p, g, a, b)` computes both key shares and both secrets (BigInt modular exponentiation).
- Wired to **Cipher Keep** (`bossSprite: "keyvern"`, `BOSS_ART`) with the signature move **KEY EXCHANGE**, and added to `/dev/sprites`.
- Tests: 9 new. Keyvern goes through the shared creature and boss checks. `diffieHellman(353, 3, 97, 233)` gives Stallings's worked example (Y_A = 40, Y_B = 248, K = 160), the p = 23, g = 5 example gives 4/10/18, and both sides always agree. The handshake is client, server, client in RFC 8446's order, and every message after the ServerHello is encrypted. Each idle frame's gem, keyhole and shackle pixels (both views) match `lockState` for that step. Everything is lit on the attack and nothing glows when hurt or fainting. Cipher Keep → keyvern. The frame checks caught the far wing's tip entering the top rows on the attack, and the lock's shading spilling over the belly and shackle, and both are fixed.
- Verified: lint, typecheck, 131 tests, `build:pages` (89 files precached). Rendered every frame to a sheet and reviewed it (the lock now has its own canvas and a dark frame so it no longer melts into the belly, and the gems are bigger). Playwright on the static export at 1280×800 and iPhone 14 with badges [1–6], standing in Cipher Keep: the map shows VS KEYVERN, and `/gym?n=7` opens the battle with Keyvern on its battlement facing the player. Sprite viewer checked. No console errors, no horizontal overflow.
- Next: 1.1j Fetchimera, the gym 8 boss (Waypoint, "what happens when you type a URL").

## 2026-10-13 (22:40 IST): 1.1j Fetchimera, the gym 8 boss
- Took over a stale lock (13:43 UTC, 3 hours old) from a run that never finished. Main was green (CI and Pages for 3cd67ee passed).
- **Fetchimera** (`game/art/creatures/fetchimera.ts`): an original 96×96 three-headed chimera standing on Waypoint's cobbled milestone (with a carved arrow). It has a tawny hound body with a floppy-eared hound head and teal spiked mane at the front, a woolly ram head with a curled grey horn and beard rising from its shoulders, and a teal cable-serpent tail with its own head. A plum harness strap across its flank carries four big stage lamps. The palette has 26 colours: 4-tone hide, 4-tone mane/scales, 3-tone wool, 3-tone stone, eyes/mouth, strap, dark lamp, glow and four lamp colours.
  - **URL journey idle (4 frames):** each frame lights the next lamp with sparks: violet DNS, amber TCP, cyan TLS, green HTTP. On the last frame the hound holds the fetched page (an envelope with a green seal) in its jaws. Attack: all three heads rear up, then lunge with every lamp lit and mouths open. Hurt: eyes shut, heads recoil, lamps dark. Faint: the legs buckle and all three heads sink with X eyes. The back view shows the backs of both heads and a dorsal stripe.
  - `parseUrl` (scheme, host, default port 80/443, path), `journeyFor` (TLS only for https), and `pageLoadTime` (Kurose & Ross ch. 2 P7/P8: DNS RTTs + connection setup + request RTTs for non-persistent, parallel, persistent and pipelined HTTP, with optional TLS RTTs per new connection).
- Wired to **Waypoint** (`bossSprite: "fetchimera"`, `BOSS_ART`) with the signature move **FULL PAGE LOAD**, and added to `/dev/sprites`.
- Tests: 10 new. Fetchimera goes through the shared creature and boss checks. `pageLoadTime` gives K&R's P7 answer (ΣRTTᵢ + 2RTT₀) and all four P8 answers (+18, +6 with 5 parallel, +10 persistent, +3 pipelined RTT₀), plus 2/3/4 RTT for http/TLS 1.3/TLS 1.2. URL parsing and the stage list are checked. Each idle frame lights exactly the first i+1 lamps at the lamp centres (both views), and the envelope appears only on the last frame. Every lamp glows on the attack and none when hurt or fainting. Waypoint → fetchimera.
- Verified: lint, typecheck, 140 tests, `build:pages` (89 files precached). Rendered every frame to a sheet and reviewed it: the first pass had a mane that swamped the chest, a ram neck that read as a white pillar and tiny lamps, so the mane moved up round the neck, the ram got a hide neck, a bigger woolly skull and a grey horn, the lamps grew to 5×5, and the legs got sturdier. Playwright on the static export at 1280×800 and iPhone 14 with badges [1–7], standing in Waypoint: the map shows Leader Fetchimera, and `/gym?n=8` opens the battle with Fetchimera on its milestone facing the player. Sprite viewer checked. No console errors, no horizontal overflow.
- Next: 1.1k Gigaroc, the gym 9 boss (Backbone Summit).

## 2026-10-13 (23:40 IST): 1.1k Gigaroc, the gym 9 boss
- Main was green (CI and Pages for e7e5a0e passed) and the lock was free.
- **Gigaroc** (`game/art/creatures/gigaroc.ts`): an original 96×96 crimson storm roc perched on Backbone Summit's snow-capped crag. It has a golden swept-back crest, a hooked gold beak, a heavy brow over a gold eye, a cream chest with crimson chevrons, feathered trousers and gold talons gripping the rock. Both wings are raised: banded flight feathers with pale tips and a gold covert bar. A fibre-optic cable runs along the near wing's leading edge, and its three long tail feathers end in glowing fibre tips. The palette has 22 colours: 4-tone plumage, 3-tone cream, 3-tone gold, 3-tone stone, snow, eyes/mouth and the fibre's dark cable, cyan light and hot core.
  - **Propagation idle (4 frames):** one pulse of light crosses the link, from the shoulder (sender) up the wing to the wingtip (receiver), one position per frame. Attack: wings lift, then it lunges with the beak open and the *whole* cable lit (a link full of bits, the bandwidth-delay product). Hurt: eyes shut, head recoils, wings drop, all fibre dark. Faint: the head and wings sink with X eyes. The back view shows the back of the head (with the beak's hook just visible) and a dark mantle.
  - Delay helpers: `transmissionDelay` (L/R), `propagationDelay` (d/s), `bandwidthDelayProduct` (R·d_prop), `bitWidth` (s/R), `storeAndForward` ((P + N − 1)·L/R) and `nodalDelay` (proc + queue + trans + prop).
- Wired to **Backbone Summit** (`bossSprite: "gigaroc"`, `BOSS_ART`) with the signature move **BACKBONE SURGE**, and added to `/dev/sprites`. All 9 gyms now have a boss, so 1.1 is ticked.
- Tests: 10 new (150 total). Gigaroc goes through the shared creature and boss checks. Kurose & Ross P25: 20,000 km at 2 Mbps and 2.5·10⁸ m/s gives d_prop = 80 ms, R·d_prop = **160,000 bits**, at most 160,000 bits of an 800,000-bit file on the link, and a bit **125 m** wide. §1.3.1: three packets over two links arrive at 4L/R. P31: an 8·10⁶-bit message over 3 links at 2 Mbps takes 4 s per hop and **12 s** unsegmented, and in 800 packets of 10,000 bits the first lands at 15 ms and the last at **4.01 s**. Nodal delay adds its four parts. Each idle frame has the pulse core at exactly its own cable position (both views) with dark fibre at the others, positions climb from shoulder to tip, every position is lit on the attack, and nothing glows when hurt or fainting. Backbone Summit → gigaroc. The frame checks caught the wingtip feathers leaving the left edge and the rear-up entering the top rows, and both are fixed.
- Verified: lint, typecheck, 150 tests, `build:pages` (89 files precached). I rendered every frame to a sheet and reviewed it (a bigger head, a bigger pulse with a halo, banded feather tips and a covert bar, and a back view that keeps the beak hook instead of a blank ball). Playwright on the static export at 1280×800 and iPhone 14 with badges [1–8], standing in Backbone Summit: the map shows Leader Gigaroc, and `/gym?n=9` opens the battle with Gigaroc on its crag facing the player. Sprite viewer checked. No console errors, no horizontal overflow.
- Next: 1.2 Move types with a type chart and super-effective messages.

## 2026-10-14 (03:20 IST): 1.2a Move types and the type chart
- Took over a stale lock (18:42 UTC, 3 hours old) from a run that never got past locking. Main was green (CI and Pages for 4af11d1 passed).
- Split 1.2 into 1.2a (engine + battle) and 1.2b (pixel type icons + a type chart screen).
- **Types** (`game/engine/types.ts`): PHYSICAL, LINK, NETWORK, TRANSPORT, APPLICATION and SECURITY, each with a short label, its PDU (bit, frame, packet, segment, message), a colour and a move name (SIGNAL SURGE, FRAME SLAM, ROUTE STRIKE, SEGMENT BLITZ, REQUEST RUSH, CIPHER SLASH).
  - The chart teaches encapsulation: each layer serves the one above it, so a move from one layer down is super effective (×2: segments ride inside packets, packets inside frames, frames go out as bits), and a move at the layer below is not very effective (×½: an upper layer only hands data down). Security has a triangle: physical access beats most security controls (×2), security filters application traffic (×2), and no cipher stops a cut cable (×½). Every non-neutral matchup has a one-line reason. Dual types multiply.
  - Creature types: Pingkit/Tracevix NETWORK (ping and traceroute are ICMP), Stackadon LINK/APPLICATION, Braidwyrm PHYSICAL, Cidrab and Hootpath NETWORK, Synackle TRANSPORT, Oraclynx APPLICATION, Keyvern SECURITY, Fetchimera APPLICATION/TRANSPORT, Gigaroc PHYSICAL/NETWORK. `gymFoe` carries the boss's types.
- **Battle:** every question has a type (its layer), and a right answer fires that type's move. The reducer scales the player's damage by the move's multiplier against the foe, and the foe's hit by its first type against the player. After the hit the message adds "It's super effective!" / "It's not very effective…" and the chart's reason. Type chips sit under the names in both HP boxes, and the move menu's info strip shows the type of the move a right answer would fire.
- Tests: 13 new (163 total): the chart's shape (one entry per pair, ×2/×½ only, reasons), lower→upper ×2 and upper→lower ×½ for every adjacent layer pair, neutral elsewhere and against yourself, the security triangle, PDU names, dual-type products (×4, ×1, ×½), messages and reasons, every boss and the starter line typed, gym leaders' types, every demo question's type, and typed damage in the reducer (×2, ×½, neutral, the foe's first type, untyped fighters). The gym-2 test now expects Braidwyrm's PHYSICAL type.
- Verified: lint, typecheck, 163 tests, `build:pages` (89 files precached). Playwright on the static export at 1280×800 and iPhone 14 with badges [1–4] in the Synport gym: the right answer to Q1 fires ROUTE STRIKE (NETWORK vs TRANSPORT, super effective, with the reason), and a wrong answer on Q2 lets Synackle's THREE WAY GRIP hit for half (19 instead of 38). Chips render in both HP boxes and the info strip (which was wrapping on desktop and is now one line). No console errors, no horizontal overflow.
- Next: 1.2b Pixel type icons and a type chart screen.

## 2026-10-14 (04:30 IST): 1.2b Pixel type icons and the type chart screen
- Main was green (CI and Pages for ee9c21f passed) and the lock was free.
- **Type icons** (`game/art/typeIcons.ts`): an 11×11 pixel emblem per type, an outlined tile with rounded corners in the type's colour (lit top/left edge, shaded bottom/right) with a 7×7 engraved emblem and a drop shadow: a lightning bolt (PHYSICAL), two interlocked chain links (LINK), three routers joined by links (NETWORK), out-and-back arrows (TRANSPORT), an app window (APPLICATION) and a padlock (SECURITY). `TypeIcon` draws one with `PixelSprite`. Every `TypeChip` now leads with its icon (11 px on phones, which is exactly 3 device pixels per art pixel on an iPhone, and 22 px from `sm` up). The icons are in `/dev/sprites`.
- **Type chart screen** (`components/types/TypeChart.tsx`): a 6×6 grid with attackers down the side and defenders across the top (icons as headers), ×2 cells green, ×½ red, neutral blank. Tapping a cell shows both chips, the multiplier and the reason (`matchupReason` in `types.ts`, which also explains neutral matchups). Below it each type's PDU and move, and the "each layer serves the one above it" rule.
  - `/types` page, linked from a new **TYPES** button in the world map's bottom nav.
  - In battle, a **TYPES** button in the top bar opens the chart as a full-screen overlay (so the battle keeps its state), with the cells for the current move's type against the foe's types outlined and the first non-neutral one pre-selected. CLOSE returns to the battle.
- Tests: 5 new (168 total): one 11×11 icon per type that parses, distinct 7×7 emblems, transparent corners/outline/type colour/emblem placement, emblems that leave some of the face showing, and `matchupReason` for every chart entry plus same-type and unrelated neutral matchups.
- Verified: lint, typecheck, 168 tests, `build:pages` (97 files precached). Playwright on the static export at 1280×800 and iPhone 14 with badges [1–4] in Synport: `/types` renders the grid and tapping PHYSICAL→SECURITY shows "×2 SUPER EFFECTIVE" with its reason; the map's TYPES button opens `/types`; in `/gym?n=5` the chips show their icons in both HP boxes and the move strip, TYPES opens the overlay with NETWORK→TRANSPORT outlined and selected, and CLOSE returns to the battle. Screenshots reviewed: the first pass had an application emblem that washed the tile out (thinned to a frame with a title bar) and a translucent overlay that let the battle header bleed through (now opaque). No console errors, no horizontal overflow.
- Next: 1.3 Starter creature choice, XP and levels, evolution at gym milestones, and a capture box ("Packetdex") — split it first.

## 2026-10-14 (08:15 IST): 1.3a Saved partner, XP, levels and milestone evolution
- Took over a stale lock (23:43 UTC, 3 hours old) from a run that never got past locking. Main was green (CI and Pages for b3a69e4 passed).
- Split 1.3 into 1.3a–f: partner/XP/evolution, two new starter lines (art), the starter choice screen, the new starters' evolved forms, and the Packetdex.
- **Partner** (`game/engine/party.ts`): `Partner` = species, level and total XP. `STARTER` is a Lv 5 Pingkit (125 XP). `validPartner` repairs missing, unknown or edited saves (the level always follows the XP), `partnerFighter` gives a full-HP fighter (HP 35 + 5·Lv, so 60 at Lv 5 as before) with its species' types, `EVOLVE_MILESTONES` says Pingkit → Tracevix when the gym 3 badge is held, and `winBattle` applies boss EXP, level-ups and a due evolution in one step. An older save that already holds badge 3 evolves after its next win. `game/art/partners.ts` maps species to art. The save has a new `partner` field (null = the starter), and the unused sqrt `level` helper is gone.
- **Battle:** gym battles now use the saved partner (its back sprite, level, HP and types) instead of a fixed Lv 5 Pingkit. After the leader faints: EXP, each level gained, then (at a milestone) "What? PINGKIT is evolving!" with the white-silhouette morph and the congratulations, then the badge. The new level, XP and species are saved along with the badge. The demo battle keeps its fixed Pingkit and always evolves.
- **World map:** a partner card under the header with the animated front sprite, level, EXP bar, HP, EXP to the next level and the next evolution's badge.
- Tests: 7 new (175 total): the starter, the fighter's HP and types, art and names for every species with milestones that match `EVOLUTIONS` and real gyms, save repair, the badge-3 milestone, a full run through gyms 1–3 (125 → 278 → 483 → 739 XP, Lv 6 → 7 → 9, evolving at gym 3), and catch-up evolution with no double evolve.
- Verified: lint, typecheck, 175 tests, `build:pages` (98 files precached). Playwright on the static export at 1280×800 and iPhone 14 with a save of badges [1, 2] and a Lv 7 Pingkit (483 XP): the map card shows PINGKIT Lv7 / 29 EXP to Lv8 / evolves at badge 3. Winning `/gym?n=3` runs EXP 256 → Lv 8 → Lv 9 → the evolve morph → "evolved into TRACEVIX!" → the Mask Badge, the save ends as tracevix Lv 9 / 739 XP, and the map card then shows TRACEVIX Lv9. The demo battle still ends in its evolution. Screenshots reviewed, no console errors, no horizontal overflow.
- Next: 1.3b A second starter line, base form (art).

## 2026-10-14 (09:25 IST): 1.3b Framadillo, the second starter (Link)
- Main was green (CI and Pages for c5ceadd passed) and the lock was free.
- **Framadillo** (`game/art/creatures/framadillo.ts`): an original 64×64 amber armadillo pup whose banded shell is an Ethernet II frame. Its six bands are the fields in transmission order from the head back (preamble, destination MAC, source MAC, EtherType, payload, FCS), each with a 3×3 lamp on the ridge, and its tail ends in an RJ45 plug with gold contacts. It has a 5-tone shell, 4-tone skin, 3-tone cream belly, a long snout, a tall pink-lined ear and a big blue eye. The palette has 25 colours. Drawn facing right (the stage mirrors foes).
  - **Serialisation idle (4 frames):** the lamps light front to back (preamble + destination, source + EtherType, payload, then the FCS lamp turns green: the CRC matches). Attack: it rears back, then stomps forward with its mouth open and every field lit. Hurt: eyes shut, head recoils, only the FCS lamp is lit and it's red (CRC mismatch, frame dropped). Faint: sinks with X eyes and every lamp dark. The back view shows the dome from behind with the head tucked under its front edge.
  - `ethernetFrame(payload)`: padding to the 46-byte minimum payload, frame size (14-byte header + payload + pad + 4-byte FCS) and on-wire bytes (plus 8 bytes preamble/SFD and the 12-byte gap), with efficiency.
- Typed **LINK** in `CREATURE_TYPES` (Link beats Pingkit's Network ×2), and added to `/dev/sprites`. It isn't a selectable partner yet: that comes with the starter choice screen (1.3d).
- Tests: 6 new (185 total). Framadillo goes through the shared creature checks. The fields are in Ethernet II order, the idle loop sends each field once in order, lamps run from head to tail in both views, each idle frame lights exactly its fields (green FCS only on the last), the attack lights all of them, hurt shows only the red FCS, faint is dark. Ethernet: 46-byte payload → 64-byte frame / 84 on the wire, 1 byte → 45 bytes of pad, a 40-byte TCP ACK in IPv4 → 6 bytes of pad, 1500 → 1518 / 1538 (97.5% efficient), and out-of-range payloads throw.
- Verified: lint, typecheck, 185 tests, `build:pages` (98 files precached). I rendered every frame to a sheet and reviewed it over three passes: the first was small in its frame with lamps that read as dirt, the second hid the head behind the shell, and the final one keeps the face in front and ends the bands short of the head so every lamp shows. Playwright on the static export's `/dev/sprites` at 1280×800 and iPhone 14: Framadillo renders with its animations, no console errors, no horizontal overflow.
- Next: 1.3c A third starter line, base form. The chart has no true three-way cycle, so pick a type that rounds out the trio (e.g. Transport: Network beats it, and it's neutral against Link).

## 2026-10-14 (13:25 IST): 1.3c Ackorn, the third starter (Transport)
- Took over a stale lock (04:43 UTC, 3 hours old) from a run that never got past locking. Main was green (CI and Pages for c195a91 passed).
- **Ackorn** (`game/art/creatures/ackorn.ts`): an original 64×64 moss-green squirrel kit hugging an acorn (the next payload), with a big bushy curled tail that carries six segment lamps from root to tip. 5-tone fur, 3-tone cream belly, 3-tone acorn nut and 2-tone cap, 25 colours. Drawn facing right.
  - **Sliding-window idle (4 frames):** a 3-segment window of gold lamps (sent, in flight), cyan lamps behind it (ACKed) and dark lamps ahead (not sent). Each frame one ACK arrives and the window slides one segment toward the tip, ending on the last segment. Attack: lunge with the whole stream in flight. Hurt: eyes shut and recoil, segment 3 lost (red) inside a stalled window. Faint: sinks, ears droop, X eyes, every lamp dark. The back view drops the face and belly and puts the tail in front.
  - `maxWindow(bits, "GBN" | "SR")` (2^k − 1 vs 2^(k−1)) and `windowThroughput(window, rtt, link)` (one window per RTT).
- Typed **TRANSPORT**, so the starters are Link (Framadillo), Network (Pingkit) and Transport (Ackorn): Link → Network ×2 and Network → Transport ×2, with Transport vs Link neutral. The chart has no true cycle (see 1.3b), so this is the closest triangle it allows. Added to `/dev/sprites`.
- Tests: 10 new (195 total). Ackorn goes through the shared creature checks. The window: 6 segments, window 3, base 0→3 across idle, `segmentState`; each idle frame's lamps drawn per state in both views; attack all in flight, hurt has exactly one lost lamp, faint dark; Transport type. Windows: 3-bit sequence numbers → GBN 7 / SR 4, a 1-bit sequence number (stop-and-wait) → 1. Throughput: a 64 KB window over a 100 ms RTT ≈ 5.24 Mbps, and Kurose & Ross's stop-and-wait example (1 KB packet, 30.008 ms) ≈ 267 kbps.
- Verified: lint, typecheck, 195 tests, `build:pages` (98 files precached). I rendered every frame to a sheet and reviewed it over five passes: the first tail was a thin banana with a cream crescent, the second had bumps all round it like a caterpillar, and two more passes moved the tail in off the left edge. Playwright on the static export's `/dev/sprites` at 1280×800 and iPhone 14: Ackorn renders with its animations, no console errors, no horizontal overflow.
- Next: 1.3d Starter choice screen for a new save (Pingkit, Framadillo, Ackorn).

## 2026-10-20 (00:15 IST): 1.3d Starter choice screen
- Took over a stale lock (2026-10-14 08:43 UTC, five days old) from a run that never got past locking. Main was green (CI and Pages for a4d8f80 passed).
- **Engine** (`game/engine/party.ts`): `STARTERS` = Framadillo, Pingkit, Ackorn in pedestal order (Link → Network → Transport, each beating the next), `starterPartner(id)` (Lv 5, 125 XP), and `needsStarter(save)`: true only for a save with no partner and no badges, so older saves that already played as Pingkit (null partner but badges held) keep it. Framadillo and Ackorn are now valid partners (`PARTNER_NAMES`, `PARTNER_ART`), so gym battles use their back sprites and types. Neither evolves yet (1.3e).
- **`/starter`** (`components/menu/StarterChoice.tsx`): a lab backdrop with the three starters animating on stone pedestals (scale 1 on phones, 2 from `sm` up), a blinking cursor and bob on the selected one, and their name and type chip under each. A detail box shows level/HP, the long type chip, the PDU and move, the blurb, and the STRONG ×2 / WEAK ×2 matchups with the chart's reason. A fixed bottom CHOOSE button saves the partner, plays its attack frames with "X joined you!" and goes to the map. A save that already has a partner gets a "to the map" link instead.
- **Routing:** PRESS START goes to `/starter` for a new save, and `/map` redirects there too (checked against the real save after hydration).
- Tests: 4 new (199 total): the three Lv 5 starters with art, the pedestal order's type triangle (×2, ×2, neutral back), `needsStarter` for new, chosen and pre-choice saves, and a non-Pingkit starter winning without evolving.
- Verified: lint, typecheck, 199 tests, `build:pages` (107 files precached). Playwright on the static export at 1280×800 and iPhone 14 with a fresh save: `/map` redirects to `/starter`, picking Ackorn shows its Transport details, CHOOSE saves `{ackorn, Lv5, 125}` and lands on the map with an ACKORN partner card, PRESS START then points at `/map`, and `/gym?n=1` shows Ackorn's back sprite with its TRANS chip. Screenshots reviewed, no console errors, no horizontal overflow.
- Next: 1.3e Evolved forms for Framadillo and Ackorn, with their gym milestones.

## 2026-10-20 (05:40 IST): 1.3e1 Trunkadillo, Framadillo's evolved form
- Took over a stale lock (19:43 UTC, four hours old) from a run that never got past locking. Main was green (CI and Pages for d0cc46a passed). Split 1.3e into 1.3e1 (Framadillo's line) and 1.3e2 (Ackorn's line).
- **Trunkadillo** (`game/art/creatures/trunkadillo.ts`): an original 64×64 heavy bronze armadillo with a steel helmet and forward horn, steel ridge spikes on every band seam, steel greaves, studs on the skirt, and a trunk-port plug on its armoured tail. 5-tone shell, 4-tone skin, 4-tone steel, 25 colours. Its shell has **seven** bands: the 802.1Q tag (a steel band with a violet lamp) is slotted between the source MAC and the EtherType, where a switch inserts it on a trunk link.
  - Idle (4 frames): the tagged frame goes out field by field (preamble + dst, src + tag, EtherType + payload, then a green FCS). Attack: rear back, then stomp with every field lit. Hurt: eyes shut, recoil, only a red FCS. Faint: sinks, horn droops, X eyes, all dark. The back view has the helmeted head and horn peeking past the dome.
  - `vlanTci(pcp, dei, vid)` (3 + 1 + 12 bits, VID 1–4094) and `taggedFrame(payload)` (42-byte minimum payload, 1522-byte maximum frame).
- **Evolution:** Framadillo → Trunkadillo at the gym 3 badge (the same milestone as Pingkit → Tracevix), in `EVOLVE_MILESTONES`, `EVOLUTIONS`, `PARTNER_NAMES`/`PARTNER_ART` and `CREATURE_TYPES` (Link). The partner card shows "evolves at badge 3", and the gym win runs the evolve morph. Added to `/dev/sprites`.
- Tests: 8 new (212 total). Trunkadillo goes through the shared creature checks. The tag sits between source MAC and EtherType, and the idle loop sends each field once in order with the violet tag lamp only in frame 1. Attack, hurt and faint lamps are checked. TCI values: VLAN 100 → 0x0064, PCP 5 / VLAN 10 → 0xA00A, 7/1/4094 → 0xFFFE, and reserved VIDs throw. Tagged frames: 42 bytes → 64, 40 → 2 bytes of pad, 1500 → 1522 / 1542 on the wire, and the tag costs +4 bytes. The evolution: no evolution at badges [1,2], evolution at [1,2,3], the silhouette changes, and the new form is final. Ackorn still doesn't evolve.
- Verified: lint, typecheck, 212 tests, `build:pages` (107 files precached). I rendered every frame of both forms to a sheet and reviewed it over four passes: the first helmet and horn read as a grey blob, the second ear was hidden, and in the third the ear covered the first ridge lamp, so the ear now goes behind the shell. Playwright on the static export at 1280×800 and iPhone 14 with a badge-3 Trunkadillo save: `/dev/sprites`, `/map` (partner card) and `/gym?n=4` (Trunkadillo back sprite, LINK chip, 80/80 HP). Screenshots reviewed, no console errors, no horizontal overflow.
- Next: 1.3e2 Ackorn's evolved form (Transport), with its badge milestone.

## 2026-10-20 (10:30 IST): 1.3e2 Oakwind, Ackorn's evolved form
- Took over a stale lock (00:43 UTC, four hours old) from a run that never got past locking. Main was green (CI and Pages for f07ad7f passed).
- **Oakwind** (`game/art/creatures/oakwind.ts`): an original 64×64 grown squirrel that wears its old acorn's cap as a crosshatched helmet with an oak leaf sprouting from it, a mantle of autumn oak leaves round its shoulders, a clawed forearm, a red browed eye and a bigger curled tail with **eight** segment lamps from root to tip. 5-tone fur, 3-tone cream, 3-tone leaves, 2-tone cap, 25 colours. Drawn facing right.
  - **Slow-start idle (4 frames):** each frame is one RTT and the congestion window doubles: 1, 2, 4, then 8 lamps lit gold (in flight). Attack: lunge, claw raised, the whole window in flight. Hurt: a triple duplicate ACK; segment 4 is lost (red) and the window has halved to 4. Faint: sinks, leaves droop, X eyes, all dark. The back view puts the tail in front of the helmeted head.
  - `cwndTrace(rounds, { ssthresh, variant: "tahoe" | "reno", events })`: cwnd per transmission round (Kurose & Ross §3.7). Slow start doubles cwnd up to ssthresh, then congestion avoidance adds 1 MSS per RTT. A timeout (either variant) or a Tahoe triple duplicate ACK sets ssthresh = ⌊cwnd/2⌋ (at least 2) and cwnd = 1. Reno's fast recovery sets cwnd = ssthresh + 3.
- **Evolution:** Ackorn → Oakwind at the gym 3 badge, in `EVOLVE_MILESTONES`, `EVOLUTIONS`, `PARTNER_NAMES`/`PARTNER_ART` and `CREATURE_TYPES` (Transport). All three starters now evolve at badge 3. Added to `/dev/sprites`.
- Tests: 11 new (223 total). Oakwind goes through the shared creature checks and has eight separate lamps. Each idle frame lights exactly cwnd = 1/2/4/8 lamps, matching `cwndTrace`'s slow start. Every lamp is lit on the attack, the hurt frames show 4 in flight, 1 lost and 3 unsent, and the faint frames are dark. Its type is Transport. Kurose & Ross's Reno figure (ssthresh 8, a triple duplicate ACK at cwnd 12 in round 8): 1,2,4,8,9,10,11,12 then 9,10,11,12 with ssthresh 6. Tahoe drops to 1 and slow-starts 1,2,4,6 before growing linearly again. A timeout drops to 1, and ssthresh never goes below 2. Ackorn evolves at [1,2,3] but not at [1,2], the silhouette changes, Oakwind is a final form, and every starter has an evolution.
- Verified: lint, typecheck, 223 tests, `build:pages` (107 files precached). I rendered every frame next to Ackorn and reviewed it over three passes. In the first, the tail was a bulky ring touching the edge, its tip ran into the head, and the gliding membrane I'd planned was hidden, so I replaced the membrane with a leaf mantle. In the second, the mantle was orange noise, so I cut it to three leaves and lightened the tail. Playwright on the static export at 1280×800 and iPhone 14 with a badge-3 Oakwind save covered `/dev/sprites`, `/map` (the partner card) and `/gym?n=4` (Oakwind's back sprite on its platform, the TRANS chip, 85/85 HP). I reviewed the screenshots: no console errors, no horizontal overflow. In this container the battle's intro wipe takes about 40 s under software WebGL before the stage shows; Trunkadillo behaves the same, so this isn't new.
- Next: 1.3f The Packetdex (seen/caught records and a dex page).

## 2026-10-20 (11:20 IST): 1.3f The Packetdex
- Main was green (CI and Pages for cdd18cd passed), and there was no lock.
- **Engine** (`game/engine/dex.ts`): `DEX`, the 15 creatures in dex order (each starter line base → evolved, in pedestal order, then the gym leaders in gym order), `dexNumber`/`dexLabel` ("No. 007"), and pure records: `recordStarter` (all three pedestal starters seen, the chosen one caught), `recordEncounter` (a gym leader is seen when the battle starts) and `recordWin` (the leader and the partner's possibly new form are caught). `dexRecord(save)` also rebuilds what older saves must already have seen and caught from their partner's evolution line and badges, so existing players don't start with an empty dex.
- **Saving:** the starter screen and gym battles write `seen`/`caught` (the fields were already in the save but nothing used them yet).
- **`/dex`** (`components/dex/Packetdex.tsx`), linked from the map as DEX: SEEN/CAUGHT counters, a detail box with the selected creature animating its idle loop in a scanner window (64px at ×3, bosses at ×2), its number, name, type chips, blurb and a note (the evolution milestone, or which gym the leader waits in). A grid of entries follows (3 columns on phones, 5 on desktop). Unseen entries are dark one-colour silhouettes named "?????", and caught entries get a small pixel sealed-packet mark. The map's nav is now a 2×2 grid on phones, because four buttons overflowed by 46 px.
- Tests: 6 new (229 total). The dex covers every creature with art and nothing else, in the right order, with the right numbers. Records stay in dex order without duplicates or unknown ids, and catching something also marks it seen. The starter → encounter → win flow is covered, including an evolving win. Old-save reconstruction covers a new save, a pre-choice Pingkit save and an evolved Tracevix with 3 badges, and junk ids are ignored. Silhouettes keep the exact outline in one colour.
- Verified: lint, typecheck, 229 tests and `build:pages` (111 files precached). I ran Playwright on the static export at 1280×800 and on iPhone 14 with a badge-3 Oakwind save: 8 seen and 5 caught, with the expected status for each entry. I opened a caught leader and an unseen leader, and checked that the map has no horizontal overflow. On a fresh save, choosing Pingkit saved seen = the three starters and caught = Pingkit. I reviewed the screenshots: no console errors and no overflow.
- Next: 1.4 The question engine (MCQ / multi-select / numeric / order-the-steps / generated problems, explanations, Leitner box). It's large, so split it first.

## 2026-10-20 (15:15 IST): 1.4a The question engine's core
- Main was green (CI and Pages for e0eafb5 passed), and there was no lock. Split 1.4 into 1.4a (model, grader, generators), 1.4b (Leitner box) and 1.4c (battle UI and gym decks).
- **Engine** (`game/engine/questions.ts`, adapted from Query Clash's interview engine): one `Question` model with four kinds (`mcq`, `multi`, `numeric` with unit and tolerance, `order`), each carrying a topic (the 2.x chapters), a layer type (the move a right answer fires), a difficulty and an explanation shown after every answer. `grade` (multi-select needs exactly the right set, and duplicates don't count), `correctResponse`, `answerText`, `parseNumber` (accepts "1,500", ".5", "2e-3"), `scrambleSteps` (seeded, never already solved), `moveStep`, `mcqChoices` (answer plus three distinct distractors, seeded order) and `buildDeck` (topic/difficulty filters, one instance per generator). `lib/rng.ts` is copied from Query Clash.
- **Generators** (`content/questions/generators.ts`): transmission delay, propagation delay, bandwidth-delay product, usable hosts for a prefix, the longest prefix for N hosts, and network/broadcast address MCQs whose distractors are real mistakes (the other end of the block, the neighbouring block, a /24 guess, one bit off). Every answer comes from `lib/net`.
- **Bank** (`content/questions/bank.ts`): 11 hand-written questions covering all four kinds (OSI order, PDU names, ARP, RFC 1918 multi-select, what a router rewrites, the handshake, the teardown order, DHCP DORA, UDP apps, HTTP 404). The battle still uses the demo set until 1.4c.
- Tests: 19 new (248 total). Grading for every kind, including wrong-kind responses, partial and over-picked multi-selects, numeric tolerance and NaN. Number parsing, step scrambling and moving, and distractor dedup. Every bank answer is pinned. All 7 generators over 300 seeds are deterministic, well-formed, varied and self-grading. Delay answers match L/R and d/s, with Forouzan's 12,000 km at 2.4×10⁸ m/s giving 50 ms and 2.5 kB at 1 Gbps giving 0.020 ms, and K&R's 1,000 B at 1 Mbps giving 8 ms. /24 → 254, /26 → 62, /20 → 4094. Every prefix-for-N answer is the tightest fit. Every network/broadcast answer is recomputed with plain arithmetic. Decks filter and are seeded.
- Verified: lint, typecheck, 248 tests, `build:pages` (111 files precached). No UI changed this run, so I didn't run Playwright.
- Next: 1.4b The Leitner box.

## 2026-10-20 (16:15 IST): 1.4b The Leitner box
- Main was green (CI and Pages for da17e3d passed), and there was no lock.
- **Engine** (`game/engine/leitner.ts`): a pure 5-box Leitner system where one battle is one session. A right answer promotes a card one box (box 5 stays put), and a wrong one sends it back to box 1. A card in box b is due again 1/2/4/8/16 sessions after its review. `cardKey` keys hand-written questions by id and generated ones by their generator (`gen-tx-delay:1000:5` → `gen-tx-delay`), so the skill is tracked, not the numbers. It also has `startSession`, `review`, `isDue` (unseen cards are due), `boxOf`, `boxCounts`, and `normalizeLeitner`, which drops malformed saved cards.
- **Deck picker** `pickDeck(state, bank, generators, { seed, size, topics, difficulties })` fills the deck in this order: due reviewed cards (lowest box first), then new cards, then not-yet-due cards (soonest first) as filler. Ties break by seed, and the chosen questions are shuffled so a battle doesn't always open with the shakiest card.
- **Save:** `SaveData.leitner` (default `{ session: 0, cards: {} }`, normalized on load so old saves work), plus `startLeitnerSession()` and `recordReview(id, correct)`. The battle doesn't call them yet; 1.4c wires them in with the real question UI.
- Tests: 13 new (261 total). They cover promotion up to box 5 and reset on a miss, every box's interval (not due one session early, due on time), unseen and missed cards being due, generator instances sharing one card, bank ids never holding ':' or colliding with a generator id, purity, box counts, and save normalization (junk, out-of-range boxes, missing fields, and a JSON round trip). For the picker: an empty box gives the same set as `buildDeck` and is deterministic, a missed card comes first, due cards beat new ones, new ones beat not-due ones, not-due filler is soonest first, filters apply, and generated instances vary by seed.
- Verified: lint, typecheck, 261 tests, `build:pages` (111 files precached). No UI changed, so I didn't run Playwright.
- Next: 1.4c The battle UI for every question kind, with explanations, and gym decks from `pickDeck` that record reviews.

## 2026-10-20 (17:30 IST): 1.4c Battle UI for every question kind
- Main was green (CI and Pages for cca9161 passed), and there was no lock.
- **`QuestionPanel`** (`components/battle/QuestionPanel.tsx`) puts the turn's question in the action area, with one panel per kind. Multiple choice keeps the 2×2 move menu. Multi-select uses checkbox toggles and a FIRE button; once answered, picked right answers turn green, picked wrong ones red, and missed right ones get a dashed green border. Numeric has a display with its unit and a 3×4 pixel keypad (digits, ".", ⌫), so iOS never opens its keyboard; a physical keyboard works too. Order-the-steps shows numbered rows: tap a step to pick it up, then tap where it goes, or nudge it with ▲/▼. Once answered, each row is green if it's in the right place and red if not. The info strip under the move menu is now the shared `InfoStrip`.
- **`ExplainBox`** appears after every answer, in place of the explanation that used to be appended to the message. It shows ✔ CORRECT or ✘ THE ANSWER plus the answer (order answers as a numbered list), then the explanation.
- **Decks** (`content/questions/decks.ts`): `gymDeck` takes 10 cards from the gym's chapter first, using `pickDeck` (due cards, then new ones), and tops up from every chapter with no repeated cards while the chapter banks are small. Gyms 7–9 draw from everything. `demoDeck` opens with one question of each kind and uses a fixed seed so the prerendered page matches. Battles now grade with `grade()`. A gym battle starts one Leitner session and records every answer with `recordReview`; the demo leaves the save alone. The battle no longer uses `content/demo.ts`, which stays for its tests.
- Tests: 4 new (265 total). Every gym's deck is full, has no repeated card, is seeded and self-grades. Gyms 1/3/5 ask their own chapter first. A missed card comes back in the next battle. The demo opens mcq → multi → numeric → order and covers the bank.
- Verified: lint, typecheck, 265 tests, `build:pages` (112 files precached). I ran Playwright on the static export at 1280×800 and iPhone 14 through the demo's first four turns, one of each kind: a right MCQ, a multi-select missing 192.168/16 (showing the missed mark), a right numeric answer of 25 ms typed on the keypad, and an order with a step picked up, moved and nudged. Then I ran gym 1 on iPhone 14 with a fresh partner save: the session went to 1, and a missed `router-layer` went into box 1, due in session 2. I reviewed the screenshots: no console errors, no horizontal overflow.
- Note: in the body pixel font, 5 looks a lot like 8 ("25 ms" can read as "28 ms"). Worth a glyph tweak or a different numeral style in a later UI pass.
- Next: 1.5 Packet animations (attacks as packets whose headers encapsulate and decapsulate layer by layer).

## 2026-10-20 (20:25 IST): 1.5 Packet animations
- Main was green (CI and Pages for 0e0431f passed), and there was no lock.
- **Engine** (`game/engine/encap.ts`): `encapsulate(type)` gives a move's PDU at every step down the stack, innermost first: an HTTP message (Application), a TLS record (Security), a TCP segment, an IP packet carrying an ICMP echo (Network), an Ethernet frame carrying ARP (Link) or a bare preamble (Physical). Each lower layer adds its header (Ethernet also adds its FCS trailer and pads payloads under 46 bytes), and the last step is the bits on the wire behind the 8-byte preamble + SFD. `decapsulate` is the reverse, and `addedBlocks` gives what a step wrapped around the one before. Sizes are the real ones: Ethernet 14 + 4, IPv4 20, TCP 20, TLS record header 5, ICMP echo 8 + data, ARP 28, and the HTTP request's byte count comes from its text.
- **Art:** a 3×5 micro pixel font (`game/art/microFont.ts`, A–Z and 0–9), and shaded header chips (`game/art/headers.ts`) in each layer's colour with a 4-shade ramp, outline and name. Headers are notched in front, trailers behind, and payloads are cream envelopes. There are also PDU-name tags and 0/1 bit chips. `/dev/sprites` has a new ENCAPSULATION section with every move type's PDU at each step.
- **Stage** (`game/render/pdu.ts`, `stage.attack(..., type)`): after the lunge, the move's PDU pops up above the attacker and headers slide in one layer at a time (headers from the front, trailers from the back) while the tag changes MESSAGE → SEGMENT → PACKET → FRAME → BITS. The frame then flies to the target shedding 0/1 bits, the outer headers lift off one layer at a time back up to the move's own PDU, and that PDU hits (spark, shake, damage number as before). The player's move uses the question's type and the foe's uses its own type, so a Physical boss hits with a raw preamble. Reduced motion skips the in-between steps. The PDU stays inside the field however wide the frame gets.
- Tests: 10 new (275 total). They cover the steps per type, wire order, every step wrapping the previous one intact with exactly one layer's headers in front, TCP/IPv4/Ethernet costing 58 bytes, the 8-byte preamble, an ARP frame padded with 18 bytes to the 64-byte minimum (and no padding for the others), HTTP/TLS/ICMP sizes, decapsulation ending at the move's own layer, the micro font's glyphs, and a valid chip, tag and bit sprite for every block.
- Verified: lint, typecheck, 275 tests, `build:pages` (112 files precached). I ran Playwright on the static export at 1280×800 and on iPhone 14 through the demo's first turn twice. A wrong answer showed Braidwyrm's Physical preamble flying with bits. A right answer showed Pingkit's Network move as PACKET → FRAME → BITS on the way out, the full PRE|ETH|IP|ICMP|FCS frame arriving at the foe, and then the hit. I also checked `/dev/sprites` on both. After the first review I redrew the micro font's P, because "IP" read as "IF". I reviewed the screenshots: no console errors, no horizontal overflow.
- Next: 2.1 Models and basics (gym 1's curriculum). It's large, so split it first.


## 2026-10-20 (21:15 IST): 2.1a Gym 1's question set
- Main was green (CI and Pages for 21f0910 passed), and there was no lock. Split 2.1 into 2.1a (questions and generators), 2.1b (a "sort into layers" question kind) and 2.1c (gym 1 concept lessons).
- **Solvers** (`lib/net/basics.ts`): `trafficIntensity` (La/R), `storeAndForwardTime` ((N + P − 1)·L/R), `circuitFileTime` (setup + file ÷ (R/slots)), `circuitUsers`, `probMoreThanActive` (binomial tail) and `bottleneck`.
- **Generators** (7 new, 14 total): one-hop delay (transmission + propagation), traffic intensity (the explanation changes for < 0.8, near 1, exactly 1 and > 1), store-and-forward over 2–5 links with 1–6 packets, TDM circuit file time (rate/slot pairs that split into whole kbps), circuit capacity, bottleneck throughput, and protocol → layer in the 5-layer model (`PROTOCOL_LAYERS`, unambiguous protocols only: no ARP, BGP or QUIC).
- **Bank** (13 new models cards, 24 total): what TCP/IP's application layer covers, process-to-process delivery, a frame's parts in wire order, which layers a router processes, decapsulation order, packet vs circuit switching, TDM, K&R's 35-users-at-10% example, which delay depends on size, La/R > 1, header overhead (58 bytes), the link PDU, and the hub.
- Tests: 5 new (280 total). Every new bank answer is pinned. Kurose & Ross checks: N·L/R and 4·L/R for 3 packets over 2 links, 640,000 bits on a 24-slot 1.536 Mbps circuit with 500 ms setup = 10.5 s, 10 circuit users and P(>10 of 35 active) ≈ 0.0004, a 32 Mbit file at a 1 Mbps bottleneck = 32 s, and La/R = 0.8. Every store-and-forward answer matches a link-by-link pipeline simulation. The other generators are recomputed with plain arithmetic over 300 seeds, all 17 protocols come up, and the 58-byte overhead card agrees with the encapsulation engine.
- Verified: lint, typecheck, 280 tests, `build:pages` (112 files precached). I ran Playwright on the static export at 1280×800 and on iPhone 14 with a save where the new cards are due. Gym 1 opened on new models questions, and the longest numeric prompt (TDM circuit) wraps to six lines in the message box and pushes the keypad down, with no clipping. I reviewed the screenshots: no console errors, no horizontal overflow.
- Found: in the iPhone screenshot, Pixelify's 5 reads as 8, so "1.536 Mbps" looked like "1.836" and "250 ms" like "280 ms". This now matters for gym 1, so I added it as 2.1a2.
- Next: 2.1a2 Numeral readability, then 2.1b "Sort into layers".

## 2026-10-21 (01:30 IST): 2.1a2 Numeral readability
- Main was green (CI and Pages for 459bb61 passed), and there was no lock.
- **Packet Digits** (`game/art/digitFont.ts`): an original 5×7 pixel numeral face drawn on Pixelify Sans's own grid (92-unit pixels, 586-unit advance, same baseline), so the digits sit in line with the body text. The 5 and 3 have flat tops and an open left side, the 8 has a pinched waist, and the 0 is slashed (it helps in IP addresses). `scripts/gen-digit-font.mjs` (`npm run font`, using opentype.js as a dev dependency) builds `app/fonts/packet-digits.ttf` from the grids, one rectangle per horizontal run.
- **Wiring:** `next/font/local` loads the font with `unicode-range: U+0030-0039`, and `--font-sans` puts it in front of Pixelify. Every body-text digit (prompts, explanations, answer buttons, multi-select rows) uses the new numerals, and every other character still comes from Pixelify. The keypad and HP boxes use Press Start 2P, which already had clear digits, so they're unchanged. The service worker precaches the font, so it works offline.
- Tests: 4 new (284 total). They check that every digit is a 5×7 grid, every pair of digits differs by at least 4 pixels, 0/3/5/6/9 differ from 8 by at least 5, the 5 is open on the left where the 8 is closed, and the rectangles cover each lit pixel exactly once inside the numeral box. They also check that the committed TTF's outlines match a fresh build from the grids, and that it maps only 0–9.
- Verified: lint, typecheck, 284 tests, `build:pages` (113 files precached). I ran Playwright on the static export at 1280×800 and on iPhone 14, with a test strip showing "1.536 Mbps · 250 ms" in both the new stack and plain Pixelify. The old line reads "1.836 … 280", and the new one is unambiguous at 13 px and 16 px. I also opened the demo battle on gym 1's circuit-switching card ("About 0.04%", "35 × 100 kbps"), and its digits are clear. I reviewed the screenshots: no console errors, no horizontal overflow.
- Next: 2.1b "Sort into layers" question kind.

## 2026-10-21 (06:15 IST): 2.1b "Sort into layers"
- Main was green (CI and Pages for c593143 passed). The lock from 20:42 UTC was 4 hours old (that run took it and stopped), so I took it over.
- **Engine** (`game/engine/questions.ts`): a fifth question kind, `sort`: `bins` (shown in order) and `items`, each with its right bin. The response is the bin chosen for each item (or null if unplaced). `grade` needs every item placed in its bin, `sortMarks` grades each item on its own (the UI marks them one by one), `correctResponse` and `answerText` ("Network: Router; Link: Switch, Bridge; …") cover it, and `sortGroups` gives the answer grouped by bin for the explanation box.
- **Generator** `gen-sort-layers` (15 total): 6 protocols from `PROTOCOL_LAYERS`, one from each of the 5 layers plus one more, sorted into the 5-layer model. **Bank:** `devices-to-layers` sorts switch, repeater, router, hub and bridge into Network / Link / Physical (25 cards).
- **UI** (`SortPanel` in `components/battle/QuestionPanel.tsx`): unplaced items wait in a tray. Tap one to pick it up (it lifts with a gold border, like held order steps), then tap a bin row, either its coloured label or the empty space. Placed items can be picked up again and moved. Bins named after a layer wear that layer's type colour. FIRE unlocks once everything is placed. After answering, each item turns green or red where it was put, and `ExplainBox` lists the right answer bin by bin. The demo now opens with one of each of the five kinds.
- Tests: 4 new (288 total). Grading covers all right, one misplaced, one unplaced, a short or long response and the wrong kind. Per-item marks are checked for a swap and an empty sort, along with grouping. The new bank answer is pinned. Over 300 seeds, every generated set has 6 distinct protocols covering all 5 layers, each item's bin matches `PROTOCOL_LAYERS`, every protocol comes up, and the explanation names every item. The shape checker now validates sort questions (distinct bins and labels, valid bin indexes, at least 2 bins used), and the demo test expects the five kinds.
- Verified: lint, typecheck, 288 tests and `build:pages` (113 files precached). I ran Playwright on the static export at 1280×800 and on iPhone 14 through the demo's first five turns, answering the first four correctly. On the sort turn I picked up a protocol (it lifted and every bin got a dashed gold outline), placed SSH in Physical on purpose and the rest correctly, then fired. Five items turned green, SSH turned red, and the explanation box listed the answer layer by layer. I reviewed the screenshots: no console errors and no horizontal overflow. Note: headless Pixi takes about 11 s to start with software WebGL, so give Playwright waits a long timeout.
- Next: 2.1c Gym 1 concept lessons.

## 2026-10-21 (07:35 IST): 2.1c Gym 1 concept lessons
- Main was green (CI and Pages for 12c1047 passed), and there was no lock.
- **Content** (`content/lessons.ts`): four cards for gym 1. The layer stack covers OSI 7 vs TCP/IP 5, where presentation and session go, which layers hosts, routers and switches run, and the PDU names. Encapsulation covers headers going on, the FCS trailer, decapsulation and the 58-byte overhead. Circuit vs packet switching covers FDM/TDM reservation vs on-demand store-and-forward. The four delays card covers processing, queuing (La/R), transmission L/R and propagation d/s. Worked examples come from the `lib/net` solvers: Kurose & Ross's 1 Mbps link (10 circuit users; P(more than 10 of 35 active) ≈ 0.0004), and one hop (1,500 B at 10 Mbps = 1.2 ms, 2,000 km at 2×10⁸ m/s = 10 ms, a bandwidth-delay product of 100,000 bits, from the new `bandwidthDelayProduct`). The encapsulation card's sizes come from the battle's encapsulation engine.
- **Art** (`game/art/lessons.ts`): figures drawn in code as shaded pixel art with outlines and 4-shade layer ramps. OSI's 7 bricks sit beside TCP/IP's 5, with application spanning OSI's top three. A TDM strip with 4 users' fixed slots (idle users' slots go out empty) sits above the same burst sent back to back as packets. A router, its output queue, a packet being pushed onto the wire and a bit far along it sit over PROC / QUEUE / TRANS / PROP brackets. The encapsulation card reuses the battle's header chips and PDU tags. All three figures are on `/dev/sprites` under LESSON FIGURES.
- **UI** (`components/lessons/LessonDeck.tsx`): the gym leader's idle sprite presents one card at a time, with a figure, short paragraphs, a worked-example box, page pips, and BACK / NEXT in a solid sticky bottom bar. The first time into a gym with lessons, `GymGate` shows them first, ending in ▶ BATTLE, with a SKIP LESSONS link. Either way, the gym goes into a new `lessonsSeen` save field, so later visits go straight to the battle. `/lessons?n=1` opens them any time from the town panel on the world map (LESSONS · 4 CARDS).
- **Fix (service worker):** going from the map to `/gym?n=1` by tapping dropped the `?n=`, so it said "There is no gym here" (a direct load worked). The SW matches the cache with `ignoreSearch`, and the cached response's URL (`/gym/index.txt`, no query) reached Next's router, which navigated to it. `scripts/gen-sw.mjs` now gives navigations and queried requests a fresh Response, the same trick as the worker `#fragment` fix (kept). With no URL of its own, the response resolves to the request URL and keeps the query. I confirmed it with SW-blocked vs SW-on runs, then confirmed the fix.
- Tests: 8 new (296 total). They cover the cards and ids, the K&R numbers and the exact example lines, the 1.2 ms / 10 ms / 100,000-bit hop, an HTTP message going through five PDUs with +58 bytes to the frame (matching the engine), the OSI → TCP/IP mapping, the show-once gate, figures being valid sprites that fit 160 px with an outline and ≥ 8 colours, and the packet order carrying the same burst in fewer slots than TDM.
- Verified: lint, typecheck, 296 tests, `build:pages` (124 files precached). I ran Playwright on the static export at 1280×800 and on iPhone 14. From the map I tapped LESSONS and paged through all four cards, then ◀ MAP. I opened gym 1 and got the lessons first, tapped SKIP into the battle (`lessonsSeen` = [1]), and a second visit went straight to the battle. Offline, map → LESSONS still opened `/lessons/?n=1`. I reviewed the screenshots, and after the first review I gave the bottom bar a solid background, moved the TIME axis off the packet strip and spaced the NODAL DELAY label. There were no console errors (besides the expected offline fetch failures) and no horizontal overflow.
- Next: 2.2 Physical and data link. It's large, so split it first (CRC division generator + solver first).

## 2026-10-21 (11:20 IST): 2.2a Error detection
- Main was green (CI and Pages for eaca2bd passed), and there was no lock. Split 2.2 into 2.2a (error detection), 2.2b (encoding, framing, MAC protocols, Ethernet, ARP), 2.2c (switches, MAC learning, VLANs, STP) and 2.2d (gym 2 lessons).
- **Solvers** (`lib/net/errors.ts`): `parityBit` (even/odd), `hammingDistance` with `detectable`/`correctable` (d − 1, ⌊(d − 1)/2⌋), `onesComplementSum` / `internetChecksum` / `checksumOk` (RFC 1071), `mod2Divide` and `crc` (append r zeros, XOR long division, every step recorded) with `crcOk`, and Hamming SEC codes: `hammingCheckBits` (2^r ≥ m + r + 1), `hammingEncode` (even parity, check bits at 1, 2, 4, 8…), `hammingSyndrome`, `hammingData`, `hammingCoverage`.
- **Generators** (`content/questions/errorGenerators.ts`, 9 new, 24 total, all gym 2's `link` chapter): parity bit, Hamming distance, what a dmin code detects or corrects, the Internet checksum of three hex words (MCQ; distractors are the un-complemented sum, no end-around carry, and two's complement), the CRC remainder (MCQ; distractors are dividing without appending zeros and ordinary integer division, and the explanation lists every XOR step), which received frames a CRC receiver accepts (multi-select, corruptions are 1–2-bit bursts so always caught), Hamming check-bit count, Hamming(7,4) encoding (distractors: odd parity, check bits tacked on the end, one wrong check bit), and the syndrome of a 7- or 11-bit codeword with one flipped bit.
- **Bank** (5 new link cards, 30 total): two flips beat one parity bit, 2D parity corrects a single error, the Ethernet FCS is CRC-32, which protocols use the Internet checksum, and a CRC catches every burst up to r bits.
- Tests: 13 new (309 total). Textbook checks: Kurose & Ross's CRC (101110 / 1001 → 011, with its XOR steps) and checksum example (→ 1011010100111101), Forouzan's CRC (1001 / 1011 → 1001110, and the corrupted 1000110 → syndrome 011), RFC 1071's example (sum ddf2, checksum 220d), Tanenbaum's Hamming codes for H, a and m (11-bit) and distance 3 between 10001001 and 10110001, and 1011 → 0110011. CRC remainders match an independent BigInt polynomial division for every generator, and every single-bit and ≤ r burst is caught. Every single flip in 7-, 11- and 15-bit Hamming codewords is located. Over 300 seeds per generator, answers are rechecked independently (receiver sums to 0xFFFF and no distractor does, exactly one CRC choice divides, the encoded word has syndrome 0 and the right data, the syndrome fix is in the explanation), and the 5 new bank answers are pinned.
- Verified: lint, typecheck, 309 tests, `build:pages` (124 files precached). I ran Playwright on the static export at 1280×800 and on iPhone 14 in gym 2 (badge 1 save): the deck is all link-layer now (Hamming check bits, Ethernet FCS, Internet checksum users, Hamming syndrome and Hamming(7,4) encoding came up). The bit-string choices read clearly in Packet Digits (slashed zeros), and the long explanations wrap. I reviewed the screenshots: no console errors, no horizontal overflow.
- Next: 2.2b Link layer (encoding, framing, CSMA/CD, ALOHA, Ethernet, ARP).

## 2026-10-21 (22:20 IST): 2.2b Link layer
- Main was green (CI and Pages for 3381ee1), and there was no lock.
- **Solvers** (`lib/net/link.ts`): Manchester (Thomas convention, stated in every question), differential Manchester, NRZ-I, transition counts, HDLC bit stuffing/unstuffing, byte stuffing/unstuffing (FLAG 7E / ESC 7D), CSMA/CD backoff (range doubles to a cap of 1024), minimum frame size L ≥ 2·tprop·R, slotted and pure ALOHA throughput and slotted success N·p·(1−p)^(N−1), Ethernet frame sizes and efficiency.
- **Generators** (`content/questions/linkGenerators.ts`, 7 new, 31 total on gym 2's chapter): Manchester encoding (MCQ; distractors are the inverted polarity, doubled NRZ bits, differential Manchester, reversed), bit-stuffed length, byte-stuffed length, backoff values/longest wait after the n-th collision, minimum frame for a bus length and rate, ALOHA throughput, Ethernet payload efficiency.
- **Bank** (9 new link cards, 39 total): Ethernet frame sizes, ARP request broadcast, ARP for the gateway off-subnet, CSMA/CD step order, why Wi-Fi uses CSMA/CA, hidden terminal and RTS/CTS, ALOHA maxima, why Manchester, hub vs switch collision domains.
- Tests: 15 new in `tests/link.test.ts` (324 total). Hand-derived encodings, round trips for both stuffing schemes, 10 Mbps × 2.5 km → 250 bits and 512 bits at 5.12 km, ALOHA maxima 1/e and 1/2e (and N·p·(1−p)^(N−1) → 1/e), 64–1518 byte frames and 1500/1538 efficiency. Over 300 seeds every generator is rechecked independently. The 9 new bank answers are pinned in `tests/questions.test.ts`.
- Verified: lint, typecheck, 324 tests, `build:pages` (124 files precached). Playwright on the static export at 1280×800 and iPhone 14 in gym 2: the battle renders, no console errors, no horizontal overflow; I reviewed both screenshots.
- Note: this session was assigned the branch `claude/blissful-mendel-kt8lz5`; the work is pushed to it and to `main` (the protocol deploys from main).
- Next: 2.2c Switches (MAC-learning simulator, VLANs and trunking, STP).

## 2026-10-21 (23:10 IST): 2.2c Switches
- Main was green (CI and Pages for aa816a4 passed), and there was no lock.
- **Solvers** (`lib/net/switching.ts`): `simulateSwitch` (learn the source, flood broadcasts and unknowns, forward known destinations, filter when the destination is behind the arrival port, with the table after every frame), STP `electRoot` (lowest priority, then MAC) and `blockedLinks` (links − (switches − 1)), `vlanDomains` and the 802.1Q 1522-byte maximum frame.
- **Generators** (`content/questions/switchGenerators.ts`, 5 new, 36 total on gym 2's chapter): how many of 4 frames flood (numeric, per-frame explanation), where frame 4 goes (MCQ), the STP root bridge, blocked links after STP, and broadcast domains across a trunk. **Bank** (6 new link cards, 45 total): self-learning, which frames flood (multi-select), VLAN purpose, 802.1Q trunk tags, why STP, root election.
- Tests: 10 new in `tests/switching.test.ts` (334 total): a hand-derived flood/forward/filter sequence, host moves, bridge-ID ordering, triangle/mesh blocked counts, and over 300 seeds each generator's answer is recomputed independently from its own prompt. The 6 new bank answers are pinned.
- Verified: lint, typecheck, 334 tests, `build:pages` (124 files precached). Playwright on the static export of gym 2 at 1280×800 and iPhone 14: the battle renders, no console errors, no horizontal overflow; I reviewed the screenshot. The new question kinds are text-only, so they use the existing panels.
- Next: 2.2d Gym 2 concept lessons.

## 2026-10-21 (23:55 IST): 2.2d Gym 2 concept lessons
- Main was green (CI and Pages for 5d4b3fb passed), and there was no lock. This finishes 2.2.
- **Content** (`content/lessons.ts`): four cards for Copperfield. CRC long division (K&R's 101110 ÷ 1001 → 011, sent 101110011), Hamming(7,4) (1011 → 0110011, a flipped bit 6 gives syndrome 6), CSMA/CD and Ethernet (jam, binary exponential backoff, L ≥ 2·tprop·R = 250 bits at 10 Mbps over 2.5 km, 64-byte minimum), and how a switch learns (flood, forward, filter, plus a line each on STP and VLANs). Every worked-example number comes from `crc`, `hammingEncode`/`hammingSyndrome`, `minFrameBits`/`backoffChoices` and `simulateSwitch`.
- **Art** (`game/art/lessons.ts`): four new code-drawn figures: the division as rows of XOR'd generator cells with the remainder boxed, a numbered codeword with a coverage row per check bit, a CSMA/CD timeline of two stations (send, collision spark, jam, backoff), and a switch with hosts A to D beside its learned MAC table. All on `/dev/sprites`. The existing deck, gate, `/lessons?n=2` and map button pick them up with no other changes.
- Tests: 5 new (339 total) pin the worked examples and the show-once gate for gym 2; the figure test covers all 7 figures.
- Verified: lint, typecheck, 339 tests, `build:pages` (125 files precached). Playwright on the static export at 1280×800 and iPhone 14 (save with badge 1), paging through all four cards: no console errors, no horizontal overflow. I reviewed the screenshots and fixed the generator digits in the CRC figure, which were unreadable on the first pass.
- Next: 2.3 Network layer and addressing (split it first; subnetting/CIDR solvers and generators first).

## 2026-10-21 (23:50 IST): 2.3a Addressing solvers and generators
- Main was green (Pages deployed 7ce43c1), no lock. Split 2.3 into 2.3a (this), 2.3b (hand-written gym 3 cards: IPv4 header, NAT, ICMP, IPv6) and 2.3c (lessons).
- **Solvers** (`lib/net/addressing.ts`): `splitSubnets`, `prefixForHosts`, `vlsmAllocate` (largest first, aligned, null when it doesn't fit), `aggregate` / `aggregateIsExact`, `longestPrefixMatch`, `fragment` (offsets in 8-byte units, MF flag).
- **Generators** (`content/questions/addressGenerators.ts`, 6 new on gym 3's chapter): subnet count after borrowing bits, the broadcast of the n-th subnet, a three-LAN VLSM plan, the exact summary route for 2/4/8 contiguous blocks, longest-prefix next hop over nested routes, and fragment count or last-fragment offset.
- Tests: 12 new in `tests/addressing.test.ts`. Kurose & Ross's 4000-byte / MTU 1500 fragmentation (offsets 0, 185, 370; lengths 1500, 1500, 1040), Forouzan's /24 → four /26, K&R's longest-prefix example, a hand-derived VLSM plan, and over 300 seeds each generator is rechecked independently from its own id.
- Verified: lint, typecheck, `npm test`, `build:pages` (125 files precached). The new questions are text-only (MCQ and numeric) and use existing panels, so I did not take new screenshots this run.
- Next: 2.3b Gym 3 hand-written cards.

## 2026-10-22 (06:15 IST): 2.3b Gym 3 hand-written cards
- Main was green (no lock). 
- **Bank** (11 new network cards, 13 total on gym 3's chapter): IHL header length, TTL expiry and ICMP Time Exceeded, special addresses (loopback, link-local, private; multi-select), NAT/PAT table, why inbound connections fail behind NAT, ping's ICMP echo, traceroute step order, DF bit and path MTU discovery (ICMP type 3 code 4), APIPA fallback, IPv6 size and notation, and IPv4-vs-IPv6 differences (40-byte header, no checksum, Hop Limit).
- **Solver** (`lib/net/ipv6.ts`): `parseIpv6`, `expandIpv6`, `compressIpv6` per RFC 5952 (longest run, leftmost on ties, no `::` for a lone zero group). **Generator** (`content/questions/ipv6Generators.ts`): shortest valid form of a 2001:0db8 address with two zero runs of different length, so "first run" and "longest run" disagree; distractors are the wrong run, no compression, two `::`, and leading zeros kept.
- Tests: 18 new (357 total). RFC 5952 examples, malformed-address rejection, round trips, and over 300 seeds the answer is recomputed and every distractor is checked to be wrong. The 11 new bank answers are pinned in `tests/questions.test.ts`.
- Verified: lint, typecheck, 357 tests, `build:pages` (125 files precached). The new questions are text-only (MCQ, multi-select, order) and use existing panels, so I took no new screenshots this run.
- Note: this session was assigned the branch `claude/blissful-mendel-5prq28`; the work is pushed to it and to `main` (the protocol deploys from main).
- Next: 2.3c Gym 3 concept lessons (subnetting by borrowing bits, VLSM, longest-prefix match, fragmentation).

## 2026-10-22 (07:15 IST): 2.3c Gym 3 concept lessons
- Main was green (no lock). This finishes 2.3.
- **Content** (`content/lessons.ts`): four cards for Cidrab. Subnetting by borrowing bits (192.168.1.0/24 + 2 bits → four /26, subnet 2 = .64 with hosts .65–.126, broadcast .127), VLSM (100/50/20/2 hosts → /25, /26, /27, /30 at .0/.128/.192/.224, 228 of 256 addresses), longest-prefix match (10.1.2.7 matches four routes, the /24 wins), and fragmentation (K&R's 4000 B over MTU 1500: lengths 1500/1500/1040, offsets 0/185/370). Every number comes from `splitSubnets`, `vlsmAllocate`, `longestPrefixMatch` and `fragment`.
- **Art** (`game/art/lessons.ts`): four code-drawn figures (32-bit address bar with borrowed bits and the resulting subnet bricks, a VLSM ruler over the last address byte, a route table with prefix-length bars and the winner highlighted, and datagram vs fragment bars with offset/MF labels). Added `/`, `.` and `-` to the 3×5 micro font. All on `/dev/sprites`.
- Tests: 5 new (362 total) pin the worked examples and the gym 3 show-once gate; the figure test covers all 11 figures.
- Verified: lint, typecheck, 362 tests, `build:pages` (126 files precached). Playwright on the static export at 1280×800 and iPhone 14 (`/lessons?n=3`): no console errors, no horizontal overflow; reviewed the screenshots and `/dev/sprites`, and fixed clipped labels in the VLSM and fragmentation figures.
- Next: 2.4 Routing (split it first; Dijkstra and Bellman-Ford solvers and generators first).

## 2026-10-22 (08:15 IST): 2.4a Routing solvers and generators
- Main was green (no lock). Split 2.4 into 2.4a (this), 2.4b (hand-written cards: RIP, OSPF, BGP) and 2.4c (lessons).
- **Solvers** (`lib/net/routing.ts`): `dijkstra` (distances, predecessors, settle order, lowest-label tie-break), `pathTo`/`nextHop`, `leastCostPathCounts`, `bellmanFordRounds` (round h = cheapest cost using at most h links) and `convergenceRounds`, plus a synchronous `distanceVector` simulation with next hops, optional poisoned reverse and RIP infinity 16, and `afterLinkChange` for count-to-infinity.
- **Generators** (`content/questions/routingGenerators.ts`, 6 new on gym 4's chapter): least-cost path cost, first hop (unique cheapest path only), Dijkstra settle order (distinct distances only), cost after 2 Bellman-Ford rounds, distance-vector rounds to settle, and count-to-infinity rounds with or without poisoned reverse.
- Tests: 20 in `tests/routing.test.ts` (382 total). Kurose & Ross Fig. 5.3 (u→z cost 4 via x,y; w = 3) and Fig. 5.6 (x–y–z: Dx(z) 7 then 3), a hand-derived count-to-infinity sequence (B/C: 3,2 → 3,4 → 5,4 → 5,6 …, 15 rounds), and over 300 seeds each generator is recomputed independently from its printed graph (Bellman-Ford vs Dijkstra, brute-force path enumeration for the hop-limited and convergence answers). The `pickDeck` leitner test hard-coded a 100-question cap, so it now asks for the whole pool.
- Verified: lint, typecheck, 382 tests, `build:pages` (126 files precached). The new questions are text-only (numeric, MCQ, order) and use existing panels, so I took no new screenshots this run. "Fill the routing table" as a table-entry UI is not built; the numeric and order questions cover the same solver checks for now.
- Next: 2.4b Gym 4 hand-written cards.

## 2026-10-22 (09:15 IST): 2.4b Gym 4 hand-written cards
- Main was green (no lock).
- **Bank** (12 new routing cards, 12 on gym 4's chapter): link state vs distance vector, RIP infinity = 16 (numeric), RIP's 30 s full-table updates over UDP 520, OSPF cost from a 100 Mbps reference (10 Mbps → 10), OSPF areas and the area 0 backbone, the designated router (5 routers: 10 adjacencies in a full mesh vs DR/BDR), BGP AS_PATH loop prevention, eBGP vs iBGP, why BGP routes by policy first, the default route 0.0.0.0/0 (multi-select), static vs dynamic routes, and Dijkstra's steps (order). Correct answers are spread over all four positions.
- Tests: all 12 answers pinned in `tests/questions.test.ts` (382 tests).
- Verified: lint, typecheck, 382 tests, `build:pages` (126 files precached). Text-only cards on existing panels, so no new screenshots.
- Next: 2.4c Gym 4 concept lessons (Dijkstra table steps, Bellman-Ford rounds, count-to-infinity, AS-level BGP paths).

## 2026-10-22 (10:15 IST): 2.4c Gym 4 concept lessons
- Main was green (no lock). This finishes 2.4.
- **Solvers** (`lib/net/routing.ts`): `dijkstraSteps` (the textbook N'/D(v)/p(v) table, one row per step), `asPaths` (eBGP AS_PATH prepending along a chain) and `acceptsAsPath` (loop prevention: reject a path containing your own AS).
- **Content** (`content/lessons.ts`): four cards for Hopwood's gym: link state/Dijkstra, distance vector/Bellman-Ford, count to infinity (with poisoned reverse and RIP's 16), and BGP AS paths. Every line of each worked example comes from the solvers (K&R Fig. 5.3 relabelled A–F because the 3×5 micro font draws V/W like U/H).
- **Art** (`game/art/lessons.ts`): four code-drawn figures: the Dijkstra table with newly settled and changed cells highlighted, the Bellman-Ford round table, count-to-infinity bars for B and C with and without poison side by side, and an AS1…AS4 chain whose AS_PATH grows with a rejected loop-back. All on `/dev/sprites`. Fixed a bug caught by the figure test: half-pixel coordinates silently dropped cells, so column widths are even.
- Tests: 7 new (389 total): Table 5.1 rows (v/y tie settles v first), AS_PATH and loop rejection, gym 4's four cards, and each worked example's lines pinned (settle order, final costs, BF rounds, 15 rounds vs 2 with poison, AS paths).
- Verified: lint, typecheck, 389 tests, `build:pages` (125 files precached). Playwright on the static export (with gyms 1–3 unlocked in the save) at 1280×800 and iPhone 14 on `/lessons?n=4`: no console errors, no horizontal overflow; reviewed screenshots and fixed overlapping value labels in the count-to-infinity figure.
- Next: 2.5 Transport (split it first: handshake/teardown state machine solvers and generators first).

## 2026-10-22 (11:15 IST): 2.5a Transport solvers and generators
- Main was green (no lock). Split 2.5 into 2.5a (this), 2.5b (hand-written cards) and 2.5c (lessons and the animated state machine).
- **Solvers** (`lib/net/transport.ts`): `handshake`/`ackAfter`/`segmentSeqs` (SYN and FIN use one sequence number, 32-bit wrap), the TCP state machine transitions with the active- and passive-side paths, `goBackNTransmissions` vs `selectiveRepeatTransmissions` (window full when one packet is lost once), `windowUtilization` and `fullPipeWindow`, `advertisedWindow` and `sendable` (min(cwnd, rwnd) minus in flight), and `cwndSeries` (slow start capped at ssthresh, +1 MSS per RTT, Reno halves on triple dup ACK, Tahoe and timeouts restart at 1, ssthresh floor 2).
- **Generators** (`content/questions/transportGenerators.ts`, 7 new on gym 5's chapter): seq/ack after data, handshake field, GBN/SR transmissions, stop-and-wait utilisation, full-pipe window, usable window, cwnd after a loss.
- Tests: 26 in `tests/transport.test.ts` (415 total). K&R §3.4 utilisation (8000 b, 1 Gbps, 30 ms: 0.00027, three packets 0.0008), Fig. 3.22 GBN vs SR, Fig. 3.53-style cwnd series, and over 300 seeds each generator is recomputed independently from its own id (send log for GBN/SR, a hand-rolled cwnd loop, a utilisation check at the answer and one below it). Corrected my own first guess for the pipelined figure (0.0008, not 0.00081) before committing.
- Verified: lint, typecheck, 415 tests, `build:pages` (125 files precached). Numeric questions on existing panels, so no new screenshots.
- Next: 2.5b Gym 5 hand-written cards.

## 2026-10-22 (12:15 IST): 2.5b Gym 5 hand-written cards
- Main was green (no lock).
- **Bank** (12 new transport cards, 15 on gym 5's chapter): TCP vs UDP services, UDP header size (8 bytes), the socket 4-tuple, port/protocol pairings (multi-select), SYN-ACK acknowledges x+1, TIME_WAIT's purpose, SYN floods and SYN cookies, flow control (rwnd) vs congestion control (cwnd), fast retransmit after 3 duplicate ACKs, the Reno cwnd life (order), Go-Back-N vs Selective Repeat on a lost packet, and head-of-line blocking (TCP, HTTP/2, QUIC).
- Tests: all 12 answers pinned in `tests/questions.test.ts` (415 tests; they sit in the single expected-answers test).
- Verified: lint, typecheck, 415 tests, `build:pages` (125 files precached). Text-only cards on existing panels, so no new screenshots.
- Next: 2.5c Gym 5 concept lessons (handshake/teardown state machine, GBN/SR window, cwnd sawtooth) plus the animated state machine.

## 2026-10-22 (13:15 IST): 2.5c Gym 5 concept lessons
- Main was green (no lock). Split the animated state machine out as 2.5d.
- **Cards** (`content/lessons.ts`, gym 5): handshake and teardown (ISNs 100/300, data ack 301), sliding windows (GBN vs SR on 8 packets, window 4, packet 2 lost; K&R §3.4 utilisation 0.027% stop-and-wait vs 0.080% with a window of 3, 3,751 packets to fill the pipe), and the congestion-control sawtooth (Reno, ssthresh 8, triple dup ACK at RTT 8, timeout at RTT 13). Every number comes from `lib/net/transport`.
- **Art** (`game/art/lessons.ts`): `tcpFlowFigure` (client/server timelines, gold handshake and orange teardown arrows, the state each side enters), `windowFigure` (shaded packet bricks coloured sent/lost/resent/discarded/buffered with the window bracket) and `cwndFigure` (cwnd bars per RTT coloured by slow start vs avoidance, dashed ssthresh, loss markers). All on `/dev/sprites`. Caught a half-pixel coordinate bug (markers silently not drawn) from the screenshot.
- Tests: 6 new (421 total): both sides' state trails equal the TCP state lists and every step is a legal transition, GBN 12 vs SR 9 send orders, K&R utilisation, the cwnd series and example lines.
- Verified: lint, typecheck, 421 tests, `build:pages` (125 files precached). Playwright on the static export at 1280×800 and iPhone 14 on `/lessons?n=5`: no console errors, no horizontal overflow; reviewed screenshots and fixed an overlapping DATA label, a clipped legend and missing loss markers.
- Next: 2.5d the animated TCP state machine.

## 2026-10-22 (14:15 IST): 2.5d The animated TCP state machine
- Main was green (no lock). This finishes 2.5 Transport.
- **Engine** (`game/engine/tcpMachine.ts`): `tcpSteps()` derives both sides' states step by step from the same `TCP_FLOW` segments as the lesson figure (start CLOSED/LISTEN, seven segments, then the TIME_WAIT timeout), each with an explanatory note.
- **Page** `/tcp` (`components/lessons/TcpMachine.tsx`): client and server state columns (past states dimmed, current one gold), the segment in flight (gold for setup, orange for teardown) sliding in from the sender, a note box, and BACK / RESET / NEXT in a sticky bottom bar. Honours reduced motion. The "Handshake and teardown" lesson card now has a STEP THROUGH IT button (new optional `tool` on `Lesson`).
- Tests: 4 new (425 total): start and end states, every state change is a legal `TCP_TRANSITIONS` edge, each side's visited states equal the textbook active/passive lists, notes present and the lesson links to `/tcp`.
- Verified: lint, typecheck, 425 tests, `build:pages` (134 files precached). Playwright on the static export at 1280×800 and iPhone 14, stepping through all steps: no console errors, no horizontal overflow; reviewed screenshots.
- Next: 2.6 Application layer (split it first: DNS resolution solver/generators).

## 2026-10-22 (15:15 IST): 2.6a Application solvers and generators
- Main was green (no lock). Split 2.6 into 2.6a (this), 2.6b (hand-written cards) and 2.6c (lessons).
- **Solvers** (`lib/net/application.ts`): `dnsCost` (servers consulted, queries the local server sends, wire messages; iterative vs recursive, root/TLD/authoritative caches, extra delegations), `pageLoadRtts` (non-persistent with parallel connections, persistent, pipelined), `cacheAverageDelay`, `linkUtilization`, `accessDelay` (K&R Δ/(1−Δβ)), `dhcpTimers` (T1 50%, T2 87.5%) and the DORA order.
- **Generators** (`content/questions/applicationGenerators.ts`, 5 new, gym 6's first problems): DNS queries/messages, HTTP page-load time, web-cache average delay, access-link utilisation before/after a cache, DHCP timers.
- Tests: 18 in `tests/application.test.ts`. K&R Figs. 2.18/2.19 (8 DNS messages cold, both modes), the §2.2.5 access-link example (15 req/s × 1 Mbit on 15 Mbps = 1.0, 0.6 with a 40% hit rate), and each generator over 300 seeds is recomputed independently from its own id. The test caught a real bug: rounding the request rate up could push utilisation to exactly 1.0, so it now rounds down.
- Verified: lint, typecheck, full test suite, `build:pages` (134 files precached). Numeric questions on existing panels, so no new screenshots.
- Next: 2.6b Gym 6 hand-written cards.

## 2026-10-22 (16:15 IST): 2.6b Gym 6 hand-written cards
- Main was green (no lock).
- **Bank** (12 new application cards): DNS record types (sort), iterative lookup order, recursive vs iterative, DNS port 53, HTTP status classes (sort), HTTP/1.1 vs 2 vs 3 transports, idempotent methods (multi), cookies (Set-Cookie/Cookie), conditional GET and 304 (order), SMTP vs IMAP vs POP3 (sort), DHCP ports 67/68, FTP and SSH facts (multi).
- Tests: all 12 answers pinned in `tests/questions.test.ts` (443 tests in all).
- Verified: lint, typecheck, 443 tests, `build:pages` (134 files precached). Text-only cards on existing panels, so no new screenshots.
- Next: 2.6c Gym 6 concept lessons (DNS resolution, HTTP/1.1 vs 2 vs 3 timelines, DORA).

## 2026-10-22 (17:15 IST): 2.6c Gym 6 concept lessons
- Main was green (no lock). This finishes 2.6 Application layer.
- **Cards** (`content/lessons.ts`, gym 6): DNS resolution (iterative lookup, record types, caching; cold lookup 8 messages, TLD cached 6, answer cached 2, all from `dnsCost`), HTTP round trips (page + 4 objects: 10 / 4 with 4 parallel / 6 persistent / 3 pipelined from `pageLoadRtts`; HTTP/2 multiplexing and HTTP/3 over QUIC in the text), DHCP DORA and the lease (T1 4 h, T2 7 h of 8 h from `dhcpTimers`).
- **Art** (`game/art/lessons.ts`): `dnsFigure` (five coloured host columns, eight numbered query/reply arrows), `httpFigure` (one shaded brick per RTT, handshake vs request, per mode) and `doraFigure` (client/server timelines plus the lease bar). All on `/dev/sprites`. Screenshots caught missing panels, a clipped legend and badge placement.
- Tests: 4 new (447 total): figure order, DNS flow matches the solver's message count and the root/TLD/auth order, HTTP cells match `pageLoadRtts`, DORA order and timers.
- Verified: lint, typecheck, 447 tests, `build:pages` (134 files precached). Playwright at 1280×800 and iPhone 14: no console errors or horizontal overflow; reviewed figure screenshots (gym 6 lessons are badge-locked, so viewed via `/dev/sprites`).
- Next: 2.7 Security (split first: solvers/generators for hashing/crypto arithmetic, then cards, then lessons).

## 2026-10-22 (18:15 IST): 2.7a Security solvers and generators
- Main was green (no lock). Split 2.7 into 2.7a (this), 2.7b (hand-written cards) and 2.7c (lessons).
- **Solvers** (`lib/net/security.ts`): `modPow`, `modInverse`, `diffieHellman`, toy RSA (`rsaKey`/`rsaEncrypt`/`rsaDecrypt`), `symmetricKeys` n(n−1)/2 vs `asymmetricKeys` 2n, `bruteForceSeconds`, `passwordEntropy`, and the TLS 1.3 handshake order.
- **Generators** (`content/questions/securityGenerators.ts`, 5 new, gym 7's first problems): Diffie-Hellman public value/shared secret, RSA encrypt/decrypt/d, key counts, brute-force time, password entropy. New `security` topic; `GYM_TOPICS[7] = ["security"]`.
- Tests: 19 in `tests/security.test.ts` (462 total). Forouzan RSA (7, 11, 13 → d 37, 5 → 26), the 61/53/17 example (d 2753, 65 → 2790), DH p=23, g=5 (8, 19, secret 2), and each generator over 300 seeds recomputed independently from its own id.
- Verified: lint, typecheck, 462 tests, `build:pages`. Numeric questions on existing panels, so no new screenshots.
- Next: 2.7b Gym 7 hand-written cards.

## 2026-10-22 (19:15 IST): 2.7b Gym 7 hand-written cards
- Main was green (no lock).
- **Bank** (14 new security cards): TLS 1.3 handshake order, symmetric vs asymmetric (sort), why TLS goes hybrid, certificate chain validation order, which key signs a certificate, hash properties (multi), HMAC vs plain hash, firewall types (sort), VPN tunnelling, attack kinds (sort), XSS vs CSRF defences, SYN cookies, TLS 1.3 round trips (1), what HTTPS guarantees (multi).
- Tests: all 14 answers pinned in `tests/questions.test.ts` (462 tests in all).
- Verified: lint, typecheck, 462 tests, `build:pages` (134 files precached). Text-only cards on existing panels, so no new screenshots.
- Next: 2.7c Gym 7 concept lessons (TLS 1.3 handshake, certificate chain, Diffie-Hellman figures).

## 2026-10-22 (20:15 IST): 2.7c Gym 7 concept lessons
- Main was green (no lock). This finishes 2.7 Security.
- **Cards** (`content/lessons.ts`, gym 7): TLS 1.3 (one round trip to keys, encrypted after ServerHello; steps from `TLS13_HANDSHAKE`), certificate chain (leaf, intermediate, self-signed root in the trust store), Diffie-Hellman (p=23, g=5, a=6, b=15 from `diffieHellman`: 8, 19, key 2; MITM and forward secrecy in the text).
- **Art** (`game/art/lessons.ts`): `tlsFigure` (client/server timelines, six numbered arrows, green encrypted band), `certChainFigure` (three shaded certificate bricks with verify arrows), `dhFigure` (public values, secrets, the two sends, matching key bricks). On `/dev/sprites`. Screenshots caught missing micro-font glyphs (+ ^ = ,), overlapping labels and a clipped footer.
- Tests: 4 new (gym 7 lessons: figure order, TLS flow matches the solver's handshake and encryption boundary, chain links, DH numbers).
- Verified: lint, typecheck, tests, `build:pages` (134 files precached). Playwright at 1280×800 and iPhone 14: no console errors or horizontal overflow; reviewed screenshots.
- Next: 2.8 "What happens when you type a URL" end-to-end boss battle (split first).

## 2026-10-22 (21:15 IST): 2.8a/2.8b URL journey solver, generators and cards
- Main was green (no lock). Split 2.8 into 2.8a solver/generators, 2.8b cards, 2.8c lessons, 2.8d animated page; did a and b this run.
- **Solver** (`lib/net/journey.ts`): the nine-step cold HTTPS journey (caches, ARP for the gateway, DNS, TCP, TLS, HTTP, response, render), `dnsRtts` (built on `dnsCost`), `connectRtts` for TCP / TLS 1.3 / TLS 1.2 / QUIC / QUIC 0-RTT, and `journeyRtts` to the first byte of HTML. ARP is placed before the DNS query because the resolver is off-link; it is excluded from the RTT total (LAN only, cached).
- **Generators** (`content/questions/journeyGenerators.ts`): first-byte time from cache level × transport × RTT, and ordering a consecutive slice of the journey. New `journey` topic; `GYM_TOPICS[8] = ["journey"]`, so the Fetchimera gym now asks its own chapter.
- **Bank**: 13 new cards (URL parts, full order, DNS before TCP, off-link decision, gateway MAC, DNS transport, NAT, phases sort, CDN, HTTP cache, HSTS, repeat visit, render blocking).
- Tests: `tests/journey.test.ts` (cached plain HTTP = 2 RTT as in K&R, cold DNS = 4 RTT = dnsCost messages/2, TLS 1.3 cold = 7, generators recomputed from ids, deck) plus all 13 card answers pinned in `tests/questions.test.ts` (476 total).
- Verified: lint, typecheck, 476 tests, `build:pages` (134 files precached). Text-only cards on existing panels, so no new screenshots.
- Next: 2.8c Gym 8 concept lessons (journey timeline, RTT budget bars, TLS 1.2 vs 1.3 vs QUIC figures).

## 2026-10-22 (22:15 IST): 2.8c Gym 8 concept lessons
- Main was green (no lock).
- **Cards** (`content/lessons.ts`, gym 8): the nine-step URL journey (order from `URL_JOURNEY`), the round-trip budget (cold 7 / TLD cached 6 / answer cached 4 / browser cache 3 / warm QUIC 0-RTT 1, all from `journeyRtts`), TLS 1.2 vs 1.3 vs QUIC (3 / 2 / 1 / 0 setup round trips from `connectRtts`).
- **Art** (`game/art/lessons.ts`): `journeyFigure` (nine phase-coloured numbered bricks), `budgetFigure` and `connectFigure` (stacked DNS / connect / request RTT bricks). On `/dev/sprites` and the lesson deck. Screenshots caught overlapping legend labels, fixed.
- Tests: 4 new gym 8 tests (480 total), figures added to the sprite validity test.
- Verified: lint, typecheck, 480 tests, `build:pages` (134 files precached). Playwright at 1280×800 and iPhone 14 on `/dev/sprites`: no console errors or horizontal overflow; reviewed screenshots.
- Next: 2.8d animated journey page (`/url`), linked from the gym 8 lessons.

## 2026-10-22 (23:15 IST): 2.8d Animated URL journey page
- Main was green (no lock). This finishes 2.8.
- **Engine** (`game/engine/journeyTrip.ts`): each of the nine `URL_JOURNEY` steps gets a route over laptop / router / resolver / server (reply or one way, round trips added), keyed by journey ids so it cannot drift from the lesson. Round trips sum to 4 = `journeyRtts("answer", "tcp-tls13")`.
- **Page** (`/url`, `components/lessons/UrlJourney.tsx`): BACK / RESET / NEXT, a packet that hops node to node (stepped CSS transition, jumps to the end under reduced motion), lit path in the phase colour, running RTT counter, step list. Linked from the gym 8 "Typing a URL" lesson.
- Tests: 5 new in `tests/journeyTrip.test.ts` (485 total).
- Verified: lint, typecheck, 485 tests, `build:pages` (142 files precached; note the first build run after install fails with a Next.js security-advisory notice, the identical retry passes). Playwright at 1280x800 and iPhone 14 against the built export: no console errors, no horizontal overflow; reviewed screenshots (moved the description above the list so it is visible on mobile).
- Next: 2.9 Interview gauntlet (split first).

## 2026-10-22 (23:50 IST): 2.9 Interview gauntlet
- Main was green (no lock). Split 2.9 into 2.9a bank and 2.9b mock interview page; did both. This finishes section 2 (curriculum).
- **Bank** (`content/questions/interviewBank.ts`, new `interview` topic, `GYM_TOPICS[9]`): 14 cards: TCP vs UDP for voice, L4 vs L7 balancers, sticky sessions vs shared store, CDN benefits, WebSocket upgrade (+ order of a wss:// open), STUN, STUN/TURN/ICE sort, /27 hosts, broadcast of 172.16.5.200/21, bottom-up troubleshooting order, anycast, forward vs reverse proxy, 504 vs 502.
- **Engine** (`game/engine/mockInterview.ts`): seeded `interviewDeck` (warm-ups first), `timeLimit` (30/45/60 s by difficulty, +30 s for order/sort), difficulty-weighted `scorecard` with verdict bands (85/65/45).
- **Page** (`/interview`, `components/interview/MockInterview.tsx`): intro, countdown bar, existing QuestionPanel and ExplainBox, scorecard with per-difficulty tally and expandable REVISIT list; answers go into the Leitner box. Button added to the map's bottom bar.
- Tests: `tests/interview.test.ts` (subnet answers solved by `lib/net/ipv4`, gym 9 deck, deck/timing/scoring) and all 14 answers pinned in `tests/questions.test.ts`.
- Verified: lint, typecheck, tests, `build:pages` (149 files precached). Playwright at 1280x800 and iPhone 14 on the built export: played a full run on desktop to the scorecard; no console errors, no horizontal overflow; reviewed screenshots.
- Next: 3.1 Daily challenge (date-seeded) and streaks.

## 2026-10-22 (evening): 3.1 Daily challenge and streaks
- Main was green (no stale lock).
- **Engine** (`game/engine/daily.ts`): local-day key, calendar day numbers, a date-seeded 5-question deck over the whole bank and generators (same deck all day, new generator numbers each day), pure streak logic (`completeDaily`, `liveStreak`: consecutive days extend, a gap restarts, a day counts once), `normalizeDaily` for old saves.
- **Save** (`lib/save.ts`): new `daily` field with `recordDaily`; older saves load with an empty streak.
- **Page** (`/daily`, `components/daily/DailyChallenge.tsx`): untimed, explanations after each answer (misses feed the Leitner box), result screen with streak and best, replay for practice that does not change the streak. DAILY button on the map's bottom bar.
- Tests: `tests/daily.test.ts` (day arithmetic across month/year/leap, same deck per day and different next day, every daily question answerable, streak rules, normalisation); 498 total.
- Verified: lint, typecheck, 498 tests, `build:pages` (157 files precached). Playwright at 1280x800 and iPhone 14 against the built export: played a full run to the result screen, no console errors, no horizontal overflow; reviewed screenshots.
- Next: 3.2 Accessibility and performance pass on iPhone.

## 2026-10-22 (night): 3.2 Accessibility pass
- Main was green (no stale lock).
- **CSS** (`app/globals.css`): `:focus-visible` accent ring; `@media (pointer: coarse)` gives buttons, summaries and the new `.back-link` a 44 px minimum height; text-size-adjust; the reduced-motion block now also zeroes every other animation/transition/smooth scroll.
- **Components**: `PixelSprite` holds frame 0 under reduced motion; battle header is a real `<h1>` (it was the only page without one); the eight `◀` back links use `.back-link`.
- Audit: Playwright over all 13 routes on the built export at 1280x800 and iPhone 14: no console errors, no horizontal overflow, no unnamed buttons/links, no sub-40 px tap targets on iPhone (desktop mouse still has compact back links by design).
- Verified: lint, typecheck, 498 tests, `build:pages` (157 files precached). Caveat: the headless Chromium here renders the Pixi battle scene blank/partial even on the unchanged baseline (software WebGL), so battle art was not judged this run; changes are CSS/markup only.
- Next: no unchecked roadmap tasks remain; check ROADMAP.md for new sections.

## 2026-10-25: Roadmap extended (CCNA + FAANG coverage audit)
- Audited `content/` and `lib/net/` against the CCNA 200-301 blueprint and typical FAANG SDE networking loops. Theory (layers, subnetting, routing, TCP, DNS/HTTP, TLS) is solid; gaps are Cisco config/ACL/OSPF/STP-election/EtherChannel/FHRP/wireless/QoS/automation and system-design topics (load-balancing algorithms, consistent hashing, rate limiting, BBR/QUIC, Clos/VPC/Kubernetes, sockets/epoll, capture debugging).
- Added ROADMAP sections 4 (CCNA, 4.1-4.10), 5 (FAANG, 5.1-5.10) and 6 (game integration). No code changed.
- Next: 4.1 Network fundamentals II.

## 2026-10-25: 4.1 CCNA network fundamentals II
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solvers** (`lib/net/devices.ts`): straight-through vs crossover from the pin groups (PC/server/router/AP send on 1,2; switch/hub on 3,6), PoE budgets from 802.3af/at/bt per-port watts (PSE vs PD), runt/normal/giant frame classes (64 to 1518), IOS `ping` symbol parsing (success rate, timeouts, unreachables) and `traceroute` parsing (last responding hop), ping payload from the MTU (MTU - 28).
- **Content**: new `ccna` topic; 21 hand-written cards (`content/questions/ccnaBank.ts`: L2 vs L3 switch, IPS vs IDS, WLC/CAPWAP, device roles, UTP categories and length, SMF vs MMF, PoE standards, auto-MDIX, duplex mismatch, runts/giants/CRC, ping symbols, first-ping ARP dot, traceroute, refused vs timeout, UDP port unreachable) and 6 seeded generators (`ccnaGenerators.ts`: PoE budget, cable choice, frame class, ping success rate from a transcript, traceroute last hop from a transcript, ping payload). No gym uses the topic yet (6.1); the cards and generators feed top-up decks and the daily challenge.
- **UI**: multi-line prompts (transcripts) keep their line breaks (`whitespace-pre-line` on the battle message box, daily and mock-interview prompts).
- Tests: `tests/devices.test.ts` (10), `tests/ccna.test.ts` (generator answers re-solved from the text in each prompt), all 21 card answers pinned in `tests/questions.test.ts`; 518 total.
- Verified: lint, typecheck, 518 tests, `build:pages` (157 files precached; the first run after install stops on a Next.js advisory notice, the identical retry passes). Playwright at 1280x800 and iPhone 14 against the built export: no console errors, no horizontal overflow; reviewed the iPhone screenshot of a multi-line traceroute prompt and a sort question.
- Next: 4.2 Wildcard masks and ACLs.

## 2026-10-25: 4.2 Wildcard masks and ACLs
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/acl.ts`): wildcard from prefix/mask, contiguity and prefix recovery, match counts (also for odd patterns like 0.0.254.255), `parseAclLine`/`formatAclLine` for standard and extended lines (`host`, `any`, `eq/gt/lt/range`, service names), first-match `evaluateAcl` with the implicit deny, numbered-ACL ranges, placement rule.
- **Content**: 14 hand-written ACL cards (`content/questions/aclBank.ts`: wildcards, host/any, implicit deny, first match, placement, numbering, standard vs extended, one ACL per direction, outbound vs router-originated traffic, `access-class` on VTY, named ACL sequence numbers, `established`, /20 wildcard, processing order) and 4 seeded generators (`aclGenerators.ts`: wildcard for a network, addresses matched by a wildcard, permit/deny verdict of a 3-line ACL, which line decides). All still in the `ccna` topic; no gym uses it yet (6.1).
- Tests: `tests/acl.test.ts` (textbook wildcard examples, parse round-trips, evaluator cases, generator answers re-solved by re-parsing the ACL printed in each prompt) and all 14 card answers pinned in `tests/questions.test.ts`; 535 total.
- Verified: lint, typecheck, 535 tests, `build:pages` (157 files precached; first build after install stops on the Next.js advisory notice, retry passes). No UI changed, so no new screenshots; ACL prompts reuse the multi-line prompt rendering reviewed in 4.1.
- Next: 4.3 IP routing on Cisco.

## 2026-10-25: 4.3a IP routing on Cisco I
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification. 4.3 was split: 4.3a done, 4.3b (OSPF/EIGRP) is next.
- **Solver** (`lib/net/iproute.ts`): Cisco default AD table, `selectRoute` (longest prefix, then AD, then metric), `installedFor`, `floatingAd`, `show ip route` line printer/parser (codes C/L/S/S*/R/D/O/B).
- **Content**: 12 hand-written cards (`content/questions/iprouteBank.ts`: AD ordering, longest prefix over AD, floating static, route codes, local /32 routes, default route and gateway of last resort, bracket meaning, no-route behaviour, ECMP, interface-down static) and 3 seeded generators (`iprouteGenerators.ts`: which route forwards a destination from a printed table, AD winner between two protocols, floating-static AD). Still the `ccna` topic; no gym uses it yet (6.1).
- Tests: `tests/iproute.test.ts` (AD table, selection cases, floating static, generator answers re-solved by parsing the table printed in each prompt) and all 12 card answers pinned in `tests/questions.test.ts`.
- Verified: lint, typecheck, all tests, `build:pages` (157 files precached; first build stops on the Next.js advisory notice, identical retry passes). No UI changed, so no new screenshots.
- Next: 4.3b OSPF and EIGRP.

## 2026-10-26: 4.3b IP routing on Cisco II (OSPF and EIGRP)
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/ospf.ts`): OSPF cost from the reference bandwidth (truncated, minimum 1) and path cost, DR/BDR election (priority, then numeric router ID, priority 0 ineligible), router-ID selection, neighbour states and which pairs reach Full, classic EIGRP metric (256 x (10^7 / min kbps + delay/10)) with default interface bandwidth/delay.
- **Content**: 16 hand-written cards (`content/questions/ospfBank.ts`: cost formula, FastE = GigE gotcha, reference bandwidth, neighbour state order, DR election and non-pre-emption, priority 0, router ID order, 2-Way on DROTHERs, matching parameters, passive interface, 224.0.0.5, area 0, EIGRP metric inputs, feasible successor, neighbour requirements) and 3 seeded generators (`ospfGenerators.ts`: lowest-cost path, DR/BDR of a segment, EIGRP metric of a path). Still the `ccna` topic; no gym uses it yet (6.1).
- Tests: `tests/ospf.test.ts` (cost defaults, election cases, router ID, EIGRP single-link values 2816/28160 and a hand-worked T1 + FastEthernet path; generator answers re-solved from the text in each prompt) and all 16 card answers pinned in `tests/questions.test.ts`; 561 total. One card id collided with an existing `ospf-areas`, so mine is `ospf-area0`.
- Verified: lint, typecheck, 561 tests, `build:pages` (157 files precached; first build stops on the Next.js advisory notice, retry passes). No UI changed, so no new screenshots.
- Next: 4.4 Switching II.

## 2026-10-26: 4.4 CCNA switching II
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/stp.ts`): 802.1D short port costs, extended-system-ID priority (priority + VLAN), `computeStp` (lowest bridge ID root, Dijkstra root path costs, root port with neighbour-ID tie-break, designated/blocked ends per link), EtherChannel mode compatibility (LACP active/passive, PAgP desirable/auto, `on`), port-security violation outcomes.
- **Content**: 20 hand-written cards (`content/questions/switchingBank.ts`: root election, default priority 32768+VLAN, root port, STP costs, port states, PortFast, BPDU guard, RSTP, EtherChannel modes/matching/purpose, port-security modes/defaults/sticky, DHCP snooping, DAI, router-on-a-stick, native VLAN, DTP, CDP vs LLDP) and 4 seeded generators (`switchingGenerators.ts`, ids `gen-ccna-*`: root bridge from bridge IDs, blocked port on a triangle, root path cost on a 4-switch ring, whether an EtherChannel mode pair forms). `ccna` topic; no gym uses it yet (6.1).
- Tests: `tests/stp.test.ts` (costs, election, triangle and longer-but-cheaper-path cases, EtherChannel rule table, generator answers re-solved from the printed prompt) and all 20 card answers pinned in `tests/questions.test.ts`; 575 total. Caught a generator-id collision with the older `gen-stp-*` generators via the Leitner deck test, so the new ids are prefixed `gen-ccna-`.
- Verified: lint, typecheck, 575 tests, `build:pages` (157 files precached). No UI changed, so no new screenshots.
- Next: 4.5 IPv6 in depth.

## 2026-10-26: 4.5 CCNA IPv6 in depth
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/ipv6addr.ts`): address-type classification by prefix (2000::/3, fe80::/10, fc00::/7, ff00::/8, ::1, ::), modified EUI-64 from a MAC, link-local and SLAAC address building, solicited-node multicast, `/48` → `/64` subnet IDs and subnet counts. Reuses `lib/net/ipv6` for parsing and compression.
- **Content**: 16 hand-written cards (`content/questions/ipv6Bank.ts`, ids `v6-*`: GUA/link-local/ULA ranges, no broadcast, EUI-64, SLAAC, stateless vs stateful DHCPv6, NDP messages, solicited-node, DAD, SLAAC step order, `ipv6 unicast-routing`, link-local static next hops, OSPFv3, dual stack, tunnelling) and 3 seeded generators (`ipv6AddrGenerators.ts`, ids `gen-ccna-*`: link-local from MAC, address type, nth /64 of a /48). `ccna` topic; no gym uses it yet (6.1).
- Tests: `tests/ipv6addr.test.ts` (RFC 4291 EUI-64 and solicited-node examples, classification edges, subnet carving; generator answers re-solved from the printed prompt and choices checked distinct) and all 16 card answers pinned in `tests/questions.test.ts`; 587 total.
- Verified: lint, typecheck, 587 tests, `build:pages` (157 files precached; first build stops on the Next.js advisory notice, retry passes). No UI changed, so no new screenshots.
- Next: 4.6 IP services.

## 2026-10-26: 4.6 CCNA IP services
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/ipservices.ts`): NAT address terms (inside local/global, outside local/global) and dynamic-pool exhaustion, syslog severity threshold, AFxy/CS/EF DSCP values and the ToS byte, HSRP election (priority, then highest IP), pre-empt on recovery, HSRPv1/v2 and VRRP virtual MACs.
- **Content**: 27 hand-written cards (`content/questions/ipservicesBank.ts`: NAT types/terms/overload command/pool exhaustion, NTP stratum and port, DHCP relay and giaddr, DNS client, SNMP versions/ports/MIB, syslog levels and trap threshold, DSCP/CoS/EF/AF, policing vs shaping, FHRP purpose/standards/election/preempt/MACs/multicast, GLBP AVG) and 6 seeded generators (`ipservicesGenerators.ts`, ids `gen-ccna-*`: NAT term in a PAT flow, dynamic pool denied hosts, syslog filtered severity, AF DSCP, HSRP active router, HSRP virtual MAC). `ccna` topic; no gym uses it yet (6.1).
- Tests: `tests/ipservices.test.ts` (solver cases, all 27 card answers pinned, generator answers re-solved from the printed prompts, choices distinct) and the card answers also pinned in `tests/questions.test.ts`; 602 total.
- Verified: lint, typecheck, 602 tests, `build:pages` (157 files precached). No UI changed, so no new screenshots.
- Next: 4.7 Wireless and security fundamentals.

## 2026-10-26: 4.7 CCNA wireless and security fundamentals
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/wireless.ts`): 2.4 GHz channel centre frequencies (2407 + 5n, ch 14 = 2484), overlap rule (22 MHz width), max non-overlapping channels, 802.11 a/b/g/n/ac/ax table (bands, rates, Wi-Fi names) and a well-known port table (RADIUS 1812/1813, TACACS+ TCP 49, IKE 500, NAT-T 4500, CAPWAP 5246/5247, SSH, Telnet).
- **Content**: 23 hand-written cards (`content/questions/wirelessBank.ts`: 1/6/11, 5 GHz trade-offs, standards, SSID vs BSSID, autonomous vs lightweight AP, CAPWAP, WPA2/WPA3, AES-CCMP, 802.1X roles, AAA, RADIUS vs TACACS+, DoS, site-to-site vs remote-access VPN, IPsec modes/IKE phases/ESP vs AH, SSH vs Telnet, enable secret, port hardening, DHCP snooping, roaming) and 3 seeded generators (`wirelessGenerators.ts`, ids `gen-ccna-*`: non-overlapping channel, channel centre frequency, protocol port). `ccna` topic; no gym uses it yet (6.1).
- Tests: `tests/wireless.test.ts` (solver cases, all card answers pinned, generator answers re-solved from the printed prompts) and the answers also pinned in `tests/questions.test.ts`; 611 total.
- Verified: lint, typecheck, 611 tests, `build:pages` (157 files precached; the build intermittently stops on the Next.js advisory notice, retry passes). No UI changed, so no new screenshots.
- Next: 4.8 Automation and programmability.

## 2026-10-26: 4.8 CCNA automation and programmability
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/automation.ts`): HTTP verb table (CRUD mapping, safe, idempotent), JSON path reader and `countWhere`, device function → plane (data/control/management) table, and the Ansible/Puppet/Chef/Terraform agent/pull/language table.
- **Content**: 24 hand-written cards (`content/questions/automationBank.ts`, ids `auto-*`: planes, SDN, northbound vs southbound, underlay/overlay, DNA Center, REST verbs, idempotency, 401/404, JSON/YAML/XML, NETCONF (SSH 830), RESTCONF, YANG, Ansible vs Puppet/Chef, Terraform, declarative vs imperative, drift, reading a JSON path and a config diff) and 4 seeded generators (`automationGenerators.ts`, ids `gen-ccna-*`: IP of interface[n] in a RESTCONF JSON reply, count enabled interfaces in a JSON reply, HTTP verb for a CRUD action, plane of a device function). `ccna` topic; no gym uses it yet (6.1).
- Tests: `tests/automation.test.ts` (solver cases, all 24 card answers pinned, generators re-solved by parsing the JSON printed in each prompt) and the answers also pinned in `tests/questions.test.ts`; 623 total.
- Verified: lint, typecheck, 623 tests, `build:pages` (157 files precached; first build stopped on the Next.js advisory notice, retry passes). No UI changed, so no new screenshots.
- Next: 4.9 CCNA lab-style questions (`/lab`).

## 2026-10-27: 4.9 CCNA lab-style questions (`/lab`)
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Page** `/lab` (`components/lab/LabSession.tsx`): one scenario at a time, with monospace IOS config / `show` exhibits above a multiple-choice question (reuses `QuestionPanel`/`ExplainBox`), a score screen, and answers recorded in the Leitner box. Linked from the world map ("CONFIG LAB").
- **Scenarios** (`content/lab/scenarios.ts`, 15 seeded builders): STP root and blocked port, trunk allowed-VLAN list, port-security violation, EtherChannel modes, ACL verdict/forwarding/kind-and-placement, longest-prefix next hop, installed route by AD, OSPF DR election, OSPF path cost, failing ping (host settings), DHCP pool size, IPv6 link-local from MAC. Exhibits and answers are built from the same structured data and solved by the existing `lib/net` solvers; new checkers in `lib/net/lab.ts` (`diagnoseHost`, `parseVlanList`, `etherChannelOutcome`).
- Tests: `tests/lab.test.ts` (checkers; every builder over 60 seeds yields 4 distinct choices and a gradable answer; ACL, next-hop, STP root, OSPF cost and DHCP scenarios re-solved by parsing the printed exhibit text); 634+ total.
- Fix found by the screenshots: long answer text (IPv6 addresses) overflowed the move buttons on iPhone; `MoveMenu` buttons now wrap (`min-w-0`, `overflow-wrap:anywhere`).
- Verified: lint, typecheck, tests, `build:pages` (165 files precached); Playwright played all 15 scenarios at 1280x900 and iPhone 14 with no console errors and no horizontal overflow; screenshots reviewed.
- Next: 4.10 CCNA mock exam.

## 2026-10-27: 4.10 CCNA mock exam (`/ccna`)
- Main was green (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Engine** (`game/engine/ccnaExam.ts`): every `ccna` card and generator is filed into one of the six 200-301 domains by id (`domainOf`); `examDeck(seed)` deals 40 questions 8/8/10/4/6/4 (20/20/25/10/15/10%, largest-remainder `allocate`) without repeats, mixing cards and seeded generators; `examScorecard` is domain-weighted (READY ≥ 82, CLOSE ≥ 65, else KEEP STUDYING; the real pass mark is unpublished, so this is a study target) with per-domain scores, weakest domain and missed list.
- **Page** `/ccna` (`components/ccna/CcnaExam.tsx`): one 60-minute clock for the whole exam, no feedback until the end, per-domain bars, expandable REVISIT list with explanations; answers and timed-out questions feed the Leitner box. Linked from the world map ("CCNA EXAM").
- Tests: `tests/ccnaExam.test.ts` (blueprint weights, every ccna item has a domain, deep pools, seeded unique decks in proportion with gradable answers, scorecard weighting); 643 total.
- Verified: lint, typecheck, 643 tests, `build:pages` (171 files precached); Playwright completed a full 40-question exam at 1280x900 and iPhone 14 with no console errors and no horizontal overflow; screenshots reviewed.
- Next: 5.1 Load balancing and traffic management.

## 2026-10-27: 5.1 Load balancing and traffic management
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/loadbalance.ts`): round robin, smooth weighted round robin (nginx algorithm), least and weighted-least connections, power of two choices, octet-sum IP hash, `mod N` remapping count, and a consistent-hash ring (FNV-1a plus murmur3 finaliser, virtual nodes, `ringLookup`, `ringMoved`, `ringLoad`).
- **Content**: 21 hand-written `interview`-topic cards (`content/questions/loadBalanceBank.ts`, ids `lb-*`: algorithm trade-offs, mod-N vs consistent hashing, vnodes, health checks and their depth, draining, L4 vs L7, DSR, X-Forwarded-For, sticky sessions, GeoDNS/anycast, balancer HA, safe retries, slow start) and 5 seeded generators (`loadBalanceGenerators.ts`, ids `gen-sde-*`: WRR share per cycle, least-connections pick, IP hash backend, keys moved by mod N, ring vs mod N). They join gym 9's pool via the `interview` topic.
- Tests: `tests/loadbalance.test.ts` (nginx 5/1/1 sequence, FNV-1a vectors, ring moves only to the new node at about 1/(N+1), vnodes improve balance, generators re-solved from printed prompts) plus all card answers pinned in `tests/questions.test.ts`; 657 total.
- Verified: lint, typecheck, 657 tests, `build:pages` (171 files precached; first build hit the known advisory stop, retry passed). No UI changed, so no screenshots.
- Next: 5.2 Rate limiting and resilience.

## 2026-10-27: 5.2 Rate limiting and resilience
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/ratelimit.ts`): token bucket, leaky-bucket meter, fixed window, sliding log and sliding-window counter (integer arithmetic) each deciding allow/deny for a request trace; backoff ceiling and total wait, retry amplification (attempts^layers), and a circuit-breaker state machine (closed / open / half-open, cooldown, probe).
- **Content**: 22 hand-written `interview`-topic cards (`content/questions/rateLimitBank.ts`, ids `rl-*`: 429 and Retry-After, bucket size vs refill rate, token vs leaky, fixed-window boundary flaw, sliding log vs counter, distributed limiting, limit keys, fail open/closed, what to retry, backoff and jitter, cache stampede, retry amplification, timeouts, breaker states, idempotency keys, backpressure, load shedding, bulkheads) and 5 seeded generators (`rateLimitGenerators.ts`, ids `gen-sde-*`: token-bucket allowed count, fixed-window allowed count on a boundary burst, backoff total wait, breaker calls reaching the backend, worst-case retry amplification). They join gym 9's pool via the `interview` topic.
- Tests: `tests/ratelimit.test.ts` (solver cases incl. boundary burst, nginx-style traces, breaker reopen; generators re-solved from printed prompts) plus all card answers pinned in `tests/questions.test.ts`; 669 total.
- Verified: lint, typecheck, 669 tests, `build:pages` (171 files precached; first build hit the known advisory stop, retry passed). No UI changed, so no screenshots.
- Next: 5.3 Modern transport and performance.

## 2026-10-27: 5.3 Modern transport and performance
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/perf.ts`): Mathis throughput bound, window-limited throughput, bandwidth-delay product, smallest window-scale shift for a pipe, slow-start rounds from an initial window, TIME_WAIT / ephemeral-port connection-rate limit, bufferbloat queueing delay, and round trips to first byte for TCP+TLS1.2, TCP+TLS1.3, TLS1.3 0-RTT, QUIC and QUIC 0-RTT.
- **Content**: 21 hand-written `interview`-topic cards (`content/questions/perfBank.ts`, ids `tp-*`: CUBIC vs BBR, SACK, window scaling, IW10, TIME_WAIT and port exhaustion, SO_REUSEADDR vs SO_REUSEPORT, Nagle plus delayed ACK, keepalive, bufferbloat, QUIC over UDP, HoL blocking, connection migration, 0-RTT replay, HTTP/2 multiplexing, push removal, HTTP/3, TLS resumption, OCSP stapling, Mathis, BDP) and 6 seeded generators (`perfGenerators.ts`, ids `gen-sde-*`: Mathis Mbit/s, window-scale shift, slow-start RTTs, TIME_WAIT conn/s, bufferbloat ms, time to first byte). They join gym 9's pool via the `interview` topic.
- Tests: `tests/perf.test.ts` (Mathis scaling, 64 KB/100 ms cap, 1 Gbit/s x 80 ms = 10 MB, window-scale boundaries, Linux 470 conn/s, generators re-solved from printed prompts) plus all card answers pinned in `tests/questions.test.ts`; 681 total.
- Verified: lint, typecheck, 681 tests, `build:pages` (171 files precached; first build hit the known advisory stop, retry passed). No UI changed, so no screenshots.
- Note: file names use `perf*` because `transport*` already exists for chapter 2.5.
- Next: 5.4 Real-time and API protocols.

## 2026-10-27: 5.4 Real-time and API protocols
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/realtime.ts`): RFC 3550 interarrival jitter (J += (|D| − J)/16), RTP loss from sequence numbers and the RTCP 8-bit fraction lost, jitter-buffer size (max − min transit), VoIP packetisation bandwidth with RTP/UDP/IPv4 headers (G.711 at 20 ms = 80 kbit/s), polling and long-polling request rates and mean staleness.
- **Content**: 22 hand-written `interview`-topic cards (`content/questions/realtimeBank.ts`, ids `rt-*`: short vs long polling, SSE vs WebSockets, the WebSocket upgrade, scaling stateful sockets, WebRTC/ICE/STUN/TURN, UDP for games and calls, jitter and buffers, RTP fields, RTCP, gRPC on HTTP/2 + protobuf, its four call shapes, L4 balancing of gRPC, REST vs GraphQL, GraphQL caching, pub/sub vs queues, at-least-once delivery, polling cost, heartbeats, HLS/DASH vs RTP) and 6 seeded generators (`realtimeGenerators.ts`, ids `gen-sde-*`: RTP jitter, packets lost, jitter buffer, VoIP kbit/s, polling req/s, long-poll req/s). They join gym 9's pool via the `interview` topic.
- Tests: `tests/realtime.test.ts` (RFC 3550 hand-computed cases, G.711/G.729 bandwidth, generators re-solved from printed prompts) plus all card answers pinned in `tests/questions.test.ts`; 691 total.
- Verified: lint, typecheck, 691 tests, `build:pages` (171 files precached). No UI changed, so no screenshots.
- Next: 5.5 Datacenter and cloud networking.

## 2026-10-27: 5.5 Datacenter and cloud networking
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/datacenter.ts`): oversubscription ratio, two-tier leaf-spine sizing, k-ary fat-tree hosts/switches (Al-Fares), VXLAN overhead (+50 B; 1500 → 1550 underlay MTU), cloud VPC usable IPs (5 reserved), Kubernetes pod-CIDR node counts and per-node pod IPs, NAT source-port flow limit.
- **Content**: 22 hand-written `interview`-topic cards (`content/questions/dcBank.ts`, ids `dc-*`: leaf-spine vs 3-tier, ECMP and elephant flows, oversubscription, VXLAN/MTU/source-port entropy, security groups vs NACLs, public subnets, NAT gateway, non-transitive peering, pod network model, Services, kube-proxy, Ingress, service mesh, mTLS, service discovery, DNS TTL, anycast) and 6 seeded generators (`dcGenerators.ts`, ids `gen-sde-*`: oversubscription, leaf-spine servers, fat-tree hosts, VXLAN underlay MTU, VPC usable IPs, pod CIDR nodes). They join gym 9's pool via the `interview` topic.
- Tests: `tests/datacenter.test.ts` (3:1 example, fat-tree k=4/k=48, VXLAN 1550, generators re-solved from printed prompts) plus all card answers pinned in `tests/questions.test.ts`; 701 total.
- Verified: lint, typecheck, 701 tests, `build:pages` (171 files precached; first build hit the known advisory stop, retry passed). No UI changed, so no screenshots.
- Next: 5.6 Sockets and OS networking.

## 2026-10-27: 5.6 Sockets and OS networking
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/sockets.ts`): server/client socket call orders, accept queue size = min(backlog, somaxconn), fd-limited connection count, thread-per-connection stack memory (C10K), single event-loop request rate.
- **Content**: 21 hand-written `interview`-topic cards plus 2 order-the-calls questions (`content/questions/socketBank.ts`, ids `sock-*`: server and client call order, accept() semantics, why clients skip bind(), listen backlog, full accept queue, SYN queue and SYN cookies, blocking vs non-blocking, C10K, select/poll vs epoll, level vs edge triggered, thread-per-connection cost, blocking the event loop, fd limits, 4-tuple vs 65,535 ports, sendfile zero-copy, SO_REUSEADDR vs SO_REUSEPORT, TCP stream framing, recv()==0, SIGPIPE) and 4 seeded generators (`socketGenerators.ts`, ids `gen-sde-*`: effective backlog, fd-limited connections, thread stack MiB, event-loop req/s). They join gym 9's pool via the `interview` topic.
- Tests: `tests/sockets.test.ts` (call order, clamping, C10K stack arithmetic, order questions grade only the right sequence, generators re-solved from printed prompts) plus all card answers pinned in `tests/questions.test.ts`; 709 total.
- Verified: lint, typecheck, 709 tests, `build:pages` (171 files precached; first build hit the known advisory stop, retry passed). No UI changed, so no screenshots.
- Next: 5.7 Web security for SDE.

## 2026-10-27: 5.7 Web security for SDE
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/websec.ts`): same-origin (scheme/host/port, default ports), SameSite Strict/Lax/None cookie delivery, CORS simple-vs-preflight rules, DNS spoofing search space (16-bit ID x source ports), reflection amplification, HSTS max-age (preload minimum 31,536,000 s).
- **Content**: 24 hand-written `interview`-topic cards (`content/questions/webSecBank.ts`, ids `websec-*`: HttpOnly/Secure/SameSite, SOP, CORS and preflight, wildcard + credentials, CSRF vs XSS defences, CSP, OAuth code+PKCE, OIDC, state, JWT alg and revocation pitfalls, certificate validation, mTLS, HSTS, SYN floods, amplification, DNS poisoning, DNSSEC) and 6 seeded generators (`webSecGenerators.ts`, ids `gen-sde-*`: same-origin, SameSite sent, preflight, DNS spoof space, amplified Mbit/s, HSTS seconds). They join gym 9's pool via the `interview` topic.
- Tests: `tests/websec.test.ts` (MDN same-origin table, SameSite and CORS truth tables, generators re-solved from printed prompts) plus all card answers pinned in `tests/questions.test.ts`; 716 total.
- Verified: lint, typecheck, 716 tests, `build:pages` (171 files precached; first build hit the known advisory stop, retry passed). No UI changed, so no screenshots.
- Next: 5.8 Debugging with captures and tools.

## 2026-10-27: 5.8a Debugging with captures and tools (cards, solvers, generators)
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- Split 5.8: this run did the content and solvers; the interactive capture-reading page is the new 5.8b.
- **Solver** (`lib/net/debug.ts`): curl timing phases (time to first byte, total, dominant phase), traceroute biggest-jump hop, mtr loss reading (ICMP rate limiting vs real loss), MSS from MTU, path MTU, PMTUD outcome (fits / adapts / black hole), `ss` Recv-Q/Send-Q diagnosis, retransmit rate, the 3-dup-ACK fast-retransmit threshold.
- **Content**: 25 hand-written `interview`-topic cards (`content/questions/debugBank.ts`, ids `dbg-*`: SYN with no reply vs RST, zero window, dup ACKs and fast retransmit vs RTO, curl -v and --resolve, dig TTL/+trace/NXDOMAIN vs NODATA, ss queues on ESTABLISHED and LISTEN, TIME_WAIT, CLOSE_WAIT, traceroute stars and RTT jumps, mtr loss, TTL mechanics, PMTUD black holes, MSS clamping, latency budget, tcpdump filters, Nagle plus delayed ACK) and 6 seeded generators (`debugGenerators.ts`, ids `gen-sde-*`: dominant phase, curl TTFB, traceroute jump hop, MSS, PMTUD outcome, ss bottleneck). They join gym 9's pool via the `interview` topic.
- Tests: `tests/debug.test.ts` (solver cases, generators re-solved from printed prompts) plus all card answers pinned in `tests/questions.test.ts`; 723 total.
- Verified: lint, typecheck, 723 tests, `build:pages` (171 files precached; first build hit the known advisory stop, retry passed). No UI changed, so no screenshots.
- Next: 5.8b Capture-reading page.

## 2026-10-27: 5.8b Capture-reading page
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/capture.ts`): a TCP trace model, a compact tcpdump-style formatter, seeded trace builders for eight cases (healthy, SYN timeout, refused, missing final ACK, zero window, mid-stream RST, RTO tail loss, fast retransmit) and `diagnose()`, which reads the packets alone (duplicate ACK counting, resend delay, key packet number).
- **Page** `/captures` (linked from the map as CAPTURES): ten seeded traces per run (all eight diagnoses plus two numeric: which packet number, resend delay in ms, SYN count), graded by code, feeding the Leitner box. Content in `content/captures/scenarios.ts`, UI in `components/captures/CaptureSession.tsx`.
- Tests: `tests/capture.test.ts` (hand-written traces, the analyser must find the injected fault for 80 seeds per kind, determinism, fast-retransmit under 200 ms vs RTO at least 200 ms, every scenario answer grades correct); 734 total.
- Verified: lint, typecheck, 734 tests, `build:pages` (178 files precached; first build hit the known advisory stop, retry passed). Playwright at desktop and iPhone 14: no console errors, no horizontal overflow; trace lines were clipped at first, fixed by a compact line format (C/S named in the header) and a smaller mono size on narrow screens.
- Next: 5.9 System-design networking drills.

## 2026-10-27: 5.9 System-design networking drills
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Solver** (`lib/net/sysdesign.ts`): average and peak QPS, bandwidth in Mbit/s, fleet size, Little's law concurrency, CDN origin load from hit ratio, monthly egress cost, replicated storage, and the latency-numbers ladder.
- **Content**: 10 hand-written `interview`-topic cards (`content/questions/sysdesignBank.ts`, ids `sd-*`): URL-shortener edge, video delivery (HLS/DASH + CDN), global chat (WebSocket + fan-out), API gateway, L4 vs L7, anycast, plus sorting cards (edge/app/data tier, scales reads vs writes, stateless vs stateful, transport per workload) and a latency-ladder ordering card. 6 seeded generators (`sysdesignGenerators.ts`, ids `gen-sde-*`: peak QPS, bandwidth, fleet size, Little's law, CDN origin QPS, egress bill). They join gym 9's pool via the `interview` topic.
- Tests: `tests/sysdesign.test.ts` (solver cases, generators re-solved from printed prompts for 80 seeds, ladder order) plus all card answers pinned in `tests/questions.test.ts`; 741 total.
- Verified: lint, typecheck, 741 tests, `build:pages` (178 files precached; first build hit the known advisory stop, retry passed). No UI changed, so no screenshots.
- Next: 5.10 FAANG mock loop.

## 2026-10-27: 5.10 FAANG mock loop
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Engine** (`game/engine/faangLoop.ts`): seeded three-round loop (6 rapid-fire concepts from the nine gyms, 4 debugging, 4 system design; about a third generated) and `loopCard()`: per-round scorecards and a STRONG HIRE / HIRE / LEAN NO HIRE / NO HIRE verdict, where any round under 40% caps the verdict at LEAN NO HIRE.
- **Page** `/loop` (linked from the map as FAANG LOOP): `MockInterview` now takes an `InterviewMode`, so the loop reuses the timer, review and scorecard UI with round headings and a per-round breakdown. `/interview` now draws from the gauntlet plus the sockets, web security, debugging, system design, load balancing, rate limiting, realtime and performance banks (`MOCK_POOL`).
- Tests: `tests/faangLoop.test.ts` (deck uniqueness and answerability across seeds, round pools, boundaries, verdict cap, pool ids); 747 total.
- Verified: lint, typecheck, tests, `build:pages` (185 files precached; first build hit the known advisory stop, retry passed). Playwright desktop and iPhone 14: question and scorecard screens checked, no console errors, no horizontal overflow.
- Next: 6.1 Extend the world (first Cisco Cove gym boss).

## 2026-10-27: 6.1a Extend the world: data model
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- 6.1 is too big for one run (two region maps, seven 96x96 bosses), so it is split in `ROADMAP.md` into 6.1a-i.
- **Data** (`content/regions.ts`): Cisco Cove (gyms 10-13: Trunk Reef/Spantoise, Static Strand/Areadon, Service Shoal/Nattopus, Shield Haven/Aclaw) and Scale Citadel (gyms 14-16: Balancer Bluff/Hashorn, Fabric Fort/Spineback, Offer Spire/Loopwarden), with /24 towns 10.0.10-16.0, /30 routes r12-r18 from 10.255.0.44, per-region map positions and a one-line design brief per leader. Deliberately not merged into `TOWNS` yet (no region maps, so the live map and its 9-gym tests are untouched).
- **Badges**: 9x9 emblems for gyms 10-16 added to `game/art/world/badges.ts` (verified every emblem is 9x9; not yet visible in-game).
- Tests: `tests/regions.test.ts` (numbering, uniqueness, non-overlapping subnets and /30s, unlock chain from the Backbone Summit, positions).
- Verified: see run summary (lint, typecheck, tests, build:pages). No visible UI change, so no screenshots.
- Next: 6.1b Region maps.

## 2026-10-27: 6.1b Region maps
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **World** (`content/world.ts`): `TOWNS`/`ROUTES` now hold all 16 gyms and 18 routes (`MAINLAND_TOWNS`/`MAINLAND_ROUTES` keep the first nine), plus `regionOf`, `regionTowns`, `regionRoutes`, `ferries()` (Routes 12 and 16 join regions) and `REGIONS`.
- **Painting** (`game/art/world/overworld.ts`): `overworld(region)` paints and caches one map per region from a per-region style (bays, high-ground ridge, noise seed). The mainland is unchanged (same seeds; road seeds are the route's index in the full list). Cisco Cove is a low wooded coast; Scale Citadel has a snowy northern range. `mapFrame(tick, badges, region)` animates each map; `journey()` stays on one region's roads.
- **Map UI**: a MAINLAND / CISCO COVE / SCALE CITADEL tab switcher, opening on the courier's region. Picking an open town in another region is a ferry crossing (instant, "FERRY TO"). The badge case and counters now read "of 16". Gyms 10-16 show "the gym doors open soon" until their bosses are drawn.
- **Decks**: `GYM_TOPICS` 10-13 use `ccna` and 14-16 use `interview`.
- Tests: 9-gym tests now use the mainland lists, and gym and unlock tests cover all 16. New region-map tests: town and route split, distinct maps with towns on dry land, roads under the courier, no walking across ferries, packets only on a region's open roads. 757 total.
- Verified: lint, typecheck, 757 tests, `build:pages` (185 files precached). Playwright at desktop and iPhone 14 on all three maps plus a ferry crossing: no console errors and no horizontal overflow.
- Next: 6.1c Spantoise boss art (gym 10).

## 2026-10-27: 6.1c Boss gym 10 Spantoise
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Art** (`game/art/creatures/spantoise.ts`): 96x96 shaded sea-tortoise with a gold root-bridge crown. Its shell is a spanning tree of seven switch plates: cyan links forward, two dashed red links are blocked. Idle (4 frames) is a BPDU spreading from the root (root, children, leaves, converged); attack lights every link and turns the blocked ones solid; hurt and faint go dark; front and back sprites. Exports `PLATES`, `BLOCKED`, `depth`, `litPlates`. Wired into `BOSS_ART`, the sprite viewer, types (Link) and `regions.ts` (`bossSprite: "spantoise"`, so gym 10 is open and appears in the Packetdex as No. 016).
- Tests: tree shape (seven plates, six tree links, one root), blocked links are never tree links, idle lights one hop deeper per frame, faint is dark, plus the shared creature and boss checks (outline, palette, 96x96, anchored); 765 total.
- Verified: lint, typecheck, 765 tests, `build:pages` (185 files precached; first builds hit the known advisory stop, retry passed). Sprite viewer checked at desktop and iPhone 14 (no console errors, no overflow); the head was first hidden behind the shell, fixed by drawing it after the shell. The Pixi stage stayed blank in headless Chromium for gym 9 as well as 10 with my seeded save, so the in-battle look was not confirmed by screenshot.
- Next: 6.1d Boss gym 11 Areadon.

## 2026-10-27: 6.1d Boss gym 11 Areadon
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Art** (`game/art/creatures/areadon.ts`): 96x96 shaded armoured reef drake. A gold ring on its chest is OSPF Area 0 (the backbone); a ring on each flipper is Area 1 and Area 2, joined to the backbone by ABR links labelled with their cost in a 3x5 pixel digit font (10 Mbps = 10, 100 Mbps = 1). Idle (4 frames) is link-state flooding: backbone, Area 1, Area 2, then the costs. Attack lights everything; hurt and faint go dark; front and back sprites. Exports `ospfCost`, `RINGS`, `LINK_MBPS`, `litAreas`, `digitRows`. Wired into `BOSS_ART`, the sprite viewer, types (Network) and `regions.ts` (`bossSprite: "areadon"`; gym 11 is open and Areadon joins the Packetdex).
- Tests: `ospfCost` (100/10 = 10, 100 Mbps = 1, faster than reference = 1, T1 = 64, reference raised to 10 Gbps), ring/area structure, flooding order in the idle frames, digit font, plus the shared creature and boss checks; 774 total.
- Verified: lint, typecheck, 774 tests, `build:pages` (185 files precached; first build hit the known advisory stop, retry passed). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. The flippers were reshaped from round to fin-like after the first screenshot.
- Next: 6.1e Boss gym 12 Nattopus.

## 2026-10-27: 6.1e Boss gym 12 Nattopus
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Art** (`game/art/creatures/nattopus.ts`): 96x96 shaded coral octopus. Each of its four arms carries a 7x7 tag plate: amber "L" is an inside local (private) address, cyan "G" the translated inside global one. Idle (4 frames) translates the arms one after another; attack flips all four at once; hurt and faint go dark; front and back sprites. Exports `NAT_TABLE` (four RFC 1918 hosts sharing one public address, told apart by port, i.e. PAT, built with `natEntry`), `TAG_POS`, `tagRows`, `translatedArms`. Wired into `BOSS_ART`, the sprite viewer, types (Network + Transport) and `regions.ts` (`bossSprite: "nattopus"`; gym 12 is open, Nattopus joins the Packetdex).
- Tests: locals private and globals public, one shared global with distinct ports, arm-by-arm translation, tag plate shape, idle cyan count rising per frame, none when hurt or fainted, plus the shared creature and boss checks; 783 total.
- Verified: lint, typecheck, 783 tests, `build:pages` (185 files precached; first build hit the known advisory stop, retry passed). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. The eye was enlarged after the first screenshot.
- Next: 6.1f Boss gym 13 Aclaw.

## 2026-10-27: 6.1f Boss gym 13 Aclaw
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Art** (`game/art/creatures/aclaw.ts`): 96x96 shaded rose-armoured gatekeeper crab. Left claw wears a red X (deny), right claw a green tick (permit). The shell is a four-lamp access list (three written lines plus a dashed implicit deny). Idle (4 frames) sends a probe down the list via `evaluateAcl` (permit, deny, permit, implicit deny): the first match lights its lamp with arrows and the matching claw glows. Attack lights everything; hurt and faint go dark; front and back sprites. Exports `ACL_LINES`, `PROBES`, `probeResult`, `lampBar`, `clawBadge`. Wired into `BOSS_ART`, the sprite viewer, types (Security + Network) and `regions.ts` (`bossSprite: "aclaw"`; gym 13 is open, Aclaw joins the Packetdex).
- Tests: probes resolve first-match-wins with the implicit deny fallthrough, lamp/badge shapes, matching claw lit per idle frame, dark when hurt or fainted, plus shared creature and boss checks; 791 total.
- Verified: lint, typecheck, 791 tests, `build:pages` (185 files precached). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. Claws were pulled inward after the outline test caught clipping at the frame edge.
- Next: 6.1g Boss gym 14 Hashorn.

## 2026-10-27: 6.1g Boss gym 14 Hashorn
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Art** (`game/art/creatures/hashorn.ts`): 96x96 shaded lavender-fleeced ram whose horn is a consistent-hash ring. Three servers (amber, cyan, pink) own three virtual-node beads each, placed on the ring by the real `ringHash` and `buildRing` from `lib/net/loadbalance`. Idle (4 frames) drops a request key on the ring at its hash position and lights the first bead clockwise at or after it (wrapping); attack flares every bead; hurt and faint go dark; front and back sprites. Exports `NODES`, `VNODES`, `RING`, `KEYS`, `ownerOf`, `ownerBead`, `keyPos`, `angleOf`, `beadRows`. Wired into `BOSS_ART`, the sprite viewer, types (Transport + Application) and `regions.ts` (`bossSprite: "hashorn"`; gym 14 is open, Hashorn joins the Packetdex).
- Server names ("d", "web2", "edge-1") were picked by a search so no two beads sit closer than ~6px; keys ("user-17", "feed-2", "video-5", "cart-3") land on distinct beads and all three servers.
- Tests: ring shape, each key's bead is the clockwise successor (incl. wraparound) and matches `ringLookup`, keys cover all servers, bead shapes, idle/attack/hurt/faint lighting, plus shared creature and boss checks (palette trimmed to 26 colours); 801 total.
- Verified: lint, typecheck, 801 tests, `build:pages` (182 files precached; first builds hit the known advisory stop, retry passed). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. The ring first sat on the back like a saddle ornament; moved to the brow with a horn root after the first screenshot.
- Next: 6.1h Boss gym 15 Spineback.

## 2026-10-27: 6.1h Boss gym 15 Spineback
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Art** (`game/art/creatures/spineback.ts`): 96x96 shaded slate armoured lizard with a leaf-spine (Clos) fabric across its back: four leaf plates on the ridge, two violet spine sails above, all 8 leaf-spine links drawn. Idle (4 frames) sends a flow leaf to leaf; ECMP (`ecmpSpine`, a hash of the flow mod the number of spines) picks the spine, and the chosen path lights amber with the packet dot on the source leaf. Attack lights the whole fabric; hurt and faint go dark; front and back sprites. Exports `FABRIC` (from `leafSpine`), `FLOWS`, `ecmpSpine`, `leafHops`, `linkPixels`, `plateRows`. Wired into `BOSS_ART`, the sprite viewer, types (Network + Link) and `regions.ts` (`bossSprite: "spineback"`; gym 15 is open, Spineback joins the Packetdex).
- Tests: fabric sizing matches `leafSpine` (4 leaves, 2 spines, 8 links, 2 hops, 2 paths), every link drawn between its leaf and spine, ECMP deterministic and the idle flows use both spines, plate shapes, idle/attack/hurt/faint lighting, plus shared creature and boss checks; 811 total.
- Verified: lint, typecheck, 811 tests, `build:pages` (182 files precached; first build hit the known advisory stop, retry passed). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. Dim links and belly were adjusted after the first screenshot; the tail was pulled inward after the outline test caught edge clipping.
- Next: 6.1i Boss gym 16 Loopwarden.

## 2026-10-27: 6.1i Boss gym 16 Loopwarden
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Art** (`game/art/creatures/loopwarden.ts`): 96x96 shaded sphinx-owl: lion body, folded indigo wings, ear tufts, round-eyed owl face. A scorecard plaque on its flank has one bar per mock-loop round (rapid, debug, design), red under `ROUND_BAR`; a brass scale in its talons tips toward HIRE or NO HIRE by the real verdict. Idle (4 frames) shows four different loops (strong, red-flag capped, weak, strong) and weighs each; attack lights everything; hurt and faint go dark; front and back sprites. Exports `LOOPS`, `verdictFor`, `scaleTilt`, `barHeight`, `barColour`, `plaqueRows`. Wired into `BOSS_ART`, the sprite viewer, types (Application + Transport) and `regions.ts` (`bossSprite: "loopwarden"`; gym 16 is open, Loopwarden joins the Packetdex).
- Refactor: `loopVerdict(percent, redFlags)` split out of `loopCard` in `game/engine/faangLoop.ts` so the art uses the same rules.
- Tests: verdicts (strong/hire/lean/no hire, red-flag cap), round weights, tilt order, bar shape and colour, plaque reveal, idle/attack/hurt/faint lighting, plus shared creature and boss checks; 823 total.
- Verified: lint, typecheck, 823 tests, `build:pages` (184 files precached). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. Head and eye were enlarged after the first screenshot; the tail and scale were pulled inward after the outline test caught edge clipping.
- Next: 6.2 Lesson cards and figures for the new chapters (first: ACL matching).

## 2026-10-28: 6.2a Lesson card: ACL matching (gym 13)
- Main was green locally (no stale lock). The Actions quota note applies (before 2026-11-01), so CI and the Pages deploy were not checked; relied on local verification.
- **Content** (`content/lessons.ts`): `LESSONS[13]` gets its first card, "Access lists: first match wins": top-down first match, implicit deny, standard vs extended number ranges, wildcard masks, `ip access-group` and the placement rule. The worked example's three probes are graded by `evaluateAcl`/`parseAclLine` from `lib/net/acl`, not typed by hand. New `Figure` kind `"acl"`.
- **Art** (`game/art/lessons.ts`): `aclFigure()` draws the three lines and the implicit deny as a table, plus three probes with their verdicts. Probe letters sit beside the lines they reach (bright where they stop, dim where a later line would also match). Wired into `LessonDeck` and `/dev/sprites`.
- Tests (`tests/lessons.test.ts`): card exists; probes stop at line 1 (deny), line 2 (permit) and the implicit deny; swapping lines 1 and 2 flips probe A to permit; the figure joins the shared sprite checks; 826 total.
- Verified: lint, typecheck, 826 tests, `build:pages` (183 files precached; first builds hit the known advisory stop, retry passed). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. Header and column collisions were fixed after the first screenshot.
- Known gaps: the figure shows prefixes (10.1.1.0/24) rather than wildcard masks; the card text explains the wildcard.
- Next: 6.2b STP root election card (gym 10).

## 2026-11-02: 6.2b Lesson card: STP root election (gym 10)
- Main was green locally (no stale lock). Actions quota note ended 2026-11-01, but this session could not reach the Actions API, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content** (`content/lessons.ts`): `LESSONS[10]` gets its first card, "Spanning tree: one root, no loops": why loops hurt (no TTL), lowest bridge ID wins (priority + VLAN, then MAC), root port by lowest path cost (100 Mbps = 19, 1 Gbps = 4, 802.1D short costs), designated vs blocked ports, and reconvergence time. The worked example's numbers (root, SW4's two paths 38 vs 23, blocked end) come from `computeStp`, not typed by hand. New `Figure` kind `"stp"`.
- **Art** (`game/art/lessons.ts`): `stpFigure()` draws a ring of four switches with default priorities; root in amber, link costs, R/D/X port markers coloured by role, the blocked link dashed. Roles are computed by `computeStp`. Wired into `LessonDeck` and `/dev/sprites`.
- Tests (`tests/lessons.test.ts`): card exists; root is SW2 (lowest MAC at equal priority); path costs 0/19/19/23; SW4 root port toward SW3 and blocked toward SW1; exactly links - (switches - 1) = 1 blocked port; the example text matches the solver; figure joins the shared sprite checks. 827 total.
- Verified: lint, typecheck, 827 tests, `build:pages` (185 files precached; the known advisory stop hit first, retry passed). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. Markers collided with cost labels and the box text touched the edges on the first two screenshots; fixed.
- Known gaps: the figure has no tie-break example (equal-cost paths go to the lower neighbour bridge ID; explained in the card text only).
- Next: 6.2c EtherChannel (gym 10).

## 2026-11-03: 6.2c Lesson card: EtherChannel (gym 10)
- Main was green locally (no stale lock). The Actions quota note ended 2026-11-01, but this session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content** (`content/lessons.ts`): `LESSONS[10]` gets a second card, "EtherChannel: bundling links": why bundle (STP sees one link, per-flow hashing keeps order, one flow never exceeds one member), LACP (802.3ad / 802.1AX, active/passive) vs PAgP (Cisco, desirable/auto), static `on`, member-matching requirements and the classic misconfigurations. The worked example's outcomes come from `etherChannelOutcome`. New `Figure` kind `"channel"`.
- **Art** (`game/art/lessons.ts`): `channelFigure()` draws the 5x5 mode-pair grid (OK / PROT / IDLE / ON per cell, from `etherChannelOutcome`) with a LACP/PAgP legend. Wired into `LessonDeck` and `/dev/sprites`.
- Tests (`tests/lessons.test.ts`): card exists; example lines match the solver; the whole grid is checked against an independently written rule; figure joins the shared sprite checks; 828 total.
- Verified: lint, typecheck, 828 tests, `build:pages` (183 files precached). Sprite viewer at desktop and iPhone 14: no console errors, no overflow; screenshot read well (header abbreviations shortened to 3 letters afterwards; the micro font has no colon, so the legend uses dashes).
- Known gaps: the card doesn't cover load-balancing hash choices (src-mac vs src-dst-ip) beyond one sentence.
- Next: 6.2d Consistent-hash ring (gym 14).

## 2026-11-04: 6.2d Lesson card: consistent-hash ring (gym 14)
- Main was green locally (no stale lock). The Actions quota note has ended, but this session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content** (`content/lessons.ts`): `LESSONS[14]` gets its first card, "Consistent hashing: a ring of owners": why hash mod N reshuffles almost everything, clockwise ownership, only ~1/N keys move (all to the new node), virtual nodes for balance, and real uses (caches, Dynamo-style stores, sticky load balancing). The example's numbers come from `ringMoved` and `ringLookup`. New `Figure` kind `"ring"`.
- **Art** (`game/art/lessons.ts`): `ringFigure()` draws the ring with 3 nodes x 3 virtual points, 12 keys inside it, node D's points in pink, moved keys marked with a cross, plus the ring-vs-mod-N counts (3 of 12 vs 10 of 12). Owners and counts come from `lib/net/loadbalance` via `ringDemo()`. Wired into `LessonDeck` and `/dev/sprites`.
- Tests (`tests/lessons.test.ts`): card exists; moved counts are 3 and 10; every moved key goes to D; unmoved keys keep an original owner; the ring moves fewer keys than mod N; figure joins the shared sprite checks; 830 total.
- Verified: lint, typecheck, 830 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. The last text line was clipped and then cramped on the first two screenshots; fixed.
- Known gaps: the figure uses a fixed 12-key demo; no leave-node case (explained in text only).
- Next: 6.2e Token bucket.

## 2026-11-09: 6.2e Lesson card: token bucket (gym 14)
- Main was green locally (no stale lock). Actions quota note has ended; CI and the Pages deploy were checked after the push (see end of entry).
- **Content** (`content/lessons.ts`): `LESSONS[14]` gets a second card, "Token bucket: allow bursts, cap the average": capacity vs refill rate, 429/Retry-After, burst-then-settle behaviour, comparison with leaky bucket and fixed/sliding windows, atomic shared-store limiters. The worked example (capacity 4, 1 token/s; burst of six at t=0, four at t=3, two at t=10 → 9 of 12 allowed) comes from `tokenBucket` in `lib/net/ratelimit`. New `Figure` kind `"bucket"`.
- **Art** (`game/art/lessons.ts`): `bucketFigure()` draws, per request, the tokens on hand (yellow cells) and the verdict (green/red). Wired into `LessonDeck` and `/dev/sprites`.
- Tests (`tests/lessons.test.ts`): card order; verdicts equal `tokenBucket`; exact allow/deny pattern; level never exceeds capacity and allow ⇔ at least one whole token; example text matches; figure joins shared sprite checks. 832 total.
- Verified: lint, typecheck, 832 tests, `build:pages` (184 files precached). Sprite viewer at desktop and iPhone 14: no console errors, no overflow; figure screenshot read cleanly first time.
- Known gaps: no leaky-bucket or sliding-window figure (text only).
- Next: 6.2f Clos / leaf-spine fabric (gym 15).

## 2026-11-10: 6.2f Lesson card: leaf-spine fabric (gym 15)
- Main was green locally (no stale lock). This session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content** (`content/lessons.ts`): `LESSONS[15]` gets its first card, "Leaf-spine: every leaf is one spine away": why two tiers replaced access/aggregation/core trees, full leaf-to-spine mesh, two hops and ECMP across as many paths as spines, scale-out by adding spines or leaves, port arithmetic and oversubscription, VXLAN overlay on a routed underlay. The worked example (48-port leaf, 4 spines, 32-port spine → 44 down, 32 leaves, 1408 servers, 4 paths, 2.75:1 at 25G/100G) comes from `leafSpine` and `oversubscription`. New `Figure` kind `"fabric"`.
- **Art** (`game/art/lessons.ts`): `fabricFigure()` draws 4 spines, 4 leaves, the 16-link mesh and servers under each leaf; text numbers come from `fabricDemo()`. Wired into `LessonDeck` and `/dev/sprites`.
- Tests (`tests/lessons.test.ts`): card order; sizing numbers and the example text match the solvers; figure joins the shared sprite checks; 833 total.
- Verified: lint, typecheck, 833 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). Sprite viewer at desktop and iPhone 14: no console errors, no overflow. The first screenshot had the mesh squashed flat; I increased the tier spacing and it reads clearly.
- Known gaps: no failure case (a spine down) in the figure; fat-tree is in questions only.
- Next: 6.3 Leitner box, daily challenge and interview deck draw from the new topics, with safe save migration.

## 2026-11-11: 6.3 New chapters in decks, daily, Leitner and saves
- Main was green locally (no lock held). This session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification. I did not take the routine lock this run (nothing else was running).
- **Gym decks** (`content/questions/decks.ts`): gyms 10-13 shared the `ccna` topic and 14-16 the `interview` topic, so every battle in an arc drew the same mixed pool. New `focusGym(topic, id)` splits each pool by id prefix (switching and L1/L2 basics -> 10, IP connectivity/OSPF/EIGRP/FHRP/IPv6 -> 11, NAT/NTP/DNS/SNMP/syslog/QoS/DHCP -> 12, ACLs/wireless/security/automation -> 13, load balancing, rate limiting, hashing and backoff -> 14, datacenter/QUIC/BBR/real-time -> 15, debugging/system design/sockets/web security -> 16). `gymDeck` keeps its Leitner ordering and top-up from other chapters.
- **Daily challenge and Leitner** already draw from the whole `BANK` and `GENERATORS`, so the new chapters were included; now covered by a test (120 days of decks include `ccna` and `interview` cards). The FAANG loop and `/interview` were done in 5.10.
- **Saves** (`lib/save.ts`): load logic extracted into a pure `normalizeSave` that repairs wrong-typed fields, de-duplicates and sorts badges (10-16 kept), and gives old saves empty progress for new gyms.
- Tests: `tests/decks.test.ts` (every gym 10-16 has >= 25 cards, rule spot-checks, each deck is full/unique/seeded/graded and every card belongs to its gym), `tests/daily.test.ts`, new `tests/save.test.ts`. 839 total.
- Verified: lint, typecheck, 839 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). No UI changes, so no screenshots.
- Known gaps: the focus rules are id-prefix patterns, so a new bank with a new prefix lands in gym 12 (ccna) or 16 (interview) until the rules are updated; the tests check the pools stay deep.
- Next: 7.1 whole-bank audit test.

## 2026-11-16: 7.1 Whole-bank audit
- Main was green locally, no lock held. Actions quota note has ended, but this session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **New `tests/bankAudit.test.ts`**: unique ids; structural audit (topic, type, difficulty, prompt, explanation, keyed answers in range, no duplicate choices/steps/bins, grading accepts the correct response) for every bank question, the mock-interview pool and 40 seeds of every generator; generators deterministic and varying with the seed; answer-slot balance for the bank, per chapter, the mock pool and each 4-choice generator.
- **Fixes it forced**: (1) the correct MCQ slot was predictable (one slot held 43% of the bank). New pure `balanceMcq` (`game/engine/questions.ts`) re-seats each hand-written answer by a hash of its id, stable between builds, skipping questions whose choices refer to each other ("all of the above"); applied to `BANK` and `MOCK_POOL`. (2) Five generators (`sameOrigin`, `sameSite`, `preflight`, `pmtud`, `ss`) used a fixed choice list so the answer was always slot 0-2; they now use `mcqChoices`. Their tests (and the `arp` grading test) compare the answer text, not a slot index.
- Verified: lint, typecheck, 846 tests, `build:pages` (184 files precached). No visual change.
- Known gap: ~81% of hand-written MCQs have the longest choice as the answer. Ratchet test at 0.85; new box 7.1b.
- Next: 7.2 `docs/COVERAGE.md` (7.1b is queued after it).

## 2026-11-20: 7.1b Longest-answer bias, part 1 (load balancing, rate limiting)
- Main was green locally. Actions quota note has ended, but this session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content**: padded the wrong choices of `loadBalanceBank.ts` (21 MCQs) and `rateLimitBank.ts` (22 MCQs) so distractors are as detailed as the answer (all still wrong). Answers that tests pin as exact text (`lb-weighted`, `lb-algos-match`) were left bare, with bare distractors. Longest-answer share: lb 21/21 -> 9/21, rl 21/22 -> 16/22, whole bank 81% -> 78%.
- **Tests** (`tests/bankAudit.test.ts`): whole-bank ratchet lowered 0.85 -> 0.80; new per-chapter ratchet keeps `lb-` and `rl-` under 75%. 847 tests.
- Verified: lint, typecheck, 847 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). No UI change, so no screenshots.
- Known gaps: the bias remains in tp, rt, dc, sock, websec, dbg, auto, v6, ccna, ospf, sec (each ~85-100%). Box 7.1b stays open.
- Next: 7.1b part 2 (tp, rt, dc, sock, websec, dbg), then 7.2.

## 2026-11-21: 7.1b Longest-answer bias, part 2 (datacenter)
- Main was green locally, no lock held; ran on the session branch `claude/blissful-mendel-my5vm7` (pushed there, not to main). No Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content** (`content/questions/dcBank.ts`): padded the distractors of all 22 datacenter/cloud MCQs, and lengthened one wrong choice in 12 of them so it is the longest (all still plainly wrong). Answers pinned by tests are unchanged.
- **Tests** (`tests/bankAudit.test.ts`): per-chapter ratchet now covers `dc-` (under 65%) alongside `lb-` and `rl-`. 847 tests.
- Verified: lint, typecheck, 847 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). No UI change, so no screenshots.
- Known gaps: the bias remains in tp, rt, sock, websec, dbg, auto, v6, ccna, ospf, sec. Box 7.1b stays open.
- Next: 7.1b part 3 (tp, rt, sock, websec, dbg), then 7.2.

## 2026-11-22: 7.1b Longest-answer bias, part 3 (sockets, web security, debugging)
- Main was green locally, lock taken and released. Actions quota note has ended, but this session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content**: padded the wrong choices of `socketBank.ts` (21 MCQs), `webSecBank.ts` (23) and `debugBank.ts` (23) so distractors are as detailed as the answer, with at least one wrong choice longer (all still plainly wrong). Answers pinned by tests are unchanged. Longest-answer share: sock 21/21 -> 10/21, websec 23/23 -> 10/23, dbg 23/24 -> 7/24; whole bank 78% -> 66%.
- **Tests** (`tests/bankAudit.test.ts`): whole-bank ratchet lowered 0.80 -> 0.70; per-chapter ratchet now also covers `sock-` (0.60), `websec-` (0.60) and `dbg-` (0.45). 847 tests.
- Verified: lint, typecheck, 847 tests, `build:pages` (184 files precached). No UI change, so no screenshots.
- Known gaps: the bias remains in tp (20/21), rt (21/22), v6, ccna, ospf, sec, auto. Box 7.1b stays open.
- Next: 7.1b part 4 (tp, rt, v6), then 7.2.

## 2026-11-23: 7.1b Longest-answer bias, part 4 (transport performance, real-time)
- Main was green locally, lock taken and released. Actions quota note has ended, but this session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content**: padded the wrong choices of `perfBank.ts` (`tp-`, 21 MCQs) and `realtimeBank.ts` (`rt-`, 22 MCQs) so distractors are as detailed as the answer (all still plainly wrong). Longest-answer share: tp 20/21 -> 12/21, rt 21/22 -> 14/22. Answers pinned by tests are unchanged.
- **Tests** (`tests/bankAudit.test.ts`): per-chapter ratchet now also covers `tp-` (0.65) and `rt-` (0.70). 847 tests.
- Verified: lint, typecheck, 847 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). No UI change, so no screenshots.
- Known gaps: the bias remains in v6 (13/14), ccna, ospf, sec, auto. Box 7.1b stays open.
- Next: 7.1b part 5 (v6, ccna, ospf), then 7.2.

## 2026-11-29: 7.1b Longest-answer bias, part 5 (IPv6, OSPF, CCNA)
- Main was green locally, lock taken and released. Actions quota note has ended, but this session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content**: padded wrong choices in `ipv6Bank.ts` (13/14 -> 1/14 longest), `ospfBank.ts` plus the two OSPF questions in `bank.ts` (9/13 -> 1/13, only a command-name answer remains) and `ccnaBank.ts` (12/14 -> 1/14, a cable category). All distractors remain plainly wrong; answers pinned by tests are unchanged.
- **Tests** (`tests/bankAudit.test.ts`): whole-bank ratchet 0.70 -> 0.55; per-chapter ratchet adds `v6-`, `ospf-`, `ccna-` (0.40). 847 tests.
- Verified: lint, typecheck, 847 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). No UI change, so no screenshots.
- Known gaps: sec (9/12) and auto (14/24) still biased. Box 7.1b stays open.
- Next: 7.1b part 6 (sec, auto), then lower the whole-bank limit to 0.45 and tick 7.1b; then 7.2.

## 2026-12-01: 7.1b Longest-answer bias, part 6 (security, automation)
- Main was green locally, lock taken and released. No Actions API access in this session, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content**: padded wrong choices in the `sec-` questions (`wirelessBank.ts`, 9/12 -> 4/12 longest) and `automationBank.ts` (14/24 -> 8/24). All distractors remain plainly wrong; pinned answers unchanged.
- **Tests** (`tests/bankAudit.test.ts`): whole-bank ratchet 0.55 -> 0.53 (measured 52%); per-chapter ratchet adds `sec-` and `auto-` (0.40). 847 tests.
- Verified: lint, typecheck, 847 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). No UI change.
- Known gaps: short banks still fully biased: iv (8/8), dhcp, hsrp, qos (4/4 each), nat 6/8, acl 6/9, stp 5/9, iprt 5/10, wlan 5/10. Box 7.1b stays open.
- Next: 7.1b part 7 (iv, dhcp, hsrp, qos, nat, acl), then lower to 0.45 and tick 7.1b; then 7.2.

## 2026-12-02: 7.1b Longest-answer bias, part 7 (done)
- Main was green locally, lock taken and released. Actions quota note has ended, but this session has no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content**: padded wrong choices in the interview bank (8 MCQs), NAT, DHCP, QoS, HSRP (`ipservicesBank.ts`, `bank.ts`), the ACL bank (6) and two STP questions. All distractors remain plainly wrong; pinned answers unchanged. Whole-bank longest-answer share 52% -> 187/414 (45.2%) before the last two STP edits, then under 0.45.
- **Tests** (`tests/bankAudit.test.ts`): whole-bank ratchet 0.53 -> 0.45. 847 tests.
- Verified: lint, typecheck, 847 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). No UI change, so no screenshots.
- Known gaps: fixed-format answers (HSRP vMAC/multicast) and some short banks (iprt, wlan) remain longest-biased; the ratchet is met.
- Next: 7.2 `docs/COVERAGE.md`.

## 2026-12-03: 7.2 Curriculum coverage matrix
- Main was green locally, lock taken and released. No Actions API access in this session, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Added** `content/coverage.ts` (the matrix: CCNA 200-301 domains 1-6 and SDE interview topics mapped to lesson ids, bank question id prefixes and generator ids) and `docs/COVERAGE.md`, generated from it by `renderCoverage()` with per-row counts and a strong/ok/thin status.
- **Tests** (`tests/coverage.test.ts`): every named lesson, prefix and generator exists; no repeated topic; any row with fewer than two hand-written questions must carry a gap that names a roadmap box; the doc equals the rendered text (regenerate with `UPDATE_COVERAGE=1 npx vitest run tests/coverage.test.ts`). 851 tests.
- **Holes found** (now in ROADMAP as 7.2b and 7.2c): WAN (MPLS, SD-WAN), TFTP/FTP, LLDP, NTP depth, AAA, CDN/anycast, cloud peering/transit, and no lesson cards for IPv6, wireless, OSPF, NAT, L4/L7 load balancing and sockets. ECH and post-quantum TLS go to 7.3.
- Verified: lint, typecheck, 851 tests, `build:pages` (184 files precached; the known advisory stop hit first, retry passed). No UI change, so no screenshots.
- Next: 7.2b question holes, then 7.2c lesson cards, then 7.3.

## 2026-12-04: 7.2b Question holes (WAN, FTP/TFTP, LLDP, NTP, AAA, CDN, cloud)
- Main was green locally, lock taken and released. No Actions API access in this session (and no `add_repo` tool; the repo was already cloned), so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content**: new `content/questions/wanBank.ts` with 49 MCQs: WAN (MPLS label/swap/PE-CE/PHP, SD-WAN, Metro Ethernet E-Line/E-LAN, mesh link count, leased line vs VPN), FTP/TFTP (ports, passive mode, SFTP, `copy ... tftp:`), LLDP (802.1AB, 0x88CC, TLVs, timers, LLDP-MED), NTP (stratum 16, `ntp master`, offset formula, server count), AAA (RADIUS vs TACACS+, fallback behaviour, 802.1X roles), CDN (anycast, Cache-Control, 304, Vary, hit ratio, shield, GeoDNS) and cloud (peering is not transitive, transit gateway, PrivateLink, dedicated link vs VPN, NAT gateway, gateway endpoint, SG vs NACL).
- **Solver and generators**: `lib/net/ntp.ts` (client stratum, offset `((T2-T1)+(T3-T4))/2`, delay `(T4-T1)-(T3-T2)`) and `content/questions/ntpGenerators.ts` (3 generators: stratum, offset, delay).
- **Wiring**: bank and generators registered; deck routing (aaa to gym 13, lldp to 10, wan/ftp to 12, cdn to 14, cloud to 15); CCNA exam domain rules; `content/coverage.ts` rows lost their gap text and `docs/COVERAGE.md` was regenerated (LF).
- **Tests**: `tests/wan.test.ts` pins every answer, re-solves every generated problem from its printed numbers, and keeps the new bank's longest-answer share under 45%. `tests/questions.test.ts` gained the new ids. 860 tests.
- Verified: lint, typecheck, 860 tests, `build:pages` (184 files precached; the known advisory stop prints after the build). No UI change, so no screenshots.
- Known gaps: the cards are hand-written and answers pinned by test, but the cloud cards use AWS product names as examples (stable facts, no figures). Freshness stamps come in 7.3.
- Next: 7.2c lesson cards (IPv6, wireless, OSPF, NAT, L4 vs L7 LB, sockets), then 7.3.

## 2026-12-05: 7.2c Lesson cards (IPv6, NAT, OSPF, wireless, L4 vs L7, sockets)
- Main was green locally, lock taken and released. Actions quota note has ended, but this session has no Actions API access (and no `add_repo` tool; repos were already cloned), so CI and the Pages deploy were not confirmed; relied on local verification.
- **Content**: six new cards: `ipv6-slaac` and `nat-pat` (gym 3), `ospf-cost-dr` (gym 4), `wlan-channels` (gym 13), `l4-vs-l7` and `socket-limits` (gym 14). Each has a pixel figure in `game/art/lessons.ts` (also in `/dev/sprites`) and a worked example computed by the existing solvers (`ipv6addr`, `ipservices`, `ospf`, `wireless`, `loadbalance`, `sockets`). Micro font gained `:` and `,`.
- **Tests** (`tests/lessons.test.ts`): pin the EUI-64/SLAAC addresses, NAT terms and pool denials, OSPF costs (100/10000 Mbps references) and DR/BDR, channel centres 2412/2437/2462, WRR split 5/1/1 and L7 routing, socket limits. Pinned figure lists for gyms 3, 4, 13, 14 extended. 867 tests.
- **Coverage**: six rows lost their gap text; `docs/COVERAGE.md` regenerated.
- Verified: lint, typecheck, 867 tests, `build:pages` (183 files precached; advisory stop on first try, retry passed). Playwright desktop and iPhone 14 on `/dev/sprites`: no console errors, no horizontal overflow; viewed the new figures and fixed a missing channel-6 label and an overlapping OSPF row label. Lesson pages are locked without a save so the deck itself was not screenshotted (generic component, unchanged).
- Next: 7.3 freshness pass.

## 2026-12-06: 7.3 Freshness pass (stamped "as of December 2026")
- Main was green locally, lock taken and released. No Actions API access in this session (no `add_repo` tool; repos were already cloned), so CI and the Pages deploy were not confirmed; relied on local verification.
- **Web-checked** (secondary sources, hedged in the wording): CCNA 200-301 v1.1 is live with weights 20/20/25/10/15/10 and Cisco announced v2.0 for early 2027 (sources disagree on the exact cut-over date, so the content says "early 2027"); HTTP/3 on about 41% of sites (W3Techs, October 2026); Google IPv6 users around half (first days above 50% in March 2026, monthly average near 48%); ECH is RFC 9849 (March 2026) with DNS bootstrapping in RFC 9848; hybrid X25519MLKEM768 key exchange (ML-KEM = FIPS 203) is deployed by browsers and CDNs; RPKI ROA coverage about 65-70% of IPv4 prefixes while enforcement lags. Safari ECH support and a traffic share for post-quantum TLS were not confirmed, so neither is claimed.
- **Added**: `content/freshness.ts` (stamp plus six hedged facts with sources to re-check), `content/questions/freshBank.ts` (15 cards: blueprint weights and v1.1 STP tools, HTTP/3 share and fallback, IPv6 share, ECH what/how/impact, post-quantum hybrid why/scope/size, DoQ, RPKI states, maxLength, deployment gap), a stamped paragraph in the `tls-quic` lesson, and `lib/net/rpki.ts` (RFC 6811 route origin validation: valid / invalid / not-found, AS 0 never matches).
- **Wiring**: bank, CCNA domain rule (`fresh-ccna` to fundamentals), coverage row (the TLS gap text is gone; `docs/COVERAGE.md` regenerated, LF).
- **Tests**: `tests/fresh.test.ts` pins every answer, checks the RPKI cards against the solver, the blueprint weights, the stamp format and the longest-answer share; the pins were also added to `tests/questions.test.ts`. 878 tests.
- Verified: lint, typecheck, 878 tests, `build:pages` (183 files precached; the known advisory stop hit first, retry passed). Only text content changed, so no screenshots.
- Known gaps: cards cite coarse figures from secondary sources; re-check them against Cisco, W3Techs, Google, NIST RPKI Monitor at the next freshness pass. No Python or UI change.
- Next: 8.1 network simulator engine.

## 2026-12-07: 8.1a Simulator model and L2
- Main was green locally, lock taken and released. No Actions API access in this session (no `add_repo` tool; repos were already cloned), so CI and the Pages deploy were not confirmed; relied on local verification.
- **Added** `lib/net/sim/model.ts` (hosts, switches, interfaces, cables, access/trunk port modes, deterministic MACs) and `lib/net/sim/l2.ts` (frame engine: per-VLAN MAC learning, flood vs unicast, 802.1Q tagging with native VLAN, allowed-VLAN pruning, ARP request/reply with cache, event trace, step limit that catches switch loops).
- **Tests** (`tests/simL2.test.ts`, 13): ARP flood and unicast reply, learning on both sides, VLAN isolation, trunk carry and pruning, native VLAN mismatch leak, tagged frame on access port dropped, down interface, no cable, loop guard, duplicate cabling. 891 tests total.
- Verified: lint, typecheck, 891 tests, `build:pages` (183 files precached; the known advisory stop hit first, retry passed). No UI change, so no screenshots.
- Known gaps: no STP, so loops hit the step limit; no IP forwarding yet.
- Next: 8.1b L3 and ICMP (routers, longest-prefix match via `lib/net/iproute`, TTL, echo/unreachable/time-exceeded, traceroute).

## 2026-12-08: 8.1b Simulator L3 and ICMP
- Main was green locally, lock taken and released. No Actions API access in this session (no `add_repo` tool; repos were already cloned), so CI and the Pages deploy were not confirmed; relied on local verification.
- **Added** `lib/net/sim/l3.ts`: per-device routing tables (connected + static + host default via gateway), longest-prefix lookup through `lib/net/iproute.selectRoute`, hop-by-hop forwarding with ARP at each hop, TTL decrement, ICMP echo/reply, destination-unreachable (net, host) and time-exceeded sourced from the ingress interface, no ICMP errors about ICMP errors, `ping` and `traceroute`. `model.ts` gained routers (`addRouter`, `setIfaceIp`, `addRoute`); `l2.ts` gained an IP payload and an `IpHandler` hook (L2 stays independent of L3).
- **Tests** (`tests/simL3.test.ts`, 16): routing tables, LPM agreeing with `iproute`, TTL sequence 64/63/62 and ARP caching, missing forward/return routes, host-unreachable, wrong gateway, wrong mask, interface down, TTL 1/2/3, traceroute hops, a routing loop cut off by TTL, loopback. 907 tests total.
- Verified: lint, typecheck, 907 tests, `build:pages` (183 files precached; known advisory stop first, retry passed). No UI change, so no screenshots.
- Known gaps: no ACL/NAT/DHCP/DNS yet (8.1c); no STP; single ping per call (no timing).
- Next: 8.1c services (NAT/PAT, ACL hooks reusing `lib/net/acl`, DHCP, DNS).

## 2026-12-09: 8.1c-a Simulator ACLs and NAT/PAT
- Main was green locally, lock taken and released. No Actions API access in this session (no `add_repo` tool; repos already cloned), so CI and the Pages deploy were not confirmed; relied on local verification. 8.1c was split into 8.1c-a (this) and 8.1c-b (DHCP and DNS).
- **Added** `lib/net/sim/services.ts`: named ACLs per router applied `in`/`out` per interface (parsed and evaluated by `lib/net/acl`, first match then implicit deny), and NAT: static one-to-one plus PAT overload onto an outside interface, using the ICMP echo id as the port (a colliding id moves to the next free one from 1024). `l3.ts` forwarding follows the IOS order: inbound ACL, outside-to-inside NAT, routing, inside-to-outside NAT, outbound ACL. A denied echo gets ICMP unreachable code 13 from the ingress interface; ACLs never filter router-originated traffic. `show ip nat translations` style lines via `natTranslations`.
- **Tests** (`tests/simServices.test.ts`, 9): no-NAT failure, PAT table contents, id collision, static NAT inbound, inbound deny code 13, implicit deny, outbound ACL seeing the translated source, inbound ACL on the outside interface, router-originated traffic exempt. 916 tests total.
- Verified: lint, typecheck, 916 tests, `build:pages` (183 files precached; known advisory stop first, retry passed). No UI change, so no screenshots.
- Known gaps: only ICMP is simulated, so ACL port matching and TCP/UDP NAT ports are untested at sim level; dynamic NAT pools not modelled.
- Next: 8.1c-b DHCP (DORA) and DNS.

## 2026-12-10: 8.1c-b Simulator DHCP and DNS (closes 8.1)
- Main was green locally, lock taken and released. No Actions API access in this session (no `add_repo` tool; repos already cloned), so CI and the Pages deploy were not confirmed; relied on local verification.
- **Added** `lib/net/sim/dhcp.ts`: pools (`ip dhcp pool`, excluded ranges, gateway, DNS, lease time), real DORA over the L2 engine (new `dhcp` payload; broadcast discover, unicast offer, broadcast request, ack configures IP, prefix, gateway and DNS on the client), lowest-free-address allocation that skips network/broadcast/router/gateway/excluded/leased, stable binding per MAC, exhaustion, VLAN isolation, `ip helper-address` relay (pool chosen by relay address, server reachability proven by a real simulated ping), T1/T2 from `application.dhcpTimers`, `show ip dhcp binding` lines.
- **Added** `lib/net/sim/dns.ts`: A records, host resolver setting, recursive forwarder chains, outcomes answer / NXDOMAIN / SERVFAIL (dead upstream) / timeout (wrong or unreachable server). Server reachability uses the sim ping, so routing, VLANs and ACLs affect resolution; `pingName` resolves then pings.
- **Tests** (`tests/simDhcpDns.test.ts`, 13): DORA order, .10 first lease with .1-.9 excluded, T1 1800 / T2 3150 for a 1-hour lease, renewal keeps the address, /30 pool runs dry, VLAN isolation, relay with and without helper, unreachable helper, DNS answer, case folding, NXDOMAIN, forwarder chain, wrong server, SERVFAIL, ACL blocking resolver. 929 tests total.
- Verified: lint, typecheck, 929 tests, `build:pages` (183 files precached; the known advisory stop hit first, retry passed). No UI change, so no screenshots.
- Known gaps: DNS transport is modelled by ICMP reachability (UDP/53 not simulated, so port-specific ACLs are not exercised); no TTL caching, CNAME or MX; no DHCP lease expiry clock or conflict detection.
- Next: 8.2 topology canvas (`/lab/sim`).

## 2026-12-11: 8.2 Topology canvas (`/lab/sim`)
- Main was green locally, lock taken and released. No Actions API access in this session (repos already cloned, no `add_repo` tool), and the Actions quota note applies, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Added** `lib/net/sim/topology.ts`: a serialisable `TopoSpec` (devices with positions and addresses, cables as `device:iface`), strict CIDR/address parsing, first-free-port cabling with errors, device removal, `buildNetwork` (bad addresses reported, not thrown), `pingFrom` (by name or address), `tracePath` for the packet animation and readable trace lines.
- **Added** `/lab/sim` (`TopologyCanvas`): SVG canvas with pointer-drag, +PC/+SWITCH/+ROUTER, cable mode (tap two devices), per-device address/gateway/router-interface fields (16px inputs), unplug/delete, PING with a highlighted hop-by-hop animation (off under reduced motion), outcome line and the full ARP-then-ICMP trace. Linked from `/lab`.
- **Tests** (`tests/simTopology.test.ts`, 7): CIDR parsing, routed ping and its path, wrong gateway, cut cable, bad addresses, cabling rules, removal and naming.
- Verified: lint, typecheck, tests, `build:pages` (189 files precached; known advisory stop first, retry passed). Playwright desktop and iPhone 14: ping reply, add PC and cable it, no console errors, no horizontal overflow; screenshots reviewed.
- Known gaps: no VLAN, trunk, ACL, NAT, DHCP or DNS editing in the canvas yet (engine supports them); topology is not saved; the trace panel scrolls on desktop.
- Next: 8.3a fix-the-network challenges (first 3).

## 2026-12-12: 8.3a Fix-the-network challenges (first 3)
- Main was green locally, lock taken and released. Actions quota note applies and no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Added** `lib/net/sim/challenges.ts`: challenge model (broken `TopoSpec`, required/forbidden ping checks, 3-rung hints, lesson, known fix) and `gradeChallenge`, which grades purely by running the simulator. Three challenges: wrong subnet mask (/28 hides the server), wrong gateway, missing return route (two routers). `TopoSpec` gained router `routes` ("prefix via nexthop") with `parseRouteLine`, built by `buildNetwork` (bad lines reported in `problems`).
- **Added** `/lab/fix` (`FixChallenge`): diagram, editable device fields (16px inputs), CHECK with per-goal results, hint ladder, lesson on success, NEXT; solved ids kept under a separate localStorage key (existing saves untouched). Linked from `/lab`.
- **Tests** (`tests/simChallenges.test.ts`, 10): each challenge is broken as shipped and solved by its fix, failure modes checked (no-route, only PC1 fails, forward works but reply fails), half-right fix rejected, forbidden checks, route parsing. 946 tests total.
- Verified: lint, typecheck, tests, `build:pages` (196 files precached; advisory stop first, retry passed). Playwright desktop and iPhone 14: fixing challenges 1 and 3 solves them, no console errors, no horizontal overflow; screenshots reviewed.
- Known gaps: only host/router address and static-route fields are editable (ACL, VLAN, NAT, DNS need spec support in the next batches); no XP award yet.
- Next: 8.3b (ACL blocking the wrong flow, VLAN mismatch, missing NAT).

## 2026-12-14: 8.3b Fix-the-network challenges 4-6 (ACL, VLAN, NAT)
- Main was green locally, lock taken and released. Actions quota note applies and no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Added** to `TopoSpec`: switch `ports` lines (`fa0/1 access 10`, `fa0/8 trunk [allowed ...]`) and router `services` lines (`acl NAME: ...`, `apply g0/0 in NAME`, `nat inside|outside IF`, `nat overload IF`, `nat static`), applied by `buildNetwork` through the existing simulator (bad lines reported in `problems`, never thrown).
- **Added** challenges `acl-wrong-flow` (deny names staff instead of guest; removing the ACL is not a fix), `vlan-mismatch` (access VLAN 20 vs 10 across a trunk; an access-mode uplink is not a fix because of native VLAN 1), `missing-nat` (roles alone or overload alone fail). `/lab/fix` gained ports and services editors.
- **Tests**: 7 new in `tests/simChallenges.test.ts`; 953 total.
- Verified: lint, typecheck, tests, `build:pages` (196 files precached). Playwright desktop and iPhone 14: challenges 4-6 solved through the UI, no console errors, no horizontal overflow; iPhone screenshot reviewed.
- Known gaps: services are free-text IOS-ish lines (no guided editor); ICMP only.
- Next: 8.3c (wrong DNS server, duplicate IP, MTU black hole).

## 2026-12-15: 8.3c Fix-the-network challenges 7-8 (wrong DNS server, duplicate IP)
- Main was green locally, lock taken and released. Actions quota note applies and no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification. MTU black hole moved to 8.3d (the simulator has no packet size, DF bit or "fragmentation needed" yet).
- **Added** simulator duplicate-address detection: an ARP reply whose sender IP is already cached with a different MAC emits a `conflict` trace event. `TopoSpec` gained `dns`, `dnsRecords`, `dnsForwarder` (applied by `buildNetwork`, bad values reported in `problems`), plus `lookupFrom` and `describeDns`.
- **Added** check kinds `lookup` (name resolves and the answer replies to a ping) and `clean` (ping must reply with no ARP conflict) to `gradeChallenge`. Challenges `wrong-dns` (laptop points at 10.0.0.35 instead of 10.0.0.53) and `duplicate-ip`. `/lab/fix` shows a DNS server field for hosts that have one.
- **Tests**: 7 new in `tests/simChallenges.test.ts` (broken as shipped, solved by fix, DNS timeout vs NXDOMAIN, conflict event, alternative fix, bad DNS address reported). 960 tests total.
- Verified: lint, typecheck, 960 tests, `build:pages` (197 files precached; advisory stop first, retry passed). Playwright desktop and iPhone 14: both challenges solved through the UI, no console errors, no horizontal overflow; screenshots reviewed.
- Known gaps: duplicate IP is detected in ARP replies only (no gratuitous ARP probe); DNS is ICMP-modelled.
- Next: 8.3d (MTU black hole needs sim packet size/DF/PMTUD, plus three more challenges).

## 2026-12-16: 8.3d Fix-the-network challenge 9 (MTU black hole) with sim MTU/DF/PMTUD
- Main was green locally, lock taken and released. Actions quota note applies and no Actions API access, so CI and the Pages deploy were not confirmed; relied on local verification.
- **Added** to the simulator: per-interface `mtu` (default 1500), IP packet `size` and `df`, ICMP unreachable code 4 "fragmentation needed" carrying the next-hop MTU (RFC 1191), router fragmentation when DF is clear, host send size capped at its MTU, and an opt-in `pmtud` retry at the reported MTU. `TopoSpec` gained host `mtu` and router `ifaceMtu` (bad values reported in `problems`). Checks gained `size`, `df`, `pmtud`.
- **Added** challenge `mtu-blackhole`: an ACL on R1 swallows ICMP from R2, so full-size DF pings time out while small ones work. Two valid fixes (permit the ICMP, or lower PC1's MTU to 1400). `/lab/fix` shows an MTU field for hosts.
- **Tests**: 5 new in `tests/simChallenges.test.ts` (silent timeout, code 4 with MTU 1400, PMTUD retry, host-MTU fix, no-DF fragmentation, bad MTU). 966 tests total.
- Verified: lint, typecheck, 966 tests, `build:pages` (197 files precached; advisory stop first, retry passed). Playwright desktop and iPhone 14: challenge 9 solved through the UI, no console errors, no horizontal overflow; iPhone screenshot reviewed.
- Known gaps: fragmentation is modelled as success (no fragment reassembly); ACLs cannot match ICMP type, so the filter is by source address; router MTU is not editable in the UI.
- Next: 8.3e (three more challenges), then 8.4 IOS-style CLI emulator.

## 2026-12-22: 8.3e Fix-the-network challenges 10-12 (closes 8.3)
- Main was green on CI and Pages at 7ef115b; lock taken and released.
- **Added** to the simulator: stateful inspection on a router interface (`inspect g0/1`; only replies and ICMP errors of sessions seen leaving may come back, everything else is dropped silently), `trunk native N` port lines, DHCP hosts and pools in `TopoSpec` with `helper g0/0 <server>` relay (clients run real DORA when the network is built).
- **Added** challenges `native-vlan` (VLAN 10 leaks into VLAN 1), `dhcp-relay` (no `ip helper-address`), `asymmetric-firewall` (the reply returns through a firewall with no session; removing inspection fails the forbidden check). `/lab/fix` shows DHCP hosts and pools, and the number buttons are now at least 44 px wide.
- **Tests**: 8 new in `tests/simChallenges.test.ts`, 974 total.
- Verified: lint, typecheck, tests, `build:pages` (197 files precached; advisory stop first, retry passed). Playwright desktop and iPhone 14: challenges 10-12 checked broken then solved through the UI, no console errors, no horizontal overflow; screenshots reviewed.
- Known gaps: inspection models ICMP echo only (no TCP state or timeouts); no spanning tree in the simulator. `npm audit` reports critical advisories for `next` up to 16.4.4 (server features; the site is a static export): bump `next` in a small separate change.
- Next: 8.4a IOS-style CLI parser, modes and core `show` commands.

## 2026-12-23: 8.4a IOS-style CLI parser, modes and core `show` commands
- Main was green locally, lock taken and released.
- **Added** `lib/net/cli/`: `parser.ts` (command tree, unique-prefix abbreviations, ambiguous / incomplete / invalid-with-`^` errors, `?` help for partial words and next arguments), `session.ts` (user, privileged, config and config-if modes, `interface` in short forms, `do show ...`; `execute` returns a new session) and `show.ts` (`show ip route`, `show ip interface brief`, `show vlan brief` on switches, `show running-config`), all generated from simulator state.
- **Fixed** in the simulator: a static route or host gateway whose next hop is not on a usable connected subnet is no longer selected, so a less specific route can take over (as on a real router).
- **Tests**: 22 new in `tests/cli.test.ts`, 996 total.
- Verified: lint, typecheck, 996 tests, `build:pages` (179 files precached; every `out/_next` asset is in `sw.js`). No UI yet, so no screenshots.
- Known gaps: output formats are a simplified subset of IOS (no subnet grouping headers in `show ip route`, no SVIs); static next hops are not resolved recursively; stateful inspection shows as a `!` comment in the running config; `exit` in privileged mode returns to user mode.
- Open: Dependabot PR #1 (9 dependency updates, CI green) is left for the owner.
- Next: 8.4b configuration commands (interface/IP, static routes, VLANs and trunks, ACLs, NAT, OSPF basics), probably split in two.

## 2026-12-24: 8.4b-1 CLI configuration: addresses, static routes, VLANs and trunks
- Main was green locally, lock taken. Actions quota note no longer applies by date (the run is after 2026-11-01).
- Split 8.4b into three sub-boxes (interface/IP/routes/VLANs; ACLs and NAT; OSPF, which needs new simulator work).
- **Added** `lib/net/cli/config.ts` and `args.ts`: `ip address` (refuses bad masks, network/broadcast, multicast and overlapping subnets), `shutdown`, `ip helper-address`, `ip route` with distance (floating statics), `vlan` / `name`, `switchport mode|access vlan|trunk native vlan|trunk allowed vlan [add|remove|all|none]`, and the `no` forms. Global commands typed in a sub-mode drop back to global config. Configuring works on a copy of the network and flushes ARP, MAC tables and firewall sessions.
- **Fixed** `show ip route` listing a floating static beside the primary route.
- **Tests**: 17 new in `tests/cliConfig.test.ts`, graded by simulated pings and `show` output; 1013 total.
- Verified: lint, typecheck, 1013 tests, `build:pages`. No UI yet, so no screenshots.
- Next: 8.4b-2 ACLs and NAT.

## 2026-12-24: 8.4b-2 CLI configuration: ACLs and NAT
- **Added** `lib/net/cli/security.ts`: numbered and named ACLs (nacl modes, sequence numbers, `no <seq>`), `ip access-group`, `ip nat inside|outside`, static NAT, PAT with a source list, the `no` forms, `show access-lists` and `show ip nat translations`.
- **Changed/fixed** in the simulator: an empty access list now filters nothing; PAT honours its source list; a router answers ARP for static NAT global addresses on the outside interface (without this, static NAT to an unused address timed out); ICMP translation rows had outside local and outside global swapped.
- **Tests**: 12 new in `tests/cliSecurity.test.ts`; 1025 total.
- Verified: lint, typecheck, 1025 tests, `build:pages` (179 files precached). No UI yet, so no screenshots. No Actions run or deploy was checked for this commit at the time of writing.
- Known gaps: ICMP is still the only traffic simulated, so TCP/UDP ACL lines parse and display but match no packets; no `remark`, no dynamic NAT pools; command words inside an ACL line cannot be abbreviated.
- Next: 8.4b-3 single-area OSPF, then 8.4c terminal UI on `/lab/cli`.

## 2026-12-25: 8.4b-3 single-area OSPF (closes 8.4b)
- Main was green on CI and Pages at 36e8c89; lock taken.
- **Added** `lib/net/sim/ospf.ts`: neighbours across switches, VLANs and trunks (same subnet and mask, hellos both ways, distinct router IDs), DR/BDR with DROTHER pairs at 2WAY, MTU mismatch stuck in EXSTART/EXCHANGE (RFC 2328 10.6), SPF over outgoing interface costs with up to 4 equal-cost next hops, AD 110.
- **Added** to the CLI: `router ospf`, `router-id`, `network ... area 0`, `passive-interface` (and `default`), the `no` forms, `ip ospf cost`, `show ip ospf neighbor`, `O` routes and the running-config block. `change`/`flushLearned` moved to `lib/net/cli/change.ts`, which also reconverges OSPF.
- **Tests**: 14 new in `tests/cliOspf.test.ts`, graded by simulated pings, traceroute and `show` output; the global-config `?` test now lists `router`. 1039 total.
- Verified: lint, typecheck, 1039 tests, `build:pages` (179 files precached). No UI yet, so no screenshots.
- Known gaps: no hello/dead timers or Dead Time column; DR election is computed fresh (real DRs are not preempted); a router-id change applies at once (IOS needs `clear ip ospf process`); area 0 only; one process; no reference-bandwidth, `ip ospf priority` or default-information originate; ACLs and stateful inspection do not block OSPF packets.
- Next: 8.4c terminal UI on `/lab/cli`.

## 2026-12-25: 8.4c CLI terminal on `/lab/cli` (closes 8.4)
- **Added** `/lab/cli` (linked from `/lab`): a two-router sandbox with blank routers and switches, one console per device, TAB / `?` / history / ENTER keys for phones (Tab and arrow keys on a keyboard), a PC-to-PC ping test and reset.
- **Added** `lib/net/cli/{terminal,ping,sandbox}.ts`, keyword completion in the parser, and `ping A.B.C.D` (also `do ping`) on routers.
- **Tests**: 6 new in `tests/cliTerminal.test.ts`; 1045 total.
- Verified: lint, typecheck, 1045 tests, `build:pages` (186 files precached). Playwright on the static export at 1280×800 and iPhone 14: configured OSPF on both routers through the UI, pinged both ways, used TAB, `?` and history; no console errors, no horizontal page overflow; screenshots reviewed.
- Known gaps: on a phone, long `show` lines scroll sideways inside the terminal; the lab is not saved across reloads; Tab does not complete interface names.
- Next: 8.5 CLI lab scenarios (first batch of 3-4).

## 2026-12-26: 8.5a CLI lab scenarios, first batch
- Main was clean and level with origin; lock taken. Split 8.5 into 8.5a-c (10 scenarios: 4 + 3 + 3).
- **Added** `/lab/scenarios` (linked from `/lab`) with four labs: VLANs and a trunk across two switches, a floating static backup, OSPF over three routers, PAT with a kiosk filtered out. Each has tasks, a diagram, a port/address list, a 3-rung hint ladder and a per-check result list; solved labs are remembered.
- **Added** `lib/net/cli/labs.ts`: grading by simulated pings (optionally with a cable pulled, or requiring an administratively-prohibited refusal) and by reading `show` output, all on copies of the learner's network. Labs are data in `content/lab/cliLabs.ts`, each with a solution the tests type into the CLI.
- **Changed**: the terminal and the diagram are now shared components (`CliConsole`, `TopologyDiagram`), used by `/lab/cli` and `/lab/fix`.
- **Tests**: 12 new in `tests/cliLabs.test.ts`, including wrong answers that must fail.
- Verified: lint, typecheck, unit tests, `build:pages`. Playwright on the static export at 1280×800 and iPhone 14: solved the VLAN lab by typing it (13/14 then 14/14), tick survives reload, `/lab/cli` ping and reset and `/lab/fix` still work; no console errors, no horizontal page overflow; screenshots reviewed.
- Known gaps: a half-configured lab is not saved across reloads or scenario switches; long terminal lines scroll sideways on a phone.
- Next: 8.5b (ACL placement, static NAT, DHCP relay).

## 2026-12-27: 8.5b CLI lab scenarios, second batch
- Main was clean and level with origin; lock taken.
- **Added** three labs to `/lab/scenarios` (7 in total): standard vs extended ACL placement, static NAT for a server with an inbound filter naming the inside global address, and DHCP relay for two floors across two routers.
- **Fixed** the simulator leasing through a relay even when the server had no route back to `giaddr` (RFC 2131 4.1: the server unicasts its reply there). One test in `tests/simDhcpDns.test.ts` asserted the old shortcut under the title "missing return route"; it now expects no lease until the route exists.
- **Added** a `lease` check kind; DHCP clients ask again before every check. The ports-and-addresses panel also lists DHCP pools and preconfigured routes.
- **Tests**: 1065 pass, including wrong placements and half-done answers that must fail.
- Verified: lint, typecheck, 1065 tests, `build:pages` (192 files precached). Playwright on the static export at 1280×800 and iPhone 14: solved all three labs by typing; no console errors, no horizontal page overflow; screenshots reviewed. CI and Pages not checked (Actions quota).
- Next: 8.5c (OSPF costs, default route to an ISP, a mixed switch-and-router build).

## 2026-12-27: 8.5c CLI lab scenarios, third batch (closes 8.5)
- **Added** three labs (10 in total): OSPF costs with failover, default routes to an ISP with the return route, and a two-switch, one-router VLAN build with a guest filter.
- **Added** to lab grading: `preconfig` (CLI lines already on the devices at the start) and `never` (a pattern no `show` line may match).
- **Tests**: 1073 pass; new wrong answers include a cost changed at one end only and costs that merely tie.
- Verified: lint, typecheck, 1073 tests, `build:pages`. Playwright on the static export at 1280×800 and iPhone 14: solved all three by typing; no console errors, no horizontal page overflow; screenshots reviewed. CI and Pages not checked (Actions quota).
- Known gaps: only ICMP is simulated; no router-on-a-stick subinterfaces or `default-information originate`.
- Next: 8.6 packet builder and decoder.

## 2026-12-29: 8.6 packet builder and decoder
- Main was level with origin; lock taken. Actions quota note no longer applies by date.
- **Added** `lib/net/packet.ts`: IPv4, TCP (with pseudo-header) and UDP headers to bytes, checksums, hex dumps and a decoder. `lib/net/packetTasks.ts`: seeded tasks of five kinds (build IPv4, IP checksum, build TCP, TCP checksum, decode a dump; some dumps arrive with a damaged TTL).
- **Added** `/lab/packets` with a pinned hex keypad (no phone keyboard needed), per-field grading with the reason, and worked checksum steps. Linked from `/lab` and `/captures`.
- **Tests**: 11 new in `tests/packet.test.ts` (worked IPv4 header example b861, an independent checksum implementation, every wrong field rejected over 300 seeds); 1084 total.
- Verified: lint, typecheck, 1084 tests, `build:pages` (199 files precached). Playwright on the static export at 1280×800 and iPhone 14: each task type driven through the UI, an IP checksum solved, no console errors, no horizontal page overflow; screenshots reviewed.
- Known gaps: no IP or TCP options, fragments, ICMP or Ethernet frames in the decoder. CI and Pages for this commit were not checked at the time of writing.
- Dependabot branch (9 dependency updates) is still open for the owner.
- Next: 8.7 socket-programming code reading (`bugspot` and `fill`).

## 2026-12-29: 8.7 socket-programming code reading
- **Added** `bugspot` and `fill` question kinds (adapted from Kernel Clash) to the question engine, `QuestionPanel` and the answer text.
- **Added** `/lab/code` (linked from `/lab`) with 10 C snippets: partial write, `send_all`, `SO_REUSEADDR`, `EINTR`, accept loop, Content-Length body reads, chunk sizes, retry backoff with jitter, a rate-limiter race and half-close.
- **Tests**: `tests/codeReading.test.ts` compiles every snippet with `gcc` against mock system calls and runs it: keyed answers pass, the buggy line and every wrong option fail. 1096 total. The test suite now needs `gcc` on the machine.
- Verified: lint, typecheck, 1096 tests, `build:pages` (206 files precached). Playwright on the static export at 1280×800 and iPhone 14: played all 10 snippets, no console errors, no horizontal page overflow; screenshots of the first two reviewed on iPhone.
- Known gaps: the snippets are only on `/lab/code`, not in battle decks; the chunked-framing snippet covers the size line, not a whole decoder.
- Next: 8.8 trouble tickets.

## 2026-12-30: 8.8 trouble tickets (closes section 8)
- Main was level with origin and CI green; lock taken. No coverage gap outranked the box.
- **Added** `/lab/tickets` (linked from `/lab`): 15 incidents with a diagnostic command menu, four candidate root causes each, a score out of 100 (cause 60, efficiency 25, focus 15), a per-command debrief and saved best scores (`packet-clash-tickets`).
- Nine tickets run on the simulator (MTU black hole, missing return route, duplicate IP, DHCP relay, wrong DHCP DNS option, wrong access VLAN, ACL order, NAT inside, routing loop). Six replay authored traces (window scaling, duplex mismatch, ephemeral ports, keep-alive 502s, missing intermediate certificate, DNS TTL), with numbers checked against `lib/net/perf`.
- **Changed** topology DHCP pools to accept an optional `dns` address.
- **Tests**: `tests/tickets.test.ts` (16): each simulator incident reproduces and only the true cause's repair clears it; scoring cases. 1112 total.
- Verified: lint, typecheck, 1112 tests, `build:pages` (213 files precached). Playwright on the static export at 1280×800 and iPhone 14: solved all 15 on both, best scores survive reload, no console errors, no horizontal page overflow; screenshots reviewed.
- Known gaps: authored tickets are graded by their answer key, not an engine; a ticket in progress is not saved; long terminal lines scroll sideways on a phone.
- Next: 9.1 Gym 17 "Internet-scale".

## 2026-12-31: 9.1a Internet-scale lessons, cards and generators
- Main was level with origin and CI green; lock taken. No coverage gap outranked the box.
- **Added** `lib/net/internet.ts`: BGP best path, export policy and leaks, hijacks under longest-prefix match with ROV, DNSSEC chain status, fibre latency, 95th-percentile billing.
- **Added** 26 cards (`isc-`), 6 generators (`gen-isc-`), 5 lessons with pixel figures, and a dated `aspa` fact (still an IETF draft, checked December 2026).
- **Changed** the cards are already in the mock interview and the gym 9 deck (topic `interview`), and are assigned to gym 17 for when it opens. Coverage matrix rows for BGP and CDN/anycast updated.
- Verified: lint, typecheck, 1127 tests, `build:pages` (214 files precached). Playwright on the static export at 1280×800 and iPhone 14: the five figures in `/dev/sprites`, no console errors, no horizontal page overflow; iPhone screenshots reviewed.
- Known gaps: the lessons are not reachable in the game until 9.1c adds gym 17's town. New cards were not played through a battle on screen.
- Next: 9.1b gym 17 boss art.

## 2027-01-01: 9.1b gym 17 boss art (Anycetus)
- Main was level with origin and CI green; lock taken. No coverage gap outranked the box.
- **Added** Anycetus, an original 96×96 whale with three anycast beacons (AS-hop pips; the lit one is what `bestPath` picks) and an RPKI shield driven by `validateRoute`, resting on an undersea cable. Front and back, idle 4, attack 2, hurt 2, faint 2; evolve uses the shared white silhouette. Shown in `/dev/sprites`.
- Verified: lint, typecheck, 1137 tests, `build:pages` (214 files precached). Playwright on the static export at 1280×800 and iPhone 14: `/dev/sprites`, no console errors, no horizontal page overflow; screenshots and a full frame sheet reviewed.
- Known gaps: not in battle or the Packetdex until 9.1c.
- Next: 9.1c world and wiring.

## 2027-01-01: 9.1c gym 17 world and wiring (closes 9.1)
- **Added** the Transit Isles map (fourth region; gyms 18-19 will join it) with Peering Point (10.0.17.0/24), Route 19 ferry from Offer Spire (10.255.0.72/30), the Transit Badge, and Anycetus as leader (NETWORK/SECURITY), in the Packetdex too. The five internet lessons are now in `LESSONS` as gym 17; its deck draws the `isc-` cards and generators.
- **Fixed** the badge row clipping on iPhone at 17 badges (map and badge-get now wrap) and the desktop map nav squeezing "MOCK INTERVIEW" out of its button.
- **Tests**: gym, region, world, deck and lesson expectations extended to 17; 1137 pass.
- Verified: lint, typecheck, 1137 tests, `build:pages`. Playwright on the static export at 1280×800 and iPhone 14 with a 16-badge save: Transit Isles map, ferry, lesson 1, first battle turn; no console errors, no horizontal overflow; screenshots reviewed.
- Known gaps: the battle was not played to a win on screen, so the gym 17 badge-get screen was not looked at; gym 17 reuses the Copperfield battle background like the other gyms.
- Next: 9.2a lessons, cards and generators for gym 18.

## 2027-01-02: 9.2a modern application networking lessons, cards and generators
- Main was level with origin; lock taken. No coverage gap outranked the box.
- **Added** `lib/net/modern.ts`: NetworkPolicy evaluation, Gateway API route precedence, QUIC's 3x amplification limit, Service traffic-policy shares, L4 versus L7 gRPC balancing, HTTP/3 discovery and mesh proxy memory.
- **Added** 29 cards (`man-`), 6 generators (`gen-man-`), 6 lessons with pixel figures, and three dated facts (Gateway API, kube-proxy modes, Istio ambient; checked January 2027).
- **Changed** the cards are already in the mock interview and the gym 9 deck, and are reserved for gym 18 when it opens. Three coverage rows added.
- Verified: lint, typecheck, 1153 tests, `build:pages` (216 files precached). Playwright on the static export at 1280×800 and iPhone 14: the six figures in `/dev/sprites`, no console errors, no horizontal page overflow; iPhone screenshots reviewed (fixed one clipped label).
- Known gaps: the lessons are not reachable in the game until 9.2c. New cards were not played through a battle on screen. kubernetes.io is blocked from this environment, so the Kubernetes facts were checked through search summaries, not the pages.
- Next: 9.2b gym 18 boss art.
