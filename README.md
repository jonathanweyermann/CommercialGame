# Send It

Eight browser games that share one scoreboard, and a door to a ninth, Choirbreaker. Live at https://d2fo8dv6l2rbnz.cloudfront.net/

| Game | Sport | Goal |
| --- | --- | --- |
| Fall Line | Skiing | Stay ahead of the avalanche down ten resorts (45 km) |
| Hill Bomb | Skateboarding | Beat the clock through ten districts (26.4 km) |
| Holeshot | Motocross | Never be last through a gate, for ten heats (29.4 km) |
| Closeout | Surfing | Stay ahead of the curl, or ride inside it, at ten breaks (27.2 km) |
| Topout | Climbing | Leap from hold to hold above a rising storm (5.1 km up) |
| Sideways | Driving | Link slides along the coast road before the fuel runs out (50.4 km) |
| Big Drop | Kayaking | Ride a canyon river and its waterfalls without sinking (21.6 km) |
| Ground Rush | Wingsuit | Fly close to the mountains; when the rush runs out, the parachute opens (60 km) |

Every game is one long course in ten stages, 20 minutes or more from start to finish, and no part of it repeats. Reach the end and you have beaten the game.

- **Difficulty** rises all the way: less time, tighter gates, more obstacles, worse weather and less grip. You have a few lives. Every crash costs one, and each new stage gives one back.
- **Map:** the title screen has a map of the whole course, and the pause and end screens show where you are on it. You can start again from any stage you have reached.
- **The same course every time**, so the map is true. Only the obstacles change from run to run.
- **Real ground:** Fall Line goes down ten real ski mountains, from Whitefish to Jackson Hole. Hill Bomb and Holeshot take their slopes from real streets and trails. The other courses are made up.

Every game takes arrow keys or WASD plus Space, a gamepad, or touch. `P` pauses, `M` mutes, `R` restarts.

## Run

There is nothing to build. Serve the folder and open it:

```powershell
npx serve .
```

Without the AWS part, scores are kept in the browser only.

## The town

A shared place to walk around, meet the other players, watch live runs on big screens and enter the games. It needs its own small server, which so far only runs on your own computer:

```powershell
node server/town.js
```

Then open http://localhost:5200/town.html. Open it in a second browser (or a private window) to be two people. Add `--crowd 20` for walking extras.

- **Moving:** arrow keys or WASD, Shift to run, drag to look around. On a phone, drag on the left to walk and on the right to look.
- **Places to explore:** a frozen lake, a ski lodge and a lookout in the north, Bomb Hill with a skate park and a food court in the east, the beach, a pier with a Ferris wheel and a lighthouse in the south, and an arch, a mesa, a camp and a windmill in the west. Signposts point the way.
- **Your look** (hat or hair, skin, top, trousers) is the same in town and in all eight games, and people watching you see it too. `Arcade.looks` holds it; `own` in a game's `Forge.rider` call says which colours it takes over.
- **Rides:** press `E` at the Ferris wheel on the pier or at the bottom of the chairlift in the north, and `E` again to hop off. From the lift you drop into the snow below. Everyone in town sees you riding.
- **The board shop:** Dez, outside the shop near the start of the street in the east, gives you a mission: finish Hill Bomb and pick a skateboard. Any finish counts, also after going on from a stage or one from before you met Dez. `B` rides the board or puts it on your back, `Space` is an ollie. It rolls on hard ground, gains speed downhill, and the ramps in the skate park throw you back. You ride the same board in Hill Bomb. The mission and the board are kept in the browser (`mission`, `deck`).
- **Stars:** 12 are hidden around town. Finding them all unlocks a gold crown. They are remembered in the browser.
- **New games:** Topout, Sideways, Big Drop and Ground Rush have buildings further out. Each says "Opening soon" until its picture, `img/<game>.webp`, exists; then the door opens by itself.
- **Sitting down:** `3` near a bench, a café chair, a bar stool, a picnic table, a log by the fire or the rim of the fountain sits you on it. Anywhere else you sit on the ground.
- **Near a screen:** `E` plays, `F` watches full screen. `1` to `5` are emotes and `T` opens the phrases.
- **Watching is not video.** A rider's browser sends its position, pose and score ten times a second, and the viewer's browser redraws the run with the same game code, about a second later.
- **Talking** is limited to a fixed list of phrases, so there is nothing to moderate except names, which use the scoreboard's name filter.
- **One of you:** the browser keeps your name, look, stars, last spot and a secret of its own. Coming back or opening a second tab replaces your character instead of adding another. A different browser counts as someone else.
- **Privacy:** each game's title screen has a switch to keep your runs private.
- The best run of each game (its first ten minutes) is kept in `server/data/replays-2.json` and shown when nobody is riding. Delete the file to clear them.

`js/land.js` holds the shape of the land and where everything stands, `js/town.js` the walking, camera and screens, `js/plaza.js` the fountain, gardens, kiosk, stage and pigeons, and `js/people.js` the characters. The models are made with Forma from these files in `tools/models/`: `town` (scenery), `townfolk` (characters), `plaza` (the square), `streets` (houses and shops), `outskirts` (cars, food court, skate park, beach) `doors` (what stands beside each game, cabins and the lodge), `life` (animals, camp and lookout) and `starship` (Choirbreaker's landing site). After changing one, rebuild it by name:

```powershell
node tools/models.mjs town
```

To put the town online, it needs an always-on server that runs `server/town.js`, a `/live` route to it on the same address, the town's page, styles, scripts and models in `tools/deploy.ps1`, and `ONLINE` set to true in `js/live.js`. The link on the front page also has to be switched on in `js/hub.js`.

A run you leave halfway is kept in the browser, one for each game, until it ends or you start a new one. The game's title screen, the front page and its door in town then offer to keep going. `Trek.stash` saves it; `carry` in each game lists the numbers worth keeping. The scoreboard accepts its score for 30 days.

## Choirbreaker

Choirbreaker lives on [its own site](https://jonathanweyermann.github.io/Choirbreaker/play/). `choir.html` shows it in a frame, so updates, the free sectors and the full game's licence keep working as they do there. Because it is on another site, its progress is saved separately from visits to that site, and its scores are not in the shared scoreboard. It is listed under `GUESTS` in `js/arcade.js`, which gives it a card on the front page and a door in town. `img/choir.mp4` is the clip both of them play.

## Courses and models

`js/courses.js` holds the real shapes: height, bends and the ground on both sides. `js/course.js` turns them into a course. To add or change a place, edit `PLACES` in `tools/courses.mjs` and run it (about five minutes):

```powershell
node tools/courses.mjs
```

The 3D models are made with Forma from `tools/models/*.forma` and end up in `js/models/`. `js/forge.js` puts them in the games. White parts of a model take the colour a game gives them. To rebuild one, or all without a name:

```powershell
node tools/models.mjs surf
```

Paths: © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). The skiing, skating and motocross title screens show this credit; keep it there. Heights: USGS 3DEP, public domain.

## Deploy

Needs the AWS CLI signed in to the right account. This updates the `fall-line` stack (us-west-2), uploads the site and clears the CDN cache:

```powershell
.\tools\deploy.ps1
```

If you add a page or a stylesheet, add its name to `tools/deploy.ps1`. The link preview tags in the html files hold the full site address, so change them if the domain changes.

Take a name off the scoreboard (it asks before each deletion):

```powershell
.\tools\remove-score.ps1 -Name "Some Name"
```

## Files

- `index.html`, `hub.css`, `js/hub.js`: the front page with the game picker, name and scoreboard
- `ski.html`, `skate.html`, `moto.html`, `surf.html`, `climb.html`, `drive.html`, `kayak.html`, `wing.html`: one page per game
- `js/arcade.js`: game list, medals, player name, scoreboard client, and the title, pause and end screens
- `js/trek.js`: stages, lives, maps and the finish, used by every game
- `js/look.js`: the picture effects (soft shadows, glow, sun rays, rain and snow)
- `js/letters.js`: the S-E-N-D letters
- `js/kit.js`: what every game except Fall Line shares: controls, camera, sky, particles, riders, sound, run loop
- `js/skate.js`, `js/moto.js`, `js/surf.js`, `js/climb.js`, `js/drive.js`, `js/kayak.js`, `js/wing.js`: the games; the numbers to tune are in `TUNE` at the top of each
- `js/courses.js`, `js/course.js`, `js/forge.js`, `js/models/`: see Courses and models
- `js/ski/`: Fall Line, which has its own engine
- `api/index.js`: the scoreboard service (Lambda and DynamoDB); `api/names.js`: the name filter, shared with the town
- `town.html`, `town.css`, `js/town.js`, `js/people.js`: the town and its people
- `js/live.js`: sending a run and watching one, used by every game
- `server/town.js`, `server/socket.js`: the town server; no packages to install
- `tools/site.yaml`: all AWS resources

## Scoreboard

It keeps each player's best score per game. A player is a random id and key stored in the browser, so clearing site data starts a new player. Each run gets a signed token that works once and limits how many points are believable for the time played. That stops casual cheating, but the games run in the browser, so a determined person can still fake a score. Deleting the stack keeps the scores table.
