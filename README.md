# fps-shooter-with-cosmetic-rewards

**Slackwater** is a battle royale that runs in a web browser. You play it in first person or in third person, and you can switch at any moment. Twenty divers drop in brass bells onto a seabed the tide has left dry. The sea comes back in a ring, and the last one dry wins.

One rival in every dive is the boss, The Dredger: bigger, four times as tough as anybody else can be, and guarding a different place each time with the best guns in the bay. It never leaves that place. Beat it there and its guns are yours; if the sea gets to it first, they are gone. Its launcher, the Mako, fires torpedoes, and you may also find one in a chest.

Your bag holds ten things: a knife, guns, small and big shields, kelp wraps, med kits, depth charges and breakwaters. What you find goes into it as you walk over it, and when it is full you choose what to swap.

Dive solo against 19 rivals, or in a crew of four against four other crews. In a crew, a diver who runs out of health goes down first, and a crewmate can still help them up. Every diver but you is a bot, your crewmates included.

Win a dive and you choose a prize, such as a rainbow knife or a gold gun. There are a hundred prizes in all: painted guns and knives, bells, suits, trails and victory moves. A new challenge every day earns a bonus prize.

You can also choose who you are. Juno Reef and Wick are there from the start, and six more people join you as you dive, win and finish daily challenges, each with a face, hair and clothes of their own. Eight more come with the seasons, one with each. Wins unlock five octopus skins too. Three more, Clawd, Spark and Prompt, are only for people signed in with Claude, and Snug, who went to bed and woke up on the seabed, comes only with Couch+.

A new season begins every month, with its own light and weather. Every dive earns points for its Diver Pass, which has ten prizes. The pass is free, and everybody has it. Each season also has eight challenges of its own: finish any six and its diver is yours to play as. There are eight seasons and they take turns, so whatever you miss comes round again.

Everything you can win or get is for looks only. None of it makes you stronger.

On the first screen your diver, and your crew if you dive with one, stand waiting in the bay. Scroll down from there for the game modes.

## Game modes

Ten are official: the plain dive, First to ten, Gun ladder, Moon tide, Knives out, Big bangs, Rip current, Dredger hunt, Treasure rush and Hold out. They have different goals, guns, gravity, tides and numbers of divers. In some of them you come back after you are reeled in. They all bring coins, points and wins like a plain dive.

You can also make your own, if you are signed in and have Couch+. In the mode maker you pick a goal, the divers, the gear and how it all feels, and add up to six rules, each with a "when" and a "then". Names come from word lists, so nobody can type anything rude. Keep up to twelve modes, and share up to six with everybody who can open the game: they show up on the same page under Fan made. Modes that players made are just for fun, so they bring no coins, wins or prizes.

## Coins, the shop and Couch+

Diving earns coins: 10 for a dive, 5 for each rival you reel in, 60 for a win, 40 for the challenge of the day and 30 for a season challenge. They cannot be bought. There is nothing in the game that costs real money, there are no ads, and there are no boxes with a surprise inside: you always see what you get.

The shop sells 46 things: emotes, finishes for the guns, suits, bells, knives and trails. Four of them cost less each day.

**Couch+** costs 1,000 coins for 30 days. It brings Snug, a whole new diver, and a Sofa set, both yours to keep, along with the mode maker and half off in the daily deals. It goes with your account, so you have to be signed in, and it stops by itself.

Emotes go on a wheel, which works in a dive and on the first screen. Three are there from the start.

## Rivals that think with Claude

The rivals and The Dredger have a mind of their own, built in. If you play inside Claude you can also let Claude Sonnet 5.6 think for them. It is off until you turn it on, and it uses a little of your own Claude usage: at most three short questions in a dive. Claude decides who rushes in, who comes round the side, who lies in wait, and what they say. The running and aiming stay with the game, so they do not get harder to beat than the level you picked.

Made for ages 13 and up: shooting, explosions and a boss, but no blood. That is a description, not an official rating. Younger players can play too: nothing asks your age, the rivals can be set to Calm, and Settings can turn the strong hit effects off.

Made with Claude Code.

## Play it on your computer

There is nothing to build or install. Serve this folder and open it in a browser:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000. You need a browser with WebGL 2. The lettering comes from Google Fonts.

## Sign in with Claude

When the game runs as an artifact on claude.ai, the title has a "Sign in with Claude" button. Say yes, and your prizes, wins, coins, season and game modes are saved to your Claude account, so you have them on every device. You also get a line on the shared wins board, which you can hide.

Signing in also gives you three skins that nobody else can wear:

- **Clawd**, the little mascot of Claude Code, with a snorkel
- **Spark**, a sea star in a cape
- **Prompt**, a diver with an old computer for a head

They are yours as long as you are signed in. Sign out and you are the brass diver again; sign back in and they are all there. No rival ever wears them.

Clawd belongs to Anthropic. The one in this game is a fan's version, not an official one. The Claude and Claude Duet logos you see at the start belong to Anthropic too. They say what the game was made with. Slackwater is not an official Anthropic game.

The game never asks for a password and never sees your email. Until you sign in, and anywhere outside Claude, your progress stays in your browser and the board shows only your own line.

## Settings

**Graphics** can look after itself, or you pick Fast, Balanced, Best or your own mix of shadows, smooth edges, glow and more. Quality sets how fine the picture is, from 720p to 2160p. The FPS limit goes from 30 to Unlimited, which means as many as your screen can show, and the FPS can be on screen while you play. If a choice makes the game slow, Settings says so. If it is far too much for the device, it goes back to Automatic by itself.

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
| N, B | First or third person, emote |
| T, M, Esc | Look at your weapon, chart, pause |

Touch screens and gamepads work too.

## What is where

| Path | What it holds |
| --- | --- |
| `index.html`, `style.css` | The page, menus and on-screen display |
| `src/app.js` | Runs everything: loading, menus, camera, winning and losing |
| `src/game.js`, `src/bots.js` | The rules of a match and the bots, with no drawing |
| `src/rules.js`, `src/modes.js`, `src/maker.js` | Game modes: what can differ, the page of them, sharing, and the mode maker |
| `src/mind.js` | Claude thinking for the rivals |
| `src/lobby.js`, `src/shoulder.js` | Your diver and crew on the first screen, and the camera behind you |
| `src/coins.js`, `src/couch.js` | Coins, prices and Couch+ |
| `src/moves.js`, `src/wheel.js`, `src/jigs.js` | Victory moves and emotes, the wheel to pick one from, and their music |
| `src/nav.js`, `src/snags.js` | Where bots can walk, and the spots where they have to climb |
| `src/data.js` | Weapons, prizes, skins, crews and difficulty |
| `src/daily.js`, `src/board.js`, `src/rewards.js`, `src/save.js` | Daily challenge, wins board, prize screens with the locker and the shop, and saved progress |
| `src/season.js`, `src/challenges.js`, `src/levels.js` | Seasons: their prizes, points, levels and challenges, and the card that shows them |
| `src/weather.js`, `src/drift.js` | How the bay looks in each season |
| `src/account.js` | Signing in with Claude |
| `src/options.js`, `src/picture.js`, `src/post.js` | The settings, how much is drawn and how often, and the finishing touches on the picture |
| `src/terrain.js`, `src/world.js`, `src/sea.js`, `src/growth.js` | The seabed, wrecks, water and plants |
| `src/sight.js` | Leaves out what cannot be seen, shadows included, so there is less to draw |
| `src/guns.js`, `src/divers.js`, `src/boss.js`, `src/octo.js`, `src/view.js` | Weapons, divers, the boss's suit, octopus skins and what you hold in front of you |
| `src/cast.js`, `src/guests.js`, `src/wardrobe.js` | The people and what each one wears: the first eight, the eight who come with the seasons, and clothes they share |
| `src/people.js`, `src/person.js`, `src/hands.js` | Bodies and faces, how hair and cloth move, and hands |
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
node --import ./reg.mjs boss.test.mjs
node --import ./reg.mjs season.test.mjs
node --import ./reg.mjs people.test.mjs
node --import ./reg.mjs coins.test.mjs
node --import ./reg.mjs mind.test.mjs
node --import ./reg.mjs rules.test.mjs all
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

`crew.mjs` plays a dive with a crew step by step, `soak.mjs` plays whole dives by itself, `keys.mjs`, `pad.mjs` and `touch.mjs` cover the controls, `messages.mjs`, `title.mjs` and `opening.mjs` the layout, `people.mjs` choosing who you are, `seasons.mjs` the season, its challenges and its diver, `prizes.mjs`, `board.mjs` and `midnight.mjs` the other rewards, `signin.mjs` signing in with Claude, `modes.mjs` the game modes and the maker, `shop.mjs` coins, the shop and Couch+, `lobby.mjs`, `emotes.mjs` and `view.mjs` the first screen, the emotes and the two views, `mind.mjs` Claude thinking for the rivals, `unseen.mjs` that leaving out what cannot be seen does not change the picture, `settings.mjs` every setting. Pictures go to `tests/out/`.
