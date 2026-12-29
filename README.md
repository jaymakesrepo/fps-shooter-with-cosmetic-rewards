# fps-shooter-with-cosmetic-rewards

**Slackwater** is a first-person battle royale that runs in a web browser. Twenty divers drop in brass bells onto a seabed the tide has left dry. The sea comes back in a ring, and the last one dry wins.

Your bag holds ten things: a knife, guns, small and big shields, kelp wraps, med kits, depth charges and breakwaters. What you find goes into it as you walk over it, and when it is full you choose what to swap.

Dive solo against 19 rivals, or in a crew of four against four other crews. In a crew, a diver who runs out of health goes down first, and a crewmate can still help them up. Every diver but you is a bot, your crewmates included.

Win a dive and you choose a prize, such as a rainbow knife or a gold gun. There are sixty to collect: painted guns and knives, bells, suits, trails and victory moves. A new challenge every day earns a bonus prize.

You can also choose who you are. Juno Reef and Wick are there from the start, and six more people join you as you dive, win and finish daily challenges, each with a face, hair and clothes of their own. Wins unlock five octopus skins too.

Every three months a new season brings its own light, weather and ten prizes. Every dive earns points towards them. All prizes are for looks only: none makes you stronger, and there is nothing to buy.

Made with Claude Code.

## Play it on your computer

There is nothing to build or install. Serve this folder and open it in a browser:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000. You need a browser with WebGL 2. The lettering comes from Google Fonts.

## Sign in with Claude

When the game runs as an artifact on claude.ai, the title has a "Sign in with Claude" button. Say yes, and your prizes, wins and season are saved to your Claude account, so you have them on every device. You also get a line on the shared wins board, which you can hide.

The game never asks for a password and never sees your email. Until you sign in, and anywhere outside Claude, your progress stays in your browser and the board shows only your own line.

## Settings

**Graphics** can look after itself, or you pick Fast, Balanced, Best or your own mix of shadows, smooth edges, glow and more. Quality sets how fine the picture is, from 720p to 2160p. The FPS limit goes from 30 to Unlimited, which means as many as your screen can show, and the FPS can be on screen while you play. If a choice is too much for the device, it goes back to Automatic by itself.

**Online** has a region to show next to your name on the wins board, and a low data setting that fetches the board only when you open it. Dives run on your own device against bots, so there is no server to pick, no lag, and no video stream with a bitrate.

## Controls

| Key | Does |
| --- | --- |
| W A S D, mouse | Move, look |
| Left / right mouse button | Fire / aim |
| Shift, C, Space | Sprint, crouch or slide, jump |
| 1 to 9 and 0 | The ten places in your bag: hold a weapon, or use the thing |
| 4 twice | Change to another knife you own |
| R, V | Reload, quick knife |
| E, F, G, Q | Pick up, open or help a crewmate up, heal or shield up, depth charge, breakwater |
| Z or middle mouse button | Show your crew where to go, or who to go after |
| T, M, Esc | Look at your weapon, chart, pause |

Touch screens and gamepads work too.

## What is where

| Path | What it holds |
| --- | --- |
| `index.html`, `style.css` | The page, menus and on-screen display |
| `src/app.js` | Runs everything: loading, menus, camera, winning and losing |
| `src/game.js`, `src/bots.js` | The rules of a match and the bots, with no drawing |
| `src/nav.js`, `src/snags.js` | Where bots can walk, and the spots where they have to climb |
| `src/data.js` | Weapons, prizes, skins, crews and difficulty |
| `src/daily.js`, `src/board.js`, `src/rewards.js`, `src/save.js` | Daily challenge, wins board, prize screens and saved progress |
| `src/season.js`, `src/levels.js`, `src/weather.js`, `src/drift.js` | Seasons: their prizes and levels, and how the bay looks in each |
| `src/account.js` | Signing in with Claude |
| `src/options.js`, `src/picture.js`, `src/post.js` | The settings, how much is drawn and how often, and the finishing touches on the picture |
| `src/terrain.js`, `src/world.js`, `src/sea.js`, `src/growth.js` | The seabed, wrecks, water and plants |
| `src/guns.js`, `src/divers.js`, `src/octo.js`, `src/view.js` | Weapons, divers, octopus skins and what you hold in front of you |
| `src/cast.js`, `src/people.js`, `src/person.js`, `src/hands.js` | The people: what each one wears, bodies and faces, how hair and cloth move, and their hands |
| `src/clay.js`, `src/tailor.js` | Soft shapes and cloth, which the people are made of |
| `src/audio.js` | All sound and music, made in code |
| `vendor/` | [three.js](https://threejs.org) and its licence |

## Tests

The matches need only Node 22. The page tests also need [Playwright](https://playwright.dev) with Chromium.

```bash
cd tests
node --import ./reg.mjs match.test.mjs 3
node --import ./reg.mjs crew.test.mjs 1 3
node --import ./reg.mjs bag.test.mjs
node --import ./reg.mjs season.test.mjs
node --import ./reg.mjs people.test.mjs
```

`links.mjs` walks every path the bots use and writes `src/snags.js`. Run it with `write` after changing the seabed or the wrecks.

For the page tests, leave the server running in one terminal:

```bash
cd tests && node server.mjs
```

and run any of them in another, for example a whole win and loss on a tablet-sized touch screen:

```bash
cd tests && node full.mjs tablet 1180 745 1
```

`crew.mjs` plays a dive with a crew step by step, `soak.mjs` plays whole dives by itself, `keys.mjs`, `pad.mjs` and `touch.mjs` cover the controls, `messages.mjs`, `title.mjs` and `opening.mjs` the layout, `people.mjs` choosing who you are, `prizes.mjs`, `board.mjs` and `midnight.mjs` the rewards, `signin.mjs` signing in with Claude, `settings.mjs` every setting. Pictures go to `tests/out/`.
