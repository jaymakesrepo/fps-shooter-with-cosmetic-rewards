# fps-shooter-with-cosmetic-rewards

**Slackwater** is a first-person battle royale that runs in a web browser. Twenty divers drop in brass bells onto a seabed the tide has left dry. The sea comes back in a ring, and the last one dry wins.

Your bag holds ten things: a knife, guns, small and big shields, kelp wraps, med kits, depth charges and breakwaters. What you find goes into it as you walk over it, and when it is full you choose what to swap.

Dive solo against 19 rivals, or in a crew of four against four other crews. In a crew, a diver who runs out of health goes down first, and a crewmate can still help them up. Every diver but you is a bot, your crewmates included.

Win a dive and you keep a rainbow knife or a gold gun. More wins unlock octopus diver skins, and a new challenge every day earns a bonus prize. All of it is for looks only: no prize makes you stronger.

Made with Claude Code.

## Play it on your computer

There is nothing to build or install. Serve this folder and open it in a browser:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000. You need a browser with WebGL 2. The lettering comes from Google Fonts.

The shared wins board only works when the game runs as an artifact on claude.ai. Anywhere else you see just your own line, and your prizes are kept in your browser.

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
| `src/terrain.js`, `src/world.js`, `src/sea.js`, `src/growth.js` | The seabed, wrecks, water and plants |
| `src/guns.js`, `src/divers.js`, `src/octo.js`, `src/view.js` | Weapons, divers, octopus skins and your own hands |
| `src/audio.js` | All sound and music, made in code |
| `vendor/` | [three.js](https://threejs.org) and its licence |

## Tests

The matches need only Node 22. The page tests also need [Playwright](https://playwright.dev) with Chromium.

```bash
cd tests
node --import ./reg.mjs match.test.mjs 3
node --import ./reg.mjs crew.test.mjs 1 3
node --import ./reg.mjs bag.test.mjs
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

`crew.mjs` plays a dive with a crew step by step, `soak.mjs` plays whole dives by itself, `keys.mjs`, `pad.mjs` and `touch.mjs` cover the controls, `messages.mjs`, `title.mjs` and `opening.mjs` the layout, `prizes.mjs`, `board.mjs` and `midnight.mjs` the rewards. Pictures go to `tests/out/`.
