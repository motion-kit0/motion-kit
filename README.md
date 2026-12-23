# Motion Kit for Claude

Ready-made motion-graphics animations for videos: titles, captions, hooks, promo and profile cards, photo collages
and transitions, in Bangla, English and 25+ other languages. Claude renders them with the bundled Remotion code
exactly as it is: it never rewrites an animation, it only puts in your words, colours and timing, so every render
looks the same.

See every animation and its variants: https://motion-kit0.web.app

Source code, every version and issues: https://github.com/motion-kit0/motion-kit

## Install

In the Code tab of the Claude desktop app (or in Claude Code), send Claude this line:

    Install the Motion Kit plugin: run `claude plugin marketplace add https://motion-kit0.web.app/marketplace.json`, then
    `claude plugin install motion-kit@motion-kit --scope user`. If `claude` is not on the PATH, use the claude
    executable whose path is in the CLAUDE_CODE_EXECPATH environment variable.

Or run the two commands yourself in a terminal:

    claude plugin marketplace add https://motion-kit0.web.app/marketplace.json
    claude plugin install motion-kit@motion-kit

Inside a Claude Code terminal session the same works as `/plugin marketplace add https://motion-kit0.web.app/marketplace.json` and
`/plugin install motion-kit@motion-kit`. Start a new session afterwards.

With git on the computer you can also add the list straight from GitHub:

    claude plugin marketplace add motion-kit0/motion-kit
    claude plugin install motion-kit@motion-kit

In claude.ai or the Claude desktop app you can add it without a terminal: open Plugins (or Customize > Plugins),
choose Add > Add marketplace, enter `motion-kit0/motion-kit`, then install Motion Kit. Plugins added there reach Claude Code
the next time you start a session.

Then ask in your own words, for example "put a BoldPunch hook on this video: Big sale today", or copy a variant's
request line from the website.

## What the computer needs

- Node.js 18 or newer, and internet for the first setup and for fonts. The first time, Claude installs the rest
  itself (the Remotion packages and a headless browser) into a short folder such as `C:\motion-kit` or `~/motion-kit`.
- Python with `rembg` only for cutouts (a person standing in front of the graphics).

## Updates

New animations come as new versions. Run `claude plugin marketplace update motion-kit` and then
`claude plugin update motion-kit@motion-kit` (or ask Claude to update the Motion Kit plugin), then start a new session.
In a terminal session you can also turn on auto-update for the `motion-kit` marketplace under `/plugin` → Marketplaces.
To turn it off or remove it in the desktop app: "+" → Plugins → Manage plugins.

## What's inside

- `skills/motion-kit/SKILL.md`: what Claude follows: the catalogue, how to pick and time animations, first-time setup.
- `skills/motion-kit/project/`: the Remotion project. Every animation is one file in `src/animations/`; sounds are in
  `public/sfx/`, demo clips in `public/demo/`, sample photos in `public/collage/`.
- `skills/motion-kit/tools/`: helper scripts for cutouts, the sound set and measuring a reference video.
- `.claude-plugin/`: the plugin manifest and icon.

## Licence

Code, documentation and sounds: MIT, see `LICENSE`. Demo clips and photos: see `CREDITS.md`.
Remotion, which renders the videos, has its own licence: free for individuals and for companies of up to 3 people;
bigger companies need a Remotion licence (https://www.remotion.dev/license).

The previews on the website were rendered with a studio sound set that is not part of this plugin, so the sounds
you get differ a little.

## বাংলায়

Motion Kit হলো video-র জন্য তৈরি motion graphics animation-এর একটা open-source plugin। Claude এর code হুবহু
ব্যবহার করে, নতুন করে লেখে না; শুধু তোমার লেখা, রং আর সময় বসায়। Install করতে উপরের লাইনটা Claude desktop
app-এর Code tab-এ পাঠাও, Claude নিজেই বসিয়ে দেবে। কোন animation কেমন, দেখো: https://motion-kit0.web.app Code আর সব version: https://github.com/motion-kit0/motion-kit
