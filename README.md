# Send It

Four browser games that share one scoreboard. Live at https://d2fo8dv6l2rbnz.cloudfront.net/

| Game | Sport | Goal |
| --- | --- | --- |
| Fall Line | Skiing | Stay ahead of the avalanche |
| Hill Bomb | Skateboarding | Beat the clock; blocks and tricks add time |
| Holeshot | Motocross | Last rider through each gate is out |
| Closeout | Surfing | Stay ahead of the curl, or ride inside it; three boards |

Every game takes arrow keys or WASD plus Space, a gamepad, or touch. `P` pauses, `M` mutes, `R` restarts.

## Run

There is nothing to build. Serve the folder and open it:

```powershell
npx serve .
```

Without the AWS part, scores are kept in the browser only.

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
- `ski.html`, `skate.html`, `moto.html`, `surf.html`: one page per game
- `js/arcade.js`: game list, medals, player name, scoreboard client, and the title, pause and end screens
- `js/letters.js`: the S-E-N-D letters
- `js/kit.js`: what the three newer games share: controls, camera, sky, particles, riders, sound, run loop
- `js/skate.js`, `js/moto.js`, `js/surf.js`: the games; the numbers to tune are in `TUNE` at the top of each
- `js/ski/`: Fall Line, which has its own engine
- `api/index.js`: the scoreboard service (Lambda and DynamoDB)
- `tools/site.yaml`: all AWS resources

## Scoreboard

It keeps each player's best score per game. A player is a random id and key stored in the browser, so clearing site data starts a new player. Each run gets a signed token that works once and limits how many points are believable for the time played. That stops casual cheating, but the games run in the browser, so a determined person can still fake a score. Deleting the stack keeps the scores table.
