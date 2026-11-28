# Crowd Rush

Grab people. Grow huge. Swallow the rest.

A 3D crowd-gathering game in a busy low-poly city. You start as one person in
your colour. Run into grey people and they join your crowd and run after you.
Bump into a smaller crowd and you take its people one by one; catch its
leader and the whole crowd is out. Bigger crowds do the same to you, so
there's always someone to chase and someone to run from.

## Modes

- **Classic.** Two minutes on the clock. The biggest crowd when time runs out
  wins.
- **Last Standing.** No clock. Swallow every rival crowd. The grey people stop
  coming back after a while, so the crowds have to turn on each other; if it
  runs past four minutes, the biggest crowd wins.

## Cities

Five cities, each bigger and busier than the last: Downtown, Beach Town, Snow
Village, Neon Night and Sunset Harbor. Win a round (first place) in the newest
city you have to unlock the next one.

## Power-ups

Glowing gems with a light beam over them lie around the streets. Whoever's
leader reaches one first gets it (the rival crowds go for them too).

| Gem | Effect |
|---|---|
| Yellow, **Speed** | The whole crowd runs 45% faster for 6 seconds |
| Pink, **Magnet** | Grey people join from much further away for 8 seconds |
| Green, **Shield** | Your crowd can't lose people for 6 seconds |
| Purple, **+20 Crowd** | Twenty people join on the spot |

## Shop

Coins come from every round: one for every four people at your biggest, a
bonus for finishing in the top three, and ten for every crowd you swallow.
Spend them on crowd colours and on hats for your leader.

## Controls

| | Touch / mouse | Keyboard |
|---|---|---|
| Run | Put a finger down anywhere and drag the way you want to go; drag further to run faster | Arrow keys or WASD |
| Pause | Pause button, top left | |

It plays in landscape and portrait.

## Platforms and ads

The storefront is chosen at build time, so each upload only talks to its own
SDK.

```
npm install
npm run zip                    # YouTube Playables  → crowd-rush-youtube.zip
npm run zip:playgama           # Playgama Bridge    → crowd-rush-playgama.zip
npm run zip:crazygames-basic   # CrazyGames Basic   → crowd-rush-crazygames-basic.zip (no ads)
npm run zip:crazygames-full    # CrazyGames Full    → crowd-rush-crazygames-full.zip
npm run zip:all                # all four
```

Each zip has `index.html` at its root and everything bundled inside; the only
outside request is the platform's own SDK script. Progress is saved through
each platform's save API.

| When | Ad |
|---|---|
| The game opens | Interstitial (preroll), once |
| After every match, before the results | Interstitial |
| **Double coins** on the results card | Rewarded |

CrazyGames Basic shows no ads. Rewards are only given for a fully watched ad;
if none can be served, the player gets the reward anyway. The game pauses and
mutes for every ad.

## Running locally

```
npm install
npm run build
npx serve .        # then open /dist/
```

## Project layout

```
src/
  sim/       the city plan, every person and crowd, the rival crowds' AI, and
             the cities, colours, hats and power-ups
  render/    renderer and camera, the city's buildings and parks, the people
  core/      game flow, ads, input, audio, save
  platform/  YouTube Playables, Playgama and CrazyGames adapters
  ui/        menus, HUD, shop and cards
```
