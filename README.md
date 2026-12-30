# Send It

Eight browser games that share one scoreboard, and a door to a ninth, Choirbreaker. Live at https://sendittown.com/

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

**Right now the first two stages are cut off every game** (since 27 December 2026, as a trial; for a few hours it was the first five): a run starts at the third stage, which is called stage 1, so there are eight stages, about four fifths of the distance in the table, and it is harder from the first second. `SKIP` at the top of `js/arcade.js` says how many stages are left out. Set it to 0 and deploy to get the full games back; nothing else has to change. The courses, scores, medals, levels and saved progress keep their full-length meaning underneath, so nothing is lost either way. A run saved in a part that is cut now goes on from the new start with its score and lives.

**High scores were started over** on the same day, because runs of different lengths can't be compared. The shared scoreboard was emptied, and `SEASON` in `js/arcade.js` moves each player's own bests aside (to `old.<game>` on their device), where they still count for levels. Add one to `SEASON` to do that again.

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

A place to walk around, fish, play table games and enter the games. It comes in two kinds, made from the same page:

- **Solo** needs no server, and is what everyone gets while the live one is away. You are there alone, the computer plays you at the tables, and everything runs in the browser (`js/solo.js`). A table game you leave halfway is kept.
- **Live** adds the other players, shared fishing records and live runs on the big screens. It needs its own small server, which can run on your own computer or online (see "Putting the live town online"). When the server cannot be reached, the town turns into a solo one by itself and moves back later.

To start the live one:

```powershell
node server/town.js
```

Then open http://localhost:5200/town.html. Open it in a second browser (or a private window) to be two people. Add `--crowd 20` for walking extras.

- **Moving:** arrow keys or WASD, Shift to run, drag to look around. On a phone, drag on the left to walk and on the right to look.
- **Places to explore:** a frozen lake, a ski lodge and a lookout in the north, Bomb Hill with a skate park and a food court in the east, the beach, a pier with a Ferris wheel and a lighthouse in the south, and an arch, a mesa, a camp and a windmill in the west. Signposts point the way.
- **Your look** (hat or hair, skin, top, trousers) is the same in town and in all eight games, and people watching you see it too. `Arcade.looks` holds it; `own` in a game's `Forge.rider` call says which colours it takes over.
- **Rides:** press `E` at the Ferris wheel on the pier or at the bottom of the chairlift in the north, and `E` again to hop off. From the lift you drop into the snow below. Everyone in town sees you riding.
- **The board shop:** Dez, outside the shop near the start of the street in the east, gives you a mission: finish Hill Bomb and pick a skateboard. Any finish counts, also after going on from a stage or one from before you met Dez. `B` rides the board or puts it on your back, `Space` is an ollie. It rolls on hard ground, gains speed downhill, and the ramps in the skate park throw you back. You ride the same board in Hill Bomb. The mission and the board are kept in the browser (`mission`, `deck`).
- **Levels:** your best score in each of the eight games is worth up to ten levels, and they add up. Bronze is the third level in a game, silver the fifth and gold the eighth (`Arcade.levels` in `js/arcade.js`). The quests in town add 18 more, so the highest level is 99. Your level is in front of your name, on the front page and in the "Level" button in town. The browser reports its own level, so somebody determined can fake it.
- **The games garden,** north of the square: two chess tables, checkers, four in a row and tic tac toe for two, and dots and boxes for two to four. `E` sits down, `F` watches. A game starts when the seats are full (dots and boxes can start with two) and then the seats are locked; anyone else can watch, on the upright board or up close. Every move has a time limit. If you lose the connection or reload, your seat is kept for 40 seconds. Nobody around? Sit down and press "Play the computer" (or "Add a computer" at dots and boxes). A robot takes the chair, plays easy, medium or hard as you choose, starting with easy (`js/brain.js`), and gives its seat to the first real person who sits down, who plays on from there.
- **Quests:** thirteen people around town have something for you to do, and each quest gives a level or two when it is finished, once. See "Quests" below.
- **Ideas:** newcomers get one thing to try at a time, with an arrow and the distance. Each goes away once done, and the cross hides them all.
- **Doors:** walk into one and keep going for a second to start that game, or press `E` in front of it.
- **The paint wall,** west of the fountain: `E` picks up a can, dragging sprays, holding still makes it drip. Arrow keys and `Space` work too, `C` and `X` change the colour and `1` to `3` the nozzle. In the solo town the paint is kept in your browser and you can clean the wall. In the live town everyone shares one wall, kept in `server/data/mural.json`; stop the server and delete the file for a clean one. Each piece in it has a `by` for who sprayed it, so one person's paint can be taken off. When the wall gets very full, the oldest paint wears off.
- **The pond,** in the north-east by the skate park: press `E` by the water to fish, pull when the float goes under, hold to reel, and let go when the fish runs. Roach, perch and trout bite for anyone. The big and rare fish take a proper fishing rod, which Gil gives you at level 5 (`ROD` in `js/town.js`); having finished one of the eight games counts too. Eels and catfish mostly come out after dark. Everyone sees your catch, and the board shows the five best anglers (kept in `server/data/catches.json`). The rod and your own catches are kept in the browser (`lure`, `fish`).
- **Stars:** 12 are hidden around town. Finding them all unlocks a gold crown. They are remembered in the browser.
- **New games:** Topout, Sideways, Big Drop and Ground Rush have buildings further out. Each says "Opening soon" until its picture, `img/<game>.webp`, exists; then the door opens by itself.
- **Sitting down:** `3` near a bench, a café chair, a bar stool, a picnic table, a log by the fire or the rim of the fountain sits you on it. Anywhere else you sit on the ground.
- **Near a screen:** `E` plays, `F` watches full screen. `1` to `5` are emotes and `T` opens the phrases.
- **Watching is not video.** A rider's browser sends its position, pose and score ten times a second, and the viewer's browser redraws the run with the same game code, about a second later.
- **Talking** is limited to a fixed list of phrases, so there is nothing to moderate except names, which use the scoreboard's name filter.
- **One of you:** the browser keeps your name, look, stars, last spot and a secret of its own. Coming back or opening a second tab replaces your character instead of adding another. A different browser counts as someone else.
- **Privacy:** each game's title screen has a switch to keep your runs private.
- The best run of each game (its first ten minutes) is kept in `server/data/replays-2.json` and shown when nobody is riding. Delete the file to clear them.

### Quests

Someone with a yellow `!` over their head has a quest for you. Press `E` (or tap Talk) next to them. The Quests button in the bar lists them all, with the reward, how far you are and who to go to, and "Follow" points the arrow there. Eight are small games played on the spot, the other five use the rest of the town:

| Quest | From | What you do | Levels |
| --- | --- | --- | --- |
| Play it back | DJ Juno, the stage | Repeat a tune that grows to seven notes, with three mistakes allowed | 1 |
| Three buckets | Rosa, the end of the pier | Follow the star under the buckets, five right before three wrong | 1 |
| Fallen stars | Sol, the lookout | Find 6 of the 12 gold stars | 1 |
| Six postcards | Ida, the square | Take a picture at six places, two of them the top of a ride (`P`) | 2 |
| Rude snowmen | Per, the frozen lake | Hit 15 snowmen in 28 seconds | 1 |
| Round the town | Flo, the ring road by the beach | Run through 15 gates in 39 seconds | 1 |
| Hot soup | Basil, the food court | Carry soup on your head to three people in 33 seconds, with at least 30% left | 1 |
| Walk the pigeons | Hank, on top of the mesa | Herd five pigeons into a pen in 45 seconds | 1 |
| A story in the dark | Tom, the camp | Sit by his fire after dark. After Walk the pigeons | 1 |
| Three tables | Edda, the games garden | Win three different table games, also against the computer on easy | 2 |
| Five kinds of fish | Gil, the pond | Catch five different kinds of fish. In practice you need his rod | 2 |
| Stars in the park | Dez, the board shop | Collect 8 stars on a board in 22 seconds. After Round the town; he lends you a board | 2 |
| A boat in the dark | Wick, the lighthouse | Move the light so a boat finds its way past the rocks. From level 6 | 2 |

- Quests are your own: they run in your browser and the server knows nothing about them, so any number of people can do the same one at the same time. Others only see where you are and your new level.
- Stars and fish you already had count straight away. Table games count from now on, because earlier wins were never kept.
- `Escape` or "Stop" leaves a small game. A finished one can be played again for fun.
- Progress is kept in the browser under `quests`: `done` (which are finished, and when), `on` (accepted), `photos`, `tables` and `follow`. Your level is worked out from `done`, so a quest can never count twice. Quest levels never touch the scoreboard.
- The live server passes on levels up to `TOP_LEVEL` in `server/town.js`. A server from before the quests shows anyone above 81 as 81 to the others, and everything else works.

`js/quests.js` has the people, their words, the list and the reward, and `js/questgames.js` the small games, each with its numbers to tune at the top. To add a quest:

1. Add an entry to `LIST` in `js/quests.js`, and somebody to `FOLK` if a new person gives it. `need` names a quest that comes first and `level` the level it takes. Use `goal` for something counted, and tell `count` and `target` in the same file how to count it and where to send people.
2. Add its levels to `QUESTS` in `js/arcade.js`, and raise `TOP_LEVEL` in `server/town.js` by the same number.
3. For a small game, set `game: true` and add an object with that id in `js/questgames.js`. It needs `start()`, `update(dt)`, `end()` and `state`, and calls `win(words)` or `lose(words)`. With `still: true` the player stays put and the game can have its own `camera`, `key`, `down`, `point` and `up`.

Never reuse the id of an old quest: people who finished the old one would have the new one done already.

`js/land.js` holds the shape of the land and where everything stands, `js/town.js` the walking, camera and screens, `js/plaza.js` the fountain, gardens, kiosk, stage and pigeons, `js/tables.js` the games garden, `js/pond.js` the pond and the fishing, `js/mural.js` the paint wall, and `js/people.js` the characters. The models are made with Forma from these files in `tools/models/`: `town` (scenery), `townfolk` (characters), `plaza` (the square), `streets` (houses and shops), `outskirts` (cars, food court, skate park, beach) `doors` (what stands beside each game, cabins and the lodge), `life` (animals, camp and lookout), `garden` (the games garden and the pond) and `starship` (Choirbreaker's landing site). After changing one, rebuild it by name:

```powershell
node tools/models.mjs town
```

### The site's own name

sendittown.com is registered in Route 53, and its certificate (for the name and `www.`) is in ACM in us-east-1. `www.` sends people on to the plain name. `deploy.ps1` remembers it; for another name, make the certificate and run this once, which also adds the DNS records:

    powershell -File tools/deploy.ps1 -Domain example.com -Certificate <certificate ARN> -Zone <hosted zone ID>

Also change the name in `HOMES` in `server/town.js`, which lists the addresses that may join the live town, and in the pages' `og:image`. The cloudfront.net address keeps working, but levels and names are kept per address.

### Putting the live town online

`tools/town.yaml` describes one small machine (t4g.nano, about $8 a month with its address and disk) that only the CDN can reach, so the live town is part of the same site at `/live`. Set it up once:

1. In the AWS website, as someone who may create machines, open CloudFormation in **us-west-2**, choose Create stack, upload `tools/town.yaml`, name it `send-it-town`, make up a password for looking after the wall, and create it. It starts by itself in about five minutes.
2. Copy `TownHost` from the stack's Outputs and run `.\tools\deploy.ps1 -TownHost <that>`. It is remembered after the first time.
3. When `https://<the site>/live/status` answers, set `LIVE` at the top of `js/arcade.js` to `'live'` and deploy again.

After that, `deploy.ps1` is all it takes: the machine looks for new code every two minutes and restarts itself. Everyone in town is alone for up to 20 seconds and then back together. It takes up to 150 connections, set by `--max` in `town.yaml`; more people than that get the solo town. The paint wall, fish and best runs are copied to a private bucket every 15 minutes, and a new machine starts from that copy.

**Washing the wall:** open `/town.html?keeper` once in your own browser and give the password. At the paint wall you then have two extra buttons. "Wash off a painter" and a tap on some paint removes everything by whoever painted there, and they cannot paint for a day. "Clean wall" clears all of it. To try this on your own computer, set `TOWN_KEEPER` before starting the server.

To turn the live town off, set `LIVE` back to `''` and deploy; to stop paying, also take the machine out of the site and then delete the `send-it-town` stack in CloudFormation:

```powershell
aws cloudformation deploy --stack-name fall-line --region us-west-2 --template-file tools/site.yaml --capabilities CAPABILITY_IAM --parameter-overrides TownHost=""
```

A run you leave halfway is kept in the browser, one for each game, until it ends or you start a new one. The game's title screen, the front page and its door in town then offer to keep going. `Trek.stash` saves it; `carry` in each game lists the numbers worth keeping. The scoreboard accepts its score for 30 days.

## Choirbreaker

Choirbreaker lives on [its own site](https://jonathanweyermann.github.io/Choirbreaker/play/). `choir.html` shows it in a frame, so updates, the free sectors and the full game's licence keep working as they do there. Because it is on another site, its progress is saved separately from visits to that site, and its scores are not in the shared scoreboard. It is listed under `GUESTS` in `js/arcade.js`, which gives it a card on the front page and a door in town. `img/choir.mp4` is the clip both of them play.

## Loading

Every game page starts with the loading screen, written into the page itself so that it shows before any file has arrived. `tools/loading.mjs` holds its look and puts it into all nine pages; `js/load.js` counts the files, reports trouble and takes the screen away once the game has drawn its first pictures. After changing the look, or adding a script to one of these pages, run:

```powershell
node tools/loading.mjs
```

- The code says `defer` and the models `type="text/model"` (the tool adds both). The code runs in the order of the page. The models are fetched once all code is here: a game builds its scene while they are still on their way, and `Forge` fills in each shape when it lands. Code that needs the real corners of a shape asks with `Forge.when(name, fn)` or `Forge.shape(name, change)`.
- In the town, models marked `type="text/later"` are fetched after it can be played. `Load.files` resolves when everything the start needs is in, `Load.all` when the late ones are in too.
- Workers draw the ground and leaf pictures from the first moment on (`js/pictures.js`), and the graphics card prepares every material behind the screen (`Look.warm`).

## Courses and models

`js/courses.js` holds the real shapes: height, bends and the ground on both sides. `js/course.js` turns them into a course. To add or change a place, edit `PLACES` in `tools/courses.mjs` and run it (about five minutes):

```powershell
node tools/courses.mjs
```

The 3D models are made with Forma from `tools/models/*.forma` and end up in `js/models/`. `js/forge.js` puts them in the games. White parts of a model take the colour a game gives them. To rebuild one source, or all without a name:

```powershell
node tools/models.mjs surf
```

The town's sources become one file each; the models named after `#@later` in `town.forma` go into a second one, `townlater.js`, which is fetched after the start. The sources that the games share become one file per model (`#@apart` at the top of the source), and each page lists only the models its game uses. So a game that starts using another model needs a line for it in its page; without it the browser's console says "No model called ...".

Paths: © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). The skiing, skating and motocross title screens show this credit; keep it there. Heights: USGS 3DEP, public domain.

## Sound

Everything you hear is a recording, or a sound modelled offline, usually from recorded pieces. Nothing is synthesised in the browser. `js/sound.js` plays it, the files are in `audio/`, and `tools/sound/` makes them. There is no build step for the site: the finished files are part of the project.

- **Per page:** one file of effects, one small file of stingers (win, run over, new stage), and one piece of music cut into sections. `audio/common-fx...mp3` is shared by all pages. `audio/<game>.json` lists what is in the files.
- **Loading:** nothing is fetched until the page has settled. Effects come first, then music one section at a time. A sound that has not arrived is not heard, and the game does not wait for it. Nothing plays before the first tap.
- **Music:** each piece is a list of sections in `tools/sound/songs/<game>.mjs`, written as notes per instrument. The page plays them in order, skips quiet ones in a hot run, and plays the section `calm` on the title and pause screens. `S.update(playing, heat)` drives this, with heat from 0 to 1.
- **Effects:** `S.play('land', { vol, rate, pan, t, far })` plays one of the takes of that sound, never the same one twice in a row, each time slightly different. `S.set('wind', gain, freq)` sets a running sound such as wind, wheels or an engine. `S.tone(note)` plays a note on the game's own instrument, in the key of its music. In the town, `S.hiss({ f, len, vol })` picks a fitting rough noise.
- **Balance:** `level` in a song is how loud its music is in the game. In `effects.mjs`, the first number of an item is its loudness in dB, `at` that of a running sound, and `lift` moves all single sounds of a game. Keep wind, wheels and water about 8 to 15 dB under the music, or they turn into static on a phone; engines can come within 4 dB.

**To change a sound,** edit it in `tools/sound/effects.mjs` (effects) or `tools/sound/songs/` (music), then make the files again. It needs Node, `ffmpeg`, and a folder with the original recordings, which are not in this project: `$SOUND_TMP/downloads/<pack>/...`. The credits page links to all of them.

```powershell
$env:SOUND_TMP = 'C:\sound-work'
cd tools/sound
node fx.mjs surf --ship          # effects of one game, or: all
node render.mjs surf --ship      # its music, about three minutes
node credits.mjs                 # writes credits.html again and prints the tables below
```

Without `--ship` the result only goes to `$SOUND_TMP`, to listen to first. **To add an effect,** add an entry to the game in `effects.mjs` (name, loudness, one or more takes) and call `S.play` with its name. File names carry a fingerprint of their content, so browsers never play an old version.

| File | What it does |
| --- | --- |
| `js/sound.js` | loads and plays everything in the browser |
| `tools/sound/dsp.mjs` | reading, writing, filters, rooms, loudness |
| `tools/sound/library.mjs` | the recorded instruments |
| `tools/sound/band.mjs`, `rig.mjs` | players with human timing and touch; amplifiers, tape and rooms |
| `tools/sound/songs/*.mjs`, `render.mjs` | the nine pieces; rendering and shipping one |
| `tools/sound/cutter.mjs`, `effects.mjs`, `fx.mjs` | cutting recordings; the recipe of every effect; building a set |
| `tools/sound/clips.json`, `credits.mjs` | who recorded what; writing the credits |

### Sound credits

The full list with links is on the site at `credits.html`. Keep the link to it on the front page: the CC BY licences need it.

| Recording | By | Licence | Heard in |
| --- | --- | --- | --- |
| Black And Green Guitars (Gretsch electric guitar) | Karoryfer Samples | CC0 1.0 | Sideways, Holeshot, Hill Bomb, Fall Line, Closeout, Ground Rush |
| Shinyguitar (electric guitar) | Karoryfer Samples | CC0 1.0 | Topout, Big Drop |
| Growlybass (bass guitar) | Karoryfer Samples | CC0 1.0 | Sideways, Holeshot, Hill Bomb, Fall Line, Closeout, Ground Rush |
| Pastabass (bass guitar) | Karoryfer Samples | CC0 1.0 | Closeout |
| Big Rusty Drums (drum kit) | Karoryfer Samples | CC0 1.0 | Big Drop, Holeshot, Hill Bomb, Closeout, the town, Ground Rush |
| Virtuosity Drums (drum kit) | Versilian Studios and Karoryfer Samples | CC0 1.0 | Topout, Sideways, Big Drop, Holeshot, Hill Bomb, Fall Line, Closeout, Ground Rush |
| Double bass | D. Smolken | CC0 1.0 | Topout, Big Drop, the town |
| Hungarian zither | SFZ Instruments | CC0 1.0 | Topout |
| Ganjo (banjo guitar) | itsclipping | CC0 1.0 | Big Drop |
| Osiris Piano (grand piano) | Versilian Studios and Karoryfer Samples | CC0 1.0 | Topout, Fall Line, Ground Rush |
| Rhodes samples based on jRhodes3d by Jeffrey Learman | Jeffrey Learman | CC BY 4.0 | Sideways |
| Versilian Community Sample Library | Versilian Studios | CC0 1.0 | Topout, Sideways, Big Drop, Hill Bomb, Fall Line, Closeout, the town, Ground Rush |
| VSCO 2 Community Edition (orchestra) | Versilian Studios | CC0 1.0 | Topout, Big Drop, Fall Line, Ground Rush |
| Spanish classical guitar | FreePats project | CC0 1.0 | the town |
| Ukulele | FreePats project | CC0 1.0 | the town |
| Accordion | FreePats project | CC0 1.0 | the town |
| Cold howling wind | alanmckinney | CC BY 3.0 | Topout |
| Chrysler LHS tire squeal 02 (04-25-2009).wav | audible-edge | CC BY 3.0 | Sideways |
| Chrysler LHS tire squeal 03 (04-25-2009).wav | audible-edge | CC BY 3.0 | Sideways |
| Chrysler LHS tire squeal 04 (04-25-2009).wav | audible-edge | CC BY 3.0 | Sideways |
| Ropeswoosh 1.wav | Benboncan | CC BY 3.0 | Topout, all pages, Ground Rush |
| Ropeswoosh 2.wav | Benboncan | CC BY 3.0 | Topout, all pages, Ground Rush |
| Ropeswoosh 3.wav | Benboncan | CC BY 3.0 | Topout, all pages, Ground Rush |
| amy breaking ice.flac | Corsica_S | CC BY 3.0 | Topout |
| 20090827.single.wave.wav | dobroide | CC BY 3.0 | the town |
| Riding skateboard on road | FartBiscuit1700 | CC BY 3.0 | Hill Bomb |
| carabiner dangle.wav | Huggy13ear | CC BY 3.0 | Topout, Holeshot |
| Gravel climbing | jorickhoofd | CC BY 3.0 | Topout, all pages, Ground Rush |
| SteamLoopBody.wav | kingof_thelab | CC BY 3.0 | the town |
| SteamOneShot.wav | kingof_thelab | CC BY 3.0 | Holeshot |
| Rocks_Falling_in_Water(Isolated).aif | Krisboruff | CC BY 3.0 | the town |
| YZ250-turn1.mp3 | madmini | CC BY 3.0 | Holeshot |
| motorbike crm 250cc 2 stroke ride by fast clip 2.wav | martian | CC BY 3.0 | Holeshot |
| motorbike crm 250cc kick start rev engine.wav | martian | CC BY 3.0 | Holeshot |
| eel fishing 2.wav | mystiscool | CC BY 3.0 | the town |
| Footsteps_In_Sand 01.wav | n_audioman | CC BY 3.0 | the town |
| water baltic sea foley water run in fast splashes heavy mono.wav | Soundholder | CC BY 3.0 | Closeout |
| big wave splash.mp3 | soundmary | CC BY 3.0 | Closeout |
| Henkilöauto, lähtö jäällä, renkaat sutivat / A car pulling away on snowy, frosty road | YleArkisto | CC BY 3.0 | Sideways, Hill Bomb |

Another 102 clips are CC0 and need no credit; `credits.html` names them all the same. All clips come from [FSD50K](https://zenodo.org/records/4060432) (CC BY 4.0; Eduardo Fonseca, Xavier Favory, Jordi Pons, Frederic Font, Xavier Serra), a collection of sounds from Freesound. The original recordings are not in this project, only the finished mixes.

## Deploy

Needs the AWS CLI signed in to the right account. This updates the `fall-line` stack (us-west-2), uploads the site and clears the CDN cache:

```powershell
.\tools\deploy.ps1
```

It uploads a copy made by `tools/release.mjs`, in which every script and style sheet has a fingerprint of its content in its name. Browsers keep those files for good, and a page can only load the files it was published with. The files of the release before stay online until the next deploy, for people who have just opened an old page. To look at such a copy, run `node tools/release.mjs some-new-folder` and serve that folder.

New pages, scripts and style sheets are picked up by themselves. The link preview tags in the html files hold the full site address, so change them if the domain changes.

Take a name off the scoreboard (it asks before each deletion):

```powershell
.\tools\remove-score.ps1 -Name "Some Name"
```

## Files

- `index.html`, `hub.css`, `js/hub.js`: the front page with the game picker, name and scoreboard
- `ski.html`, `skate.html`, `moto.html`, `surf.html`, `climb.html`, `drive.html`, `kayak.html`, `wing.html`: one page per game
- `js/arcade.js`: game list, medals, player name, scoreboard client, and the title, pause and end screens
- `js/load.js`: the loading screen; see Loading
- `js/pictures.js`: draws the ground, leaf and water pictures that `js/real.js` puts on the materials
- `js/trek.js`: stages, lives, maps and the finish, used by every game
- `js/real.js`: the materials: light, grain, growth, leaves and water
- `js/look.js`: the picture effects (soft shadows, glow, sun rays, rain and snow)
- `js/letters.js`: the S-E-N-D letters
- `js/kit.js`: what every game except Fall Line shares: controls, camera, sky, particles, riders, run loop
- `js/sound.js`, `audio/`, `credits.html`: see Sound
- `js/skate.js`, `js/moto.js`, `js/surf.js`, `js/climb.js`, `js/drive.js`, `js/kayak.js`, `js/wing.js`: the games; the numbers to tune are in `TUNE` at the top of each
- `js/courses.js`, `js/course.js`, `js/forge.js`, `js/models/`: see Courses and models
- What is drawn: `Forge.only` (games) and `Forge.spread` (town) leave out every single object that is out of view, unless its shadow could fall into view. `Forge.level` swaps far groups for simpler copies, which `thin` makes from the models in idle moments
- The town's plain small things that never move (benches, bins, posts, railings) are joined into one shape per square of the map by `Forge.join`, once all models are in. A group that changes afterwards (`done()` again) leaves its square by itself and is drawn on its own from then on
- `js/ski/`: Fall Line, which has its own engine
- `api/index.js`: the scoreboard service (Lambda and DynamoDB); `api/names.js`: the name filter, shared with the town
- `town.html`, `town.css`, `js/town.js`, `js/people.js`: the town and its people
- `js/quests.js`, `js/questgames.js`: the quests in town and the small games in them
- `js/rules.js`: the rules of the table games, where the tables stand, and the pond's fish; used by the page and by the server
- `js/host.js`, `js/brain.js`: running the tables, and the computer player; used by the server and by a solo town
- `js/solo.js`: the town without a server
- `js/live.js`: sending a run and watching one, used by every game
- `server/town.js`, `server/socket.js`: the town server; no packages to install
- `tools/site.yaml`: the site and scoreboard on AWS; `tools/town.yaml`: the live town's machine; `tools/pack-town.js`: packs its code

## Scoreboard

It keeps each player's best score per game. A player is a random id and key stored in the browser, so clearing site data starts a new player. Each run gets a signed token that works once and limits how many points are believable for the time played. That stops casual cheating, but the games run in the browser, so a determined person can still fake a score. Deleting the stack keeps the scores table.
