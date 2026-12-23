---
name: motion-kit
description: Motion Kit, an open-source motion-graphics plugin for videos — text animations, titles, slogans, an AI prompt box, flower/rose text (TextGarden), word-by-word kinetic text, in Bangla, English, Arabic, Urdu, Hindi, Russian and 20+ other languages, that render identically every time. Use it whenever the user wants text, titles, a hook line, a CTA, a quote, a name, a love/wedding word, highlight words or any motion text added to a video or made as a clip, or a short promo/intro/Reel — even if they only hand over a video and say "edit koro", "text bosao", "animation dao", "title dao", "hook dao", "phool er text", "word by word", "reels banao", "motion kit" — in Bangla, Banglish or English. Decide the animation, timing, colours and keywords yourself; do not ask the user for props.
---

# Motion Kit

A Remotion project bundled in `project/` next to this file. It contains the fixed animations in the catalogue below and an
`EditPlan` composition that places them on top of the user's video at given times.

**Golden rule:** never edit the files in `src/animations/` to suit one video. Only pass props.
That is what makes every render look exactly the same. If the user wants a new look, add a new
animation file instead and list it in the catalogue below.

**Licence:** Motion Kit is open source (MIT, see `LICENSE` in the plugin folder). Videos are rendered with Remotion, which is free for individuals and for companies of up to 3 people; bigger companies need a Remotion licence: https://www.remotion.dev/license

## Work it out yourself (the user should never have to give props)

The user will say only a few words ("eta te text dao", "hook bosao", "phool er text banao", "word by word dao").
Do the rest without asking:

1. **Read the video**: length, size (16:9 / 9:16 / 1:1), and what is said or shown (look at 4-6 frames; if there is
   speech and a transcript tool is at hand, use it only to choose where lines go — never ask the user to dictate timings).
2. **Pick the animations** with the "When to use which" list below. Typical Reel: a hook at 0.2-0.5 s (`WordByWord` pop or
   `BlurSlideWords`), the main title or product reveal (`GlowTitle` / `LetterReveal`), and a CTA near the end (`WordByWord`).
   Emotional, wedding, love, lifestyle or brand-name words → `TextGarden`. Tech, AI, app or SaaS → `PromptBar` / `GlowTitle`.
3. **Write the text yourself** if the user gave none: short, in the language of the video (Bangla in Bangla script,
   not Banglish), taken from what the video is about. Show the lines to the user in one short message only if the meaning
   is unclear; otherwise just render.
4. **Choose the details**: 1-2 `keywords` (the number, the benefit, the emotional word); `palette`/`flower` to suit the
   footage (bright footage → `paper` or `box: true`; dark → `roseNoir`/`midnight`); `wordMs` 330-400; nothing overlapping;
   keep the bottom 350 px clear on 9:16.
5. **Render, check 2-3 frames yourself, then hand over** the file with a 2-3 line note of what was placed where.
   Change things only when the user asks ("aro boro", "color change", "aro fast").

Remember the user's choices in this chat (colours, style they liked) and reuse them for the next video.

## Catalogue (designed on a 1920x1080 stage, 30 fps)

Motion Kit's public catalogue, https://motion-kit0.web.app, shows a looping preview of every animation and variant below; other AI assistants read the same list at `/llms.txt`, `/llms-full.txt` and `/catalogue.json` there. A variant name copied from it (`InviteCard বাংলা`, `TextReveal blur`, `PlayerCardWide`) means that animation with the settings in the variant's request line; the words in those lines are samples, so use the user's own.

| animation | What it looks like | props | default length |
|---|---|---|---|
| `BlurSlideWords` | 2-4 short words fly in from the left with a motion-blur trail; the last word is brightest | `words: string[]`, `accent?`, `fontSize?` (120) | 2.7 s |
| `BlurSlideWordsSolid` | Same slide-in as BlurSlideWords, but every word ends fully solid white (no dimmed words); use for captions on bright footage | `words: string[]`, `accent?`, `fontSize?` (120) | 2.7 s |
| `PromptBar` | Glowing AI prompt box pops in, types the prompt, a button pops and gets clicked | `prompt`, `buttonLabel?` ("Generate"), `accent?` | 4 s |
| `GlowTitle` | Bold title rises out of blur behind a light flash; one word in accent italic; subtitle fades in | `title`, `emphasis?` (one word of the title), `subtitle?`, `accent?` | 3 s |
| `LetterReveal` | Each character sharpens out of blur, in reading order; conjuncts and Arabic joins stay whole | `text`, `accent?`, `fontSize?` (104) | 2.7 s |
| `TextGarden` | Big serif text fades in, then rose stems with thorns, serrated leaves and buds grow out of the letters; shaded roses open petal by petal and everything sways | `text` ("\n" = new line), `look?` ("realistic" default, or "illustrated" for the flat cartoon style), `palette?` (background + text: roseNoir, paper, midnight, moss, lime, mono), `flower?` (red, pink, white, yellow, peach), `textColor?`, `petal?`, `vine?` (hex colours), `density?` (1), `seed?` (1) | 5 s |
| `WordByWord` | Kinetic text from typed words. `karaoke`: a short line pops in and a highlight moves word by word; `pop`: one big word at a time | `text` (sentence ends and "\n" start a new line), `wordMs?` (380, time per word), `style?` ("karaoke" or "pop"), `keywords?` (always highlighted, 1.4× bigger), `highlight?` (#9be53c), `position?` (bottom, center, top), `maxWords?` (4), `box?`, `fontSize?` | from the text (words × wordMs) |
| `GradientTitle` | Each line wipes in through a soft mask, filled with a slowly moving colour gradient; an underline bar sweeps out, subtitle settles in | `text` ("\n" = new line), `subtitle?`, `colors?` (2-4 hex stops), `align?` (center, left), `fontSize?` | 3.5 s |
| `NeonSign` | A neon tube box draws itself, the lettering flickers on like a real sign and keeps a soft hum | `text`, `subtitle?`, `color?` (#3cf2ff), `frame?` (true), `flicker?` (true), `seed?`, `fontSize?` | 4 s |
| `TextReveal` | One title, seven entrances: `blur`, `rise`, `slide`, `zoom` (springy), `mask` (rises out of a line), `type` (typewriter with cursor), `wave` | `text`, `effect?` ("blur"), `by?` ("word" or "letter"; Bangla conjuncts stay whole), `emphasis?` (one word in accent), `subtitle?`, `accent?`, `fontSize?` | 3 s |
| `BoldPunch` | Promo punches: each word slams in on its own colour block with a flash and a short camera shake | `words: string[]`, `beatMs?` (420), `colors?` (cycled, ink colour picked automatically), `blocks?` (true), `uppercase?` (true; only scripts that have capitals), `shake?` (1), `seed?` | words × beatMs + 0.8 s |
| `PromoLockup` | Premium multi-scene kinetic-typography promo for a business or service, with real motion blur: lines fly in (zoom, from the side, from below) and lock into a tight type block, optional small vertical label beside it, a slow push-in while it holds, then the block whips away as the next scene lands; a thick ring opens from a solid dot with a name or the logo inside; a word bursts with sparks; the accent floods the frame; a closing card shows the logo, a boxed label and contact lines | `scenes` (array of `{ lines?: string[], style?: "stack" \| "ring" \| "burst" \| "logo", side?, flood?, logo?: boolean, ms?, from?, exit? }`), `cta?` (`{ label, lines?, logo? }`, up to 4 lines), `logo?` (file in `public/` or URL), `font?` (brand font file in `public/` or URL), `accent?` (#ffb400), `bg?` (#ffffff), `ink?` (#0d0d0d), `sceneMs?` (1600), `bpm?`, `sfx?` (true), `sfxVolume?` (0.6), `music?`, `musicVolume?` (0.5), `uppercase?` (true, English only), `motionBlur?` (true) | sum of scene times + 2.6 s with a CTA |
| `EditorialWords` | Magazine-style talking-head text, one short line per scene, each scene a different move: `orbit` (words ride a tilted 3D ring around the subject's head: they come out from behind on the right, cross the front, turn away on the left and pass behind small and dim; the key word is serif italic), `ribbon` (serif-italic lead words float in, the key word lands big, a shaded ribbon draws itself around it, part behind and part in front), `type` (lead words typed with a block cursor, the key word wiped open from under a block, corner brackets, small mono note), `count` (glowing mono number counts up with a meter, then glitches out), `stack` (three lines leaning down to the right: small sans pops in, big bold rises, serif italic slides in with motion blur), `drop` (centred lines drop in and bounce to rest beside a dashed corner guide), `chrome` (a short bold line, then the key word in glossy chrome italic with sparks). The ribbon is a flat satin band that twists and shades as it turns. Paper and warm-dark backgrounds alternate, with a short flash on the change | `text` (one scene per line; `*word*` = key word, else the last word), or `beats` (`{ text, kind?, background?, note?, seconds? }[]`), `background?` ("auto" \| "paper" \| "dark" \| "transparent"), `accent?` (#b8743a copper), `glow?` (#ffcf3f), `chrome?` (#c8202a), `safeZone?` (true), `sfx?` (true), `sfxVolume?` (0.6) | worked out from the text (~1.3-2 s per scene) |
| `PhotoCollage3D` | Wedding/event photo collage in 3D: side photos fly in one by one and settle on a curved wall turned toward the middle, the main photo lands in front with the title (names) and subtitle (date, place) on it; at the end the main photo grows to fill the frame for a clean cut into the next clip. Props: `photos` (files in public/ or https URLs, any aspect, cropped to fill; repeated when fewer than 7), `hero` (index of the main photo, default 0), `title?`, `subtitle?`, `frame?` ("white" / "gold" / "none"), `background?` ("blur" = main photo blurred, "dark", "paper", "transparent"), `accent?` (#d8b25a gold), `outro?` ("zoom" / "scatter" / "none"), `seconds?` (6), `sfx?`, `sfxVolume?`. Has its own whooshes, hit, sparkle and chime. |
| `PhotoCarousel3D` | Photos (or short muted video clips) on a 3D ring that turns, with a soft floor reflection and the blurred front photo as background. Opens by spinning out from the middle, then steps one photo to the front at a time with its label (or `motion: "spin"` keeps turning); title and subtitle sit under the ring; at the end the front photo grows to fill the frame. Props: `photos` (6-12 places, repeated when fewer), `labels?` (one per photo: "গায়ে হলুদ", "মেহেদি"…), `title?`, `subtitle?`, `motion?` ("step" / "spin"), `frame?` ("white" / "gold" / "none"), `background?` ("blur" / "dark" / "paper" / "transparent"), `reflection?` (true; skipped for video clips), `accent?`, `outro?` ("zoom" / "none"), `seconds?` (8), `sfx?`, `sfxVolume?`. Has its own whooshes, ticks, hit and chime. |
| `PhotoFan` | Photo tiles in a fan on an arc (side by side in 16:9, overlapping like a hand of cards in 9:16). Tiles drop in from above in a fast burst from one side to the other (or one at a time with `pace: "steady"`), each landing with a bounce, a pin-drop "ting" and a small shake, and a neon arc under them lights up as each lands; then the fan breathes and the title fades in underneath; at the end the middle tile fills the frame (or all tiles fall away). Props: `photos` (3-11; .mp4/.mov/.webm play muted), `title?`, `subtitle?`, `order?` ("left" default / "right" / "center" / "sides": which tile lands first), `pace?` ("fire" default = rapid burst / "steady"), `spread?` (degrees each side), `frame?` ("white" / "gold" / "none"), `background?` ("glow" / "blur" / "dark" / "paper" / "transparent"), `accent?` (arc and glow colour, purple by default; gold `#e0a63a` suits weddings), `outro?` ("zoom" / "fall" / "none"), `seconds?` (6, longer by itself when many tiles), `sfx?`, `sfxVolume?`. Own sound: a different pin-drop ting per tile (`sfx/pin-1..5.wav`, water-drop plinks from the user's collection; `pin-last.wav`, a bell), a thud on the last tile (`sfx/drop.wav`), whoosh, chime. |
| `ClipTransitions` | Joins two or more clips (photos or videos) with a transition at each join: `whip` (fast pan with real directional motion blur), `zoom` (punch in with a flash), `glitch` (RGB split, shifted slices, blocks, glitch sound), `cube` (3D cube turn), `flash` (exposure burn and light leak), `spin` (rotating swap), `iris` (circle opens with a glowing ring), `bars` (staggered strips slide in). Props: `clips` (list of files; each may be `{src, start?, seconds?}`: `start` = second inside a video to start from, `seconds` = how long that clip holds), `style?` (one name, a list with one per join, or "auto" = a different one each time), `direction?` ("left" / "right" / "up" / "down", or a list; varies by itself when left out), `hold?` (1.2 s per clip), `speed?` (0.5 s per transition), `accent?` (flash, ring and glitch colour), `clipAudio?` (false; true plays the videos' own sound, crossfaded at each join), `showNames?` (a small name tag, for previews), `sfx?`, `sfxVolume?`. Length = the sum of the holds. Has its own sound per style. |
| `ProfileCard` | Athlete / speaker / team profile cards over each person's clip, one after another (sports-promo style): a thick red V of light sinks in from the top behind the head (every second person gets a fiery orange edge), a dark glass card rises, a glowing brand title types in through scrambled symbols, then the name, a red italic tag and a short line fading in; a red flash with torn slices cuts to the next person. Props: `people` (list of `{name, tag?, about?, src?, start?, cutout?, scale?}`; `src` = that person's clip or photo, `cutout` = the same clip with only the person kept (WebM with alpha from `tools/cutout.py`, or a PNG) so the person stands in front of the card, `scale` = shrink a close-up, e.g. 0.7), `brand?`, `accent?` (red), `accent2?` (the warmer edge), `seconds?` (1.43 per person, as in the reference; give 2-3 for a longer `about`), `fit?`, `clipAudio?` (false), `transparent?`, `sfx?`, `sfxVolume?`. Sound: whoosh down, key taps on the brand, soft swish on the line, zap, hit and glitch on each flash. | people × 1.43 s |
| `PixelTitle` | Talking-head "What is X?" title: the shot whips in with a warm red grade, a handwritten white lead ("What is") and a thin glowing orange neon word ("Creatine") type in with red pixel clusters flickering beside them; two red pixel blocks at the top drift together and burst into a red pill question ("What's it used for?") that opens from the middle with a small overshoot, while a red outline echo of the head lifts above it. Props: `word`, `lead?`, `label?`, `labelAt?` (2.13 s), `y?` (0.55, height of the word), `src?` / `start?` (the speaker's clip; a built-in demo clip when left out), `cutout?` (same clip, person only: needed for the head echo), `outline?` (true), `head?` (`[x, y, halfWidth]` of the head, 0-1 of the frame), `accent?`, `seconds?` (4), `fit?`, `clipAudio?` (true), `transparent?`, `sfx?`, `sfxVolume?`. Sound: swish and glitch in, key taps on the word, whoosh up and pop on the pill, shimmer on the echo. | 4 s |
| `PillBoost` | Three-beat hook (supplement-ad style): a pink flash and the shot starts zoomed in; a cream-to-red pill pops up with a black handwritten word already on it ("Looking") and red pixel blocks fly off it; a white line follows word by word (`*star*` one word for bold); the shot pulls back and a huge italic cream-to-red word ("BOOST") is revealed left to right through a burst of red blocks, with a gold ? or ! and a glowing red heart beside the head and a warm rim glow around the speaker. Props: `script`, `big`, `line?`, `doodle?` ("question" / "exclaim" / "none"), `blob?` (the heart, true), `head?` (`[x, y, halfWidth]`), `src?` / `start?`, `cutout?` (person only: for the rim glow), `accent?` (red), `accent2?` (orange where the big word turns red), `y?` (0.54, height of the white line), `seconds?` (3.4), `fit?`, `clipAudio?`, `transparent?`, `sfx?`, `sfxVolume?`. Sound: swish in, pop and glitch on the pill, key taps on the line, whoosh out on the pull-back, pop on the mark, a tap per letter and a hit on the big word. | 3.4 s |
| `PhotoPopCaption` | "Places you can't miss" list hook: a soft pink flash, the lead drops in word by word while the whole line settles from big into place, photo cards fly in from the corner and land in a stack beside the speaker with a warm flare and sparks, a huge tall condensed word ("GYMS") glows from red to white BEHIND the head with a tiny word after it ("in"), then a handwritten place name writes across the chest and a thin arrow draws to it. Props: `lead`, `big`, `small?`, `script?`, `photos?` (1-4 pictures), `side?` ("left" / "right"), `src?` / `start?`, `cutout?` (person only: puts the big word behind the head), `scale?` (shrink the shot, e.g. 0.8, so the head sits under the big word), `accent?`, `y?` (0.3, centre of the big word), `seconds?` (4.5), `fit?`, `clipAudio?`, `transparent?`, `sfx?`, `sfxVolume?`. Sound: swish in, a tap per word, a shutter and sparkle per card, shimmer on the big word, pop on the small word, soft swish on the handwriting and the arrow. | 4.5 s |
| `LightningSurge` | Power-up moment for a person standing in the shot (sports / gym promo): a white flash, then lightning crawls over the body: a white-hot bolt from the head down one side to the feet that swells and strikes again, orange crackles over the chest and legs, sparks on the floor, a thin red tendril rising from the head and a jagged orange line along the person's outline, over a red-pink grade with a white V of light behind them, and a handwritten name with a soft blurred line under it. It ends in a white burst, so the next clip (e.g. `PlayerCard`) can cut in from white. Props: `name?`, `sub?`, `src?` / `start?` (a built-in demo clip when left out), `cutout?` (person only: the V goes behind the person and the outline crackles), `head?` (`[x, y, halfWidth]`), `feet?` (0.93, height of the feet), `side?` (-1 = the bolt runs down the left side on screen, 1 = right), `scale?` (shrink the shot, e.g. 0.7, so the name fits under the feet; the demo uses 0.7), `beams?` (true), `burst?` (true), `accent?` (orange), `seconds?` (1.5), `fit?`, `clipAudio?`, `transparent?`, `sfx?`, `sfxVolume?`. Sound: thunder on the flash, sparks, an electric arc and a zap on the strikes, a shockwave on the burst. | 1.5 s |
| `SocialBadge` | A glossy red profile badge curved round a big dark ball, seen from close up (social / brand intro): it swings in from the left with motion blur and settles, with an avatar (a logo, or the name's initials handwritten), the name in a serif with a round tick, a smaller line and white stars; a red ring sweeps over the top of the ball, small app tiles with red dots sit below, and it ends in a white flash. No clip needed. Props: `name`, `sub?`, `stars?` (3), `avatar?` (a square logo or photo), `verified?` (true), `accent?` (red), `flash?` (true), `seconds?` (2), `transparent?`, `sfx?`, `sfxVolume?`. Sound: a cinematic whoosh as it spins in, a soft notification ding as it lands. | 2 s |
| `PlayerCard` | Hero shot with a collectible player card (sports / gym promo): the picture blooms in from white with a vertical smear; a card with a rating, a short word, the person's photo and name hangs over their head (gold trim, a red electric crackle round its edge as it lands, a slow 3D sway and a lens glint); two more cards peek in at the edges, a huge condensed serif word sits at the top behind everything, smoke curls round the legs and a handwritten name signs it off, in a high-key pink grade with a white V of light. The card is an original shape, not any game's card. Props: `name`, `rating?` ("99"), `position?` ("PRO"), `title?` (the big word), `signature?`, `photo?` (picture on the card; left out = a still of the person from the clip), `src?` / `start?`, `cutout?` (person only: the light and the big word go behind them), `head?`, `feet?`, `scale?` (e.g. 0.7 to leave room for the card over the head; the demo uses 0.7), `cards?` (true), `fog?` (true), `beams?` (true), `accent?` (gold), `seconds?` (3), `fit?`, `clipAudio?`, `transparent?`, `sfx?`, `sfxVolume?`. Sound: a deep boom on the bloom, sparks on the crackle, a swish as the side cards slide in, wind under the smoke, a shimmer on the glint. | 3 s |
| `InviteCard` | Name pill that turns into a glass invite card over a talking head (Reels hook / offer / invite): a white flash, a white rounded photo of the speaker pops up on the chest and slides to the left end of a dark red pill that opens beside it (first name in white, the rest typing in red); a second later the pill swells into a frosted red glass card: an app icon with a small orange label, a title typing in (each letter lands red-hot and cools to white), a row with a gem icon, two lines and an orange label, a dark and a red button; warm light drifts through the glass and at the end a finger dot taps the red button. Dark red low-key grade on the clip, warm lights behind the person. Props: `name`, `title?`, `tag?`, `item?`, `itemSub?`, `itemTag?`, `yes?` ("Join now"), `no?` ("Later"), `photo?` (square picture on the pill; left out = the person from the clip, or initials over someone's video), `logo?` (picture for the card's icon; left out = a red sparkle), `icon?` (picture in the row; left out = a red gem), `card?` (true; false = only the name pill, 2.5 s), `cardAt?` (1.35 s), `tap?` (true), `y?` (0.642: height of the pill and the card's middle), `src?` / `start?`, `cutout?` (person only: warm lights behind them and the photo on white), `head?`, `accent?` (red), `grade?` (true), `bokeh?` (true), `flash?` (true), `seconds?` (4), `fit?`, `clipAudio?`, `transparent?`, `sfx?`, `sfxVolume?`. Sound: a bubble pop for the photo, a swoosh as the pill opens, soft keys while the words type, a notification as the card arrives, a click on the tap. | 4 s |
| `KineticStack` | Kinetic typography: every line sized to the same width so it reads as one justified block (white / accent / outline lines), lines whip in from alternating sides with motion blur, the stack leans and drifts, then whips out | `text` ("\n" = lines; otherwise split into 1-2 words per line), `accent?`, `uppercase?` (true, English only), `tilt?` (-4) | 4 s |

`accent` is any CSS colour, default `#9be53c`. Every animation fades out in its last 12 frames.
Keep text short: BlurSlideWords up to ~3 words, titles up to ~5 words, prompts up to ~45 characters.

When to use which:
- Opening hook or three-beat slogan → `BlurSlideWords`
- Showing an AI or app feature, "what you type" → `PromptBar`
- Main title, product name or reveal → `GlowTitle`
- A short statement, Bangla or English → `LetterReveal`
- A soft, artistic title, quote, name or love/lifestyle/brand word → `TextGarden`
- A key line shown word by word (hook, tip, CTA) → `WordByWord` (karaoke under the speaker; pop for short, punchy Reels)
- Colourful, clean brand or channel title, intro or chapter card → `GradientTitle`
- Night, party, gaming, music, restaurant, "live" or event text → `NeonSign`
- General title or statement where a specific entrance fits the mood → `TextReveal` (mask/rise = clean, blur = dreamy, slide = fast, zoom = playful, type = tech/news, wave = fun)
- Sale, offer, countdown, hype or fast promo beats → `BoldPunch` (one word per beat, on the music)
- Quote, slogan or punchline of 3-6 words that should fill the screen → `KineticStack`
- Event photos to walk through one by one (wedding day parts, a portfolio, products, a team) → `PhotoCarousel3D`: one short `labels` entry per photo; `PhotoCollage3D` instead when they should appear all together; `PhotoFan` when they should drop in one by one and sit together in an arc (album intro).
- Several clips or photos to join one after another (a montage, event highlights, a product run, "transition dao") → `ClipTransitions`: pick `style` from the mood (whip/zoom/glitch for fast, energetic edits; flash/iris for weddings and soft moments; cube/bars for tech or promo), use `start`/`seconds` per clip to take the best part of each video, and `clipAudio: true` when the clips' own sound matters.
- Talking-head Reels with a person on camera (fitness, food, travel, product explainers) → the overlay captions: `ProfileCard` to introduce people one by one (athletes, speakers, a team), `PixelTitle` for "What is X?" topic titles, `PillBoost` for a three-beat hook ending on one huge word, `PhotoPopCaption` for "places / things you can't miss" with photos beside the speaker, `InviteCard` to introduce the speaker by name and then pitch an offer, an invite or a gift on a glass card that ends on a tapped button (`card: false` for just the name pill). For a sports or gym promo, chain `SocialBadge` → `LightningSurge` → `PlayerCard`: each ends or starts on white, so they cut together like the reference reel; `LightningSurge` and `PlayerCard` want a full-body standing shot (give `head` and `feet`, and `scale` about 0.7 when the person fills the frame). Pass the speaker's clip as `src` (or use them in EditPlan over the video); without `src` they play the demo clips in `public/demo` (free Pexels clips), only for previews; over a video in EditPlan without `src` / `cutout` they never draw the demo person. For graphics BEHIND the person (the ProfileCard card, the PhotoPop big word, the PixelTitle head echo, the PillBoost rim glow, the light V and outline crackle of LightningSurge, the PlayerCard big word, the InviteCard warm lights) first cut the person out: `python tools/cutout.py <clip.mp4> public/<name> [--from 2.5] [--to 7]` (needs `pip install rembg` and its person model `u2net_human_seg.onnx`, ~176 MB, downloaded once into `~/.u2net`; ask before downloading), then pass `src: "<name>.mp4"` and `cutout: "<name>.cutout.webm"`. Give `head: [x, y, halfWidth]` when the speaker's head is not near the default place. In a 16:9 or 1:1 frame pass `fit: "column"` to keep a phone clip upright in the middle with blurred sides (the `...Wide` compositions do this).
- Wedding, holud, mehndi, birthday or event photos to show together, a photo intro or recap → `PhotoCollage3D`: copy the photos into `public/` (a folder per job), put the best one first or set `hero`, names as `title`, date/place as `subtitle`; gold frame for weddings. Never use the sample photos in a real job.
- Talking-head Reels/Shorts lines, creator or "how I made this" style, an editorial/magazine look → `EditorialWords`: 3-7 short lines, mark one key word per line with `*stars*`; a line with a number (10x, 3 steps, ৫০%) becomes a count scene by itself. Scene order when no `kind` is given: orbit first, then ribbon, stack, chrome, type, drop, orbit… (a number line is always count). Over footage pass `background: "transparent"`; on 9:16 it keeps clear of the Reels buttons and caption.
- A whole short promo for a shop, studio, agency or service (what we do, offers, then contact) → `PromoLockup`: 4-6 scenes, stack lines 1-3 words each, ring and burst for one short word (up to ~8 letters) plus a small second line, `flood: true` on the scene where the energy lifts. On top of footage pass `transparent: true` and `ink: "#ffffff"` (no flood is drawn then).

`PromoLockup` text tricks: `*word*` colours a word with the accent; `"Kinetic {type|and motion}"` puts a small two-line stack beside the big word (premium lockup look); a line that is only `{a|b}` becomes two normal lines. Give a scene its own `ms` to vary the pace (e.g. 1200 for a quick beat, 2000 for the main offer).
Motion rules taken from a measured reference: a block stays centred while it builds (earlier lines slide up as new ones land);
lines land in about 7 frames with a hard ease-out, the first one pops up from small, the next come from below, the left, below, the right,
above (`from: ["pop","below","left","right","above"]` per line to choose); holds stay still; a block leaves by `exit`
"drop", "spin", "left", "dot" (shrinks into an accent dot that opens into the next ring; chosen automatically before a ring) or "cut".
In a ring, `"Logo|Motion|3D"` makes the words take turns (new one pushed in from the right, the second line stays). `bpm` (the music's tempo)
snaps scene lengths to whole beats and lands lines on half beats.
Sound: every animation has its own sound effects, cued to the same frames as its moves, so they stay in sync when text, scenes or `ms` change.
The files are in `project/public/sfx/` (sources in `SOURCES.txt`): all synthesized for Motion Kit except the CC0 Kenney pins, and free to use and share. `sfx/own/` keeps the base synthesized set and the Kenney pins in `sfx/own/kenney/`. Names by job: `whoosh-left/right/up/down/out`, `swish-1..3`, `swish-soft`, `passby-1..3`
(lines flying past), `pop`, `pop-1..4`, `tap-1..3`, `tick`, `click`, `key-1..4` (typing), `notify`, `hit`, `impact`, `thud`, `drop`,
`punch-1..4`, `pin-1..5`, `pin-last`, `chime`, `shimmer`, `sparkle`, `bells`, `magic`, `riser`, `glitch`, `zap`, `hum`, `shutter`,
`thunder`, `arc` (an electric arc), `spark`, `shock` (a shockwave), `spin` (a big cinematic whoosh), `boom`, `wind`, `bubble` (a bubble pop), `slide` (a swoosh), `card` (a soft notification), `press` (a button click).
What each animation plays: PromoLockup — whoosh in the line's direction, pop on the first word and the dot, hit on the ring, burst and flood,
riser into the flood, sparkle, chime on the logo. EditorialWords — ticks on words, whooshes on ribbon and wipe, riser, ticks and hit on the count.
PhotoCollage3D — a whoosh per side photo, hit, sparkle and chime on the main one; PhotoCarousel3D — whoosh and tick per step, hit and chime. PhotoFan — pin per tile, drop on the last, chime on the title.
ClipTransitions — a sound per style (directional whoosh for whip, whoosh and hit for zoom, glitch, riser and sparkle for flash, whoosh and pop for iris). BlurSlideWords — a swish per word, shimmer at the end.
PromptBar — pop, key strokes while typing, click and notify on the button. GlowTitle — riser, impact, shimmer. LetterReveal — magic, shimmer.
TextGarden — magic as it grows, bells when it blooms. WordByWord — a pop (pop style) or soft tap (karaoke) per word, louder on key words.
GradientTitle — swish per line, soft swish, tick. NeonSign — electric zaps as it flickers on, a low hum. TextReveal — keys (type), pops (zoom),
swishes (slide/rise/mask), magic (blur/wave), shimmer on the subtitle. BoldPunch — impact on the first and last word, punches between.
KineticStack — a pass-by whoosh per line, thud, whoosh out.
LightningSurge — thunder, sparks, arc and zaps on the strikes, shock on the burst. SocialBadge — spin whoosh, notify. PlayerCard — boom, spark, swish, wind, shimmer. InviteCard — bubble, slide, keys, card, press.
`sfx: false` turns them off; `sfxVolume` (0.6) — use about 0.35 over a talking video so the voice stays clear. `music` (PromoLockup; a file in public/ or an https URL,
loops with a short fade in and out) and `musicVolume` (0.5) add the user's own music; set `bpm` to its tempo. Never download music for the user:
use only music they give you. EditPlan keeps the user's video sound and each item's own sfx (pass `sfx: false` in an item's props to mute it). Compositions: `PromoLockup` (9:16), `PromoLockupWide` (16:9), `PromoLockupBangla` (9:16), `PromoLockupBrand` (sample logo `public/sample-logo.svg`, blue accent).

**Logo, brand kit and brand font (PromoLockup):**
- Logo: copy the user's file into `public/` (PNG with transparency or SVG is best; JPG works but shows its box) and pass `logo: "theirlogo.png"`. It then appears in a `style: "logo"` scene (logo pops in with a light shine, lines under it), inside a ring with `logo: true` (ring turns white inside), and on top of the CTA card (turn off with `cta.logo: false`). On dark footage use a light version of the logo.
- Brand kit (PDF, image, website or a list of colours): read the brand colours yourself and pass them as `accent` (main brand colour), `bg` (light brand colour or white) and `ink` (dark text colour). Text that sits on the accent switches to black or white by itself, so any brand colour stays readable.
- Brand font: copy the font file (`.ttf`, `.otf`, `.woff2`) into `public/` and pass `font: "Brand-Bold.ttf"`; text is measured with the real font so it still fits. Letters the brand font does not have (Bangla, Arabic, Hindi…) fall back to our best font for that script. If the user only names a font, ask for the file (or use the closest default).

`TextGarden` is not on the 1920x1080 stage: it fits itself to any size, so it looks right in 9:16 too
(compositions `TextGarden` 1920x1080 and `TextGardenVertical` 1080x1920). Keep it to 1-4 words per line, up to 2 lines.
The same `text` + `seed` always grows the same garden; change `seed` for a different arrangement.

`GradientTitle`, `NeonSign`, `TextReveal`, `BoldPunch`, `KineticStack`, `PromoLockup`, `EditorialWords`, `PhotoCollage3D`, `PhotoCarousel3D`, `PhotoFan`, `ClipTransitions`, `ProfileCard`, `PixelTitle`, `PillBoost`, `PhotoPopCaption`, `LightningSurge`, `SocialBadge`, `PlayerCard` and `InviteCard` also fit themselves to any size and work in 9:16
(compositions named after each, plus a `...Bangla` 9:16 version of each; `PromoLockup`, `EditorialWords`, `PhotoCollage3D` and `PhotoCarousel3D` are 9:16, with `PromoLockupWide`, `EditorialWordsWide`, `PhotoCollage3DWide`, `PhotoCarousel3DWide` and `PhotoFanWide` at 16:9, plus `PhotoFan` / `PhotoFanBangla` at 9:16; `ClipTransitions` is 9:16 and `ClipTransitionsWide` 16:9, with no Bangla version since it has no text; `ProfileCard`, `PixelTitle`, `PillBoost`, `PhotoPopCaption`, `LightningSurge`, `SocialBadge`, `PlayerCard` and `InviteCard` are 9:16 with `...Bangla` and `...Wide` versions; Bangla and other joined scripts are never cut inside a word).

**Languages:** every animation takes text in any of these languages, also mixed in one line. Just pass the text as
it is (real script, not romanised); the language, the font, right-to-left direction and safe line spacing are picked
automatically (`src/lang.ts`), and only the font files the text needs are downloaded at render time.

| Language | Sans / Display / Serif (TextGarden) |
|---|---|
| English, Turkish, Spanish, French, German, Indonesian… (Latin) | Inter / Inter / DM Serif Display; PromoLockup Montserrat |
| Vietnamese | Inter / Inter / Noto Serif Display (extra line space for stacked tone marks) |
| Russian, Ukrainian (Cyrillic), Greek | Inter / Inter / Noto Serif Display (Greek capitals drop accents) |
| Bangla | Hind Siliguri / Anek Bangla / Tiro Bangla |
| Hindi, Marathi, Nepali (Devanagari) | Hind / Anek Devanagari / Tiro Devanagari Hindi |
| Punjabi (Gurmukhi) | Anek Gurmukhi / Anek Gurmukhi / Tiro Gurmukhi |
| Gujarati | Hind Vadodara / Anek Gujarati / Noto Serif Gujarati |
| Odia | Anek Odia / Anek Odia / Noto Serif Oriya |
| Tamil | Hind Madurai / Anek Tamil / Tiro Tamil |
| Telugu | Hind Guntur / Anek Telugu / Tiro Telugu |
| Kannada | Noto Sans Kannada / Anek Kannada / Tiro Kannada |
| Malayalam | Noto Sans Malayalam / Anek Malayalam / Noto Serif Malayalam |
| Sinhala | Noto Sans Sinhala |
| Arabic (right-to-left) | Cairo / Cairo / Amiri |
| Persian / Farsi (right-to-left) | Vazirmatn / Vazirmatn / Amiri |
| Urdu (right-to-left, Nastaliq) | Noto Nastaliq Urdu (animated word by word, tall line spacing) |
| Hebrew (right-to-left) | Heebo / Heebo / Frank Ruhl Libre |
| Thai | Noto Sans Thai / Kanit / Noto Serif Thai |
| Lao, Khmer, Myanmar (Burmese) | Noto Sans Lao / Khmer / Myanmar |
| Chinese (Simplified / Traditional) | Noto Sans SC / TC, Noto Serif SC / TC |
| Japanese | Noto Sans JP / Noto Serif JP |
| Korean | Noto Sans KR / Noto Serif KR |
| Armenian, Georgian, Amharic (Ethiopic) | Noto Sans of each |

Text never breaks: conjuncts (Bangla, Hindi, Tamil…) stay whole, Arabic and Persian letters stay joined even when
animated letter by letter, right-to-left text moves in from the right, and Thai, Lao, Khmer, Myanmar, Chinese and
Japanese (no spaces) are split into real words. Long lines shrink to fit the frame. Urdu is read only as whole words.
For BoldPunch give one word per beat even in Thai/Chinese/Japanese (split the sentence yourself). Write the text in the
language of the video; if the user says "English e dao" / "Arabic e dao", just change the text (same props).

`WordByWord` also fits itself to any size and stays above the bottom 350 px on 9:16. It does not listen to the audio:
the user types the words and the timing comes from `wordMs`. To line it up with speech, place the item at the moment
the line is said and tune `wordMs` (e.g. 300 for fast talkers). Compositions `WordByWord` (9:16 Bangla) and `WordByWordPop` (16:9).

## Study a reference video (when the user sends one to match)

Do not copy its words, names, logos or exact scene order; learn its motion rules and build or tune our own animation.
1. With the user's OK, download it to a scratch folder (e.g. `yt-dlp`), never into the project.
2. Measure it: `python -I tools/motion_probe.py <video> <out_dir> ref` (speed, direction, zoom and rotation per frame,
   moves and holds, background changes, and audio tempo and onsets; saves `ref-motion.png` and `ref-summary.json`) and
   `python -I tools/element_tracker.py <video> <out_dir> ref` (for each move: where the element comes from or goes to,
   start size vs end size, easing, and a frame strip `ref-move-NN.png`). Needs `opencv-python`, `numpy`, `librosa`, `matplotlib`.
3. Look at the strips yourself: big fast moves can fool optical flow, so trust the strips over the numbers when they disagree.
4. `python -I tools/make_sfx.py <project>/public/sfx/own` remakes the base synthesized sound set (only needed to change the sounds).
5. Render ours, run the same two tools on it, compare (move length in frames, peak speed, hold zoom), fix and repeat.

## Setup (once per machine — do it yourself, silently)

Before the first render on a machine, check for an existing working copy (e.g. `C:\motion-kit`, `D:\motion-kit`, `~/motion-kit`)
with `node_modules`; use it if it exists and its `src/` matches `project/src/` (copy `project/src` over it if not; if `package.json` differs, copy it too and run `npm install`). Also copy everything in `project/public/` into its `public/`: `sample-logo.svg`, the `sfx/` sounds, the `collage/` sample photos (for PhotoCollage3D, PhotoCarousel3D, PhotoFan and ClipTransitions) and the `demo/` clips some animations show by default. That way new or changed files arrive after an update; leave the user's own files in `public/` alone.
Otherwise:

1. Copy `project/` to a working folder with a **short path** (Windows: e.g. `C:\motion-kit` or `D:\motion-kit`).
   Long paths (over ~200 characters) make Chrome and FFmpeg fail with `spawn ... ENOENT` or `read ENOTCONN`.
   If that folder already exists with `node_modules`, reuse it.
2. In that folder: `npm install`, then `npx remotion browser ensure`. Needs Node.js 18+ and internet the first time; renders also need internet, because each language's font is fetched from Google Fonts when the text needs it.
   If the environment cannot install npm packages, tell the user to run this in Claude Code or Cowork on their computer.

## Put animations on a video

1. Copy the user's video into `public/` (e.g. `public/input.mp4`).
2. Read its length and size:
   `npx remotion ffprobe -v error -show_entries format=duration:stream=width,height -of default=nw=1 public/input.mp4`
3. Plan where each animation goes (use the transcript if there is speech; keep animations from overlapping).
4. Write `props.json` (UTF-8 **without BOM**; PowerShell's `Set-Content` adds one, so write it with Node or the Write tool):

```json
{
  "video": "input.mp4",
  "duration": 12.5,
  "width": 1920,
  "height": 1080,
  "items": [
    { "animation": "BlurSlideWords", "start": 0.3, "props": { "words": ["Plan.", "Build.", "Launch."] } },
    { "animation": "PromptBar", "start": 3.5, "props": { "prompt": "Design a launch video for my app" } },
    { "animation": "GlowTitle", "start": 8, "duration": 3.5, "props": { "title": "Meet Nova", "emphasis": "Nova", "subtitle": "Your AI teammate" } }
  ]
}
```
   `start` and `duration` are seconds. `duration` per item is optional (defaults above). `width`/`height` should match the video.
   For 9:16 video the 1920x1080 stage is scaled to fit the width, so text gets smaller; raise `fontSize` if needed.
   Omit `video` to render the animations on their own dark background.
5. Render: `npx remotion render src/index.ts EditPlan out/final.mp4 --props=props.json`
6. Check before handing over: pull 2-3 frames and look at them, e.g.
   `npx remotion ffmpeg -y -ss 4 -i out/final.mp4 -frames:v 1 -vf scale=960:-1 out/check.png`

## Other outputs

- One animation alone: `npx remotion render src/index.ts GlowTitle out/title.mp4 --props='{"title":"...","emphasis":"...","subtitle":"..."}'`
  Every animation in the catalogue has a composition of the same name (BlurSlideWordsSolid included).
- Transparent overlay for Premiere/CapCut etc.: add `"transparent": true` to the props and render with
  `--codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png` to a `.mov` file.
- All animations in a row: composition `Showcase` (37 s).
- Live preview for the user: `npx remotion studio src/index.ts`.

## Troubleshooting

- `spawn ... ENOENT` or `read ENOTCONN` on Windows → the project path is too long; move it to a short path.
- `Unexpected token '﻿'` / JSON error in package.json or props.json → the file has a BOM; rewrite it without one.
- Remotion's bundled `ffmpeg` has no test-pattern filters (`testsrc`); use real footage or a still image with `-loop 1`.
- Remotion is free for individuals and companies of up to 3 people; larger teams need a Remotion company license.
