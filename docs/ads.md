# Ads in Egg Snap (#base-85), 18 Dec 2026

Where an ad can appear, when, and what keeps it out of everywhere else.

## Placements

| Ad | Where | When | Builds |
|---|---|---|---|
| **Paced break** (interstitial) | When the player leaves a result card (Next, Rematch, Stages), before the next board can be played. Local versus: leaving the round card | Only when the clock is due: the first after 240 s of **active** play (480 s on Poki until 1.0.0, #ads-1.0), then every 150–180 s. A no-fill keeps the clock due | Every ad build except CrazyGames (the frame's decision; see open questions) |
| **×2 coins** (rewarded) | Campaign result card after a win that paid coins | Only while a video can fill (provider readiness and the rewarded throttle), once per card | Every build with rewarded ads |
| **+1 Bomb rematch** (rewarded) | Campaign result card after a loss | Same gates. On a grant, a Bomb Puck is added, the card closes into a rematch and the bomb is pointed at | Same |
| **Free coins chest** (rewarded, HUD, from the frame) | HUD corner | 30 s cooldown, hidden in an online match | Same |
| **First-load interstitial** | After the splash | Once, when the SDK reports a fillable ad. Charges the break clock | GamePix, GameMonetize (portal QA requires it) |

**Nothing else shows an ad.** No rewarded offer sits on the board during play.

## Guards

- **No ad in the first 120 s** after the player's first trusted touch
  (`useAdGrace`), with one exception (owner 26 Dec 2026): an egg skin's video in
  the shop and the skin gallery is offered from the first second on, because
  the player asks for it and "No video" read as broken. Special packs wait. The break's first gap (240 s; 480 s on Poki
  until 1.0.0) is longer still.
- **Never an ad in an online match.** The round card's break is skipped
  online. The result card's offers are off in every versus round, and the HUD
  chest hides while online. An ad there would leave the friend waiting.
- **The clock counts active play only.** It runs in the render loop past the
  pause gate. Behind a card, a menu, an ad or a hidden tab it stands still.
- **After a granted video, no break follows at once.** The video charges the
  break clock. The Bomb rematch also leaves its card without a break.
- **Audio and the gameplay bracket.** Every ad goes through `useAds`. That
  hard-stops the music, kills every one-shot sound and raises `isAdShowing`
  (sim frozen, audio suspended, portal `gameplayStop`) in the same call
  stack, before the SDK is asked. The music comes back when the ad has closed.
  Every await is capped (75 s interstitial, 90 s rewarded), so a dead SDK
  cannot strand the game.
- **Skipped, failed or no-fill videos grant nothing.** The card stays as it
  was, and its offer is used up.
- **A key never starts a video.** Enter and Space press Next or Rematch.
  The offer needs a tap that began on it after the card armed.

## Verified

- Unit tests pin the offer rule (`tests/snap/adOffers.test.ts`): win, loss,
  draw, not ready, grace, used, coin builds, versus, online. They also pin the
  scene's online guards and that keys never press the offer.
- A browser check ran the built Poki bundle against a stub SDK whose videos
  take 1.5 s:
  - inside the grace, the card offers nothing;
  - after it, ×2 doubled the paid coins on the card and in the save;
  - the Bomb rematch added a Bomb, went straight into a live board with
    "Try it!" on the bomb, and no break ad followed the video;
  - no gameplay start reached the portal between the card and the video;
  - no page errors.

## Open questions for the owner

- **CrazyGames has no paced break.** The frame turns it off on CrazyGames
  because the full release is graded on an uninterrupted core loop. The
  ads plan used on other games plays it on the CrazyGames **full** release
  only. That decides whether a CrazyGames full release earns from
  interstitials at all.
- **The first break comes at 240 s of active play** (the ads plan's release
  value, set 21 Dec 2026 by #ads-1.0; the frame had 720 s). **On Poki it waits
  480 s until 1.0.0**, while the Player Fit Tests run: `BREAK_AD_FIRST_GAP_FIT_TEST_S`
  in `src/use/useBreakInterstitial.ts`, and a test fails from 1.0.0 on until
  that constant is deleted.
