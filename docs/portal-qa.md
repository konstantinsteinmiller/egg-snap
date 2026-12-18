# Portal builds: smoke test and QA

`scripts/portal-qa/qa.mjs` boots a **built** bundle under a portal-like
hostname, using a stand-in SDK that logs every call. It runs in my own
headless Chrome, muted, on desktop 1280×720, CrazyGames' 1080×607, a
390×844 phone portrait and an 844×390 phone landscape (touch and mobile user
agent).

What it reports:

- **Size.** File count, total size, the biggest files, and the bytes fetched
  when the board shows. That is close to CrazyGames' "initial download",
  which runs until the first `gameplayStart`.
- **Outside hosts.** Every request to a host other than the game's own and
  the portal SDK's. All of them are refused.
- Console and page errors.
- **The SDK lifecycle and every ad call.**
- **One real shot** (a mouse drag), a forced win, the result card, Next, the
  mode picker, and a local 2-player round.
- Screenshots, and any on-screen copy that still names the donor game.

```
vite build --mode crazy-web --base=./ --outDir <dir>
node scripts/portal-qa/qa.mjs <dir> crazy <out dir>
```

The debug handle that forces the win exists on localhost only. So the desktop
run serves the bundle under a routed `http://localhost` URL; nothing listens
there, Playwright answers. The other views use the portal hostname.

## CrazyGames Basic Launch (#base-88), 18 Dec 2026

The build is `.env.crazy-web`: Basic Launch (`VITE_APP_CRAZY_GAMES_FULL_RELEASE=false`),
online play off (`VITE_APP_PVP_ENABLED=false`).

| CrazyGames requirement | Measured | |
|---|---|---|
| Initial download ≤ 50 MB (≤ 20 MB for the mobile home page) | 0.74 MB when the board shows, 2.8 MB by the first shot | ✅ |
| Total size ≤ 250 MB (≤ 50 MB without the SDK) | 9.5 MB | ✅ |
| ≤ 1,500 files | 591 | ✅ |
| Works at 1080×607 | Boots and plays, no errors | ✅ |
| Physics independent of the refresh rate | Fixed 120 Hz step | ✅ |
| English | Yes, plus 20 more locales | ✅ |
| SDK, if used: `gameplayStart` | `init → loadingStart → loadingStop → gameplayStart` on every view; `happytime` on a win | ✅ |
| No ads on a Basic Launch | No ad call in any run | ✅ |
| No outside requests | None, on every view | ✅ |

Gameplay:

- A real drag fires a shot.
- The result card opens after a win; Next goes to stage 2 through its
  "New!" card.
- The mode picker offers Campaign, 2 Players and "Play a Friend: coming soon".
- A local 2-player round starts on the first open arena.
- There are no console or page errors, and no donor-game copy on screen.
- Every screenshot measures SHARP.

On a Basic Launch the frame sends no `gameplayStop` when a menu or the
result card opens. That is the frame's choice: CrazyGames requires only
`gameplayStart` there, because it measures the initial download up to that
call. The stop/start pairs around every menu come with the full release
(`useModalGameplayGate`).

### Left for the owner

- **Upload** to the CrazyGames developer portal, and **their QA tool**. The
  stand-in SDK proves the calls are made, not that CrazyGames accepts them.
- **The game's own CrazyGames ids, cover art and description.** Covers are
  #base-89; the description is #base-92.
- **The name.** "Duel Masters" is a Wizards of the Coast trademark; see the
  open question on renaming before a public listing.

## The other portal builds (#base-90), 18 Dec 2026

Each built with `vite build --mode <portal>` and booted under its portal's
hostname: desktop, 1080×607, phone portrait and phone landscape.

| Build | Files | Size | Fetched when the board shows | Outside requests | Errors | Real shot, card, Next, 2-player |
|---|---|---|---|---|---|---|
| Playgama (incl. YouTube Playables) | 593 | 9.8 MB | 1.0 MB | `www.youtube.com`, `api.playgama.com` (see below) | none | ✅ |
| GamePix (stand-in SDK) | 514 | 9.5 MB | 2.0 MB | none | none | ✅ |
| GameMonetize | 591 | 9.5 MB | 0.7 MB | none | none | ✅ |
| itch | 591 | 9.5 MB | 0.7 MB | none | none | ✅ |
| Wavedash | 591 | 9.5 MB | 0.7 MB | none | none | ✅ |

All 35 screenshots measure SHARP. Online play is off in every one of these
builds (the flag must be `'true'` to turn it on, and none sets it).

Notes:

- **Playgama:**
  - `www.youtube.com` is the YouTube Playables SDK tag. The Playables
    submission rides this archive, and it must stay.
  - `api.playgama.com` is called by Playgama's own Bridge v2 (the npm
    build, bundled locally) once it sees the Playgama host. Nothing in our
    code calls it.
- **GameMonetize:** its SDK, and with it the first-load ad that portal's
  review asks for, stays off until `VITE_GAME_ID` is set in
  `.env.gamemonetize.local`. Until then it logs one warning that says so.
- **Zips:**
  - The `build:*` scripts zip with `scripts/zip-dist.mjs`. On this machine,
    the `tar -a -cf x.zip` they used before wrote a **TAR** named `.zip`,
    because Git's GNU tar comes first on the PATH. Portals refuse those.
  - The new zip was checked with Python's CRC test and with Windows'
    `Expand-Archive` (591 of 591 files).

### Left for the owner

- **Each portal's own game id and account:**
  - GameMonetize `VITE_GAME_ID`;
  - GamePix, Playgama and Wavedash dashboard entries;
  - the itch page.

  The donor's ids were blanked in the migration.
- **Uploads, and each portal's own QA.**
