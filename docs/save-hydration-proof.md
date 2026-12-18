# Save hydration proof (#base-84), 18 Dec 2026

The question: when a returning player opens the game on a new device, or the
portal answers slowly, does their progress come back, and is it never
overwritten with a fresh stage-1 save?

## How it was proved

`scripts/save-proof/proof.mjs` runs the real production build of each portal in
its own headless Chrome:

1. Plays stage 1 and moves on to stage 2. Sets the coins to 4321. Waits for the
   save to reach the portal's store.
2. Reloads as a **new device**: the local copy is gone, the portal's copy is
   kept. The portal SDK is replaced by a stand-in whose store lives under a
   reserved localStorage prefix, so it survives the reload.
3. Makes the portal **answer late** or **fail first**, then checks:
   - the save arrived;
   - it replaced the fresh defaults in the game state and on screen;
   - the portal's copy was never overwritten with defaults, before or after.

Comparing the progress objects covers all 28 fields: stages, stars, specials,
skins, unlocks, ad pacing and the rest. The funnel is checked on its own, since
this visit legitimately counts one more session. On stage 2 the reloaded session
may also hand out its one-time free bomb and mark the "New!" card as seen. Those
two changes are allowed; nothing else may differ.

```
vite build --mode crazy-web --base=./ --outDir <dir>
node scripts/save-proof/proof.mjs <dir> crazy <screenshot dir>     # also: gamepix, poki, playgama
TRACE=1 node scripts/save-proof/proof.mjs ...                      # prints the hydrate timeline
```

## Results (after the fixes below)

| Portal | Case | Arrived | Replaced defaults (state + screen) | Store never overwritten |
|---|---|---|---|---|
| CrazyGames | store answers 1.5 s late | yes | yes, stage 2 and 4.3K coins | yes |
| CrazyGames | first read throws for 0.8 s | yes | yes | yes |
| GamePix | data lands at 6 s (after the 1.5 s wait) | yes | yes; the running first match is rebuilt as stage 2 | yes |
| GamePix | data lands at 0.9 s | yes | yes | yes |
| Poki | reload (local storage, which Poki mirrors) | yes | yes | n/a |
| Playgama | reload (bundled bridge, local platform) | yes | yes | n/a |

All screenshots measure SHARP. The full test suite shows the same 5 inherited
failures as before, plus 6 new passing tests.

## What the proof found, and what was fixed

1. **CrazyGames lost a returning player's save when the store answered late.**
   The SDK can report "no save" for the first second or two after it starts.
   The game took that as a new player, and its first push wrote stage 1 and 0
   coins over the real save. Now a "no save" answer at boot is unconfirmed
   for 8 s:
   - pushes wait;
   - the store is read again before each push;
   - a save that turns up is merged in instead of overwritten.

   A genuine new player only has their first upload delayed.
2. **GamePix had the same loss** for data that lands after its 1.5 s wait, and
   had no guard at all. Writes are now held the same way. A flush cannot end
   the hold on its own: the plugin flushes as the SDK comes up, which is
   exactly when the store may still read empty. Late data is hydrated and the
   held defaults are dropped.
3. **On GamePix and Poki the save status stayed "pending" all session.** Those
   strategies finish without sending a notice, and the status was only set by
   notices. So lessons waited out their full timeout before deciding whether
   the player was new. The status is now read from the strategy when the boot
   completes.
4. **A save that landed late did not reach the board.** The board stayed on
   stage 1 while the state said stage 2. A first-timer's match also starts by
   itself, so it was already running. The board is now rebuilt whenever the
   stage changes and the player has not touched it yet: still on "tap to
   start", or the opening turn before the first drag or shot.
5. **The funnel lost this visit's session count** when a late save replaced
   the state that held it. The session is now booked again on the arrived
   state, once per hydrate.

## Limits

- The SDKs are **stand-ins**, not the portals' real ones. They reproduce the
  documented behaviour: CrazyGames' early empty answer, GamePix's async data
  load, read failures. The real check is each portal's own QA tool on an
  uploaded build, and that needs the owner's account and go-ahead.
- **Playgama's cloud path** (`platform_internal`) cannot run outside the
  portal: on localhost the bundled bridge picks its local platform. The proof
  covers its local path. Its cloud path is structurally safe: a read waits for
  the platform's answer instead of returning empty early, and a failed read
  holds every push. Its unit tests pin both.
- **Not run:** GameMonetize (the same local-only strategy as Poki), and
  Yandex, Glitch, itch and Wavedash. Those builds came with the frame but are
  not release targets for this game.
- A brand-new player who closes the tab within about 8 s of the "no save"
  answer on CrazyGames or GamePix loses those seconds. That is the price of
  never overwriting a real save.
