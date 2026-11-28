# YT Playables Games

A collection of HTML5 games built for [YouTube Playables](https://developers.google.com/youtube/gaming/playables).

Each game lives in `games/<name>/` as a standalone static bundle that can be
zipped and uploaded as-is.

## Games

| Game | Pitch |
|---|---|
| [Flop Dummies](games/flop-dummies) | A 3D physics party of nine mini-games starring one very floppy crash-test dummy: cannons, carts, cars, backflips, a wrecking-ball crane, rope swings, pin puzzles and more, dealt out as an endless run. |
| [Crazy Ragdoll Games](games/crazy-ragdoll-games) | Thirteen physics party games in a shipping yard — hammer throw, rocket riding, wipeout sweepers, human pinball, Plinko, a trampoline tower, slingshot TNT smashing, bowling, a human cannon, car crashes, shopping-cart jumps, stair falls and a smash-him-to-pieces pen — starring one very floppy ragdoll. Built for Playgama. |
| [Floppy Archers](games/floppy-archers) | 2D ragdoll archery: drag back, let go, and knock googly-eyed stick archers off their towers level after level, with headshots, boss levels, a skull shop of fire, poison, shock and bomb arrows, apples to shoot and a two-player mode. One Playgama Bridge build for every platform. |
| [Crowd Rush](games/crowd-rush) | A 3D crowd-gathering game: run through a low-poly city collecting people into your crowd, swallow smaller crowds and dodge bigger ones. Classic and Last Standing modes, five cities, power-ups and a skins shop. Builds for YouTube Playables, Playgama and CrazyGames. |

## Running a game locally

```
python3 -m http.server -d games/<name> 8080
```

Then open http://localhost:8080.

## Packaging for upload

```
cd games/<name> && zip -r ../../<name>.zip . -x "README.md"
```
