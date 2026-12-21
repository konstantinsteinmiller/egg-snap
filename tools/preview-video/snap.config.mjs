/**
 * ─── Egg Snap — preview-video configuration (#base-89) ─────────────
 *
 *   pnpm preview:video                         # every format, every scenario
 *   pnpm preview:video --formats crazygames    # the CrazyGames set only (4 sizes)
 *   pnpm preview:video --formats 10s,30s       # the short and the long pair
 *   pnpm preview:video --only-setup            # stop on the opening frame
 *   pnpm preview:video --no-clean              # with the interface on
 *
 * Output, one folder per quality:
 *   preview-videos/lossless/<scenario>-<format>-<orientation>-<W>x<H>.mp4 (+ .png)
 *   preview-videos/high/…   the upload copies (H.264 4:2:0)
 *
 * The clips are a scripted match, not a recording of one: the board is staged
 * through `window.__snap` (dev only), the player's shots are real pointer
 * drags (the pull band is on screen), and the egg's shots are written down.
 * Every shot was chosen offline through the real sim so its outcome holds for
 * ±1.2° of aim and ±4 % of power (scenarios/_snap.mjs has the stories).
 */

export default {
  title: 'Egg Snap',
  locale: 'en-US',

  server: {
    mode: 'dev',
    port: 47861,
    command: 'pnpm',
    args: ['exec', 'vite', '--port', '{port}', '--strictPort'],
    env: { VITE_CACHE_DIR: 'node_modules/.vite-preview' },
    hotReload: false
  },

  // The board canvas renders at css × dpr (capped at 3); 2 keeps every bitmap
  // on an integer ratio.
  formats: {
    // CrazyGames: 15-20 s, no sound, 1920x1080 and 1080x1920, under 50 MB,
    // no logos, promotional text, cursor or black frames; the static cover is
    // the opening frame.
    crazygames: {
      durationMs: 18_000,
      // #vid-3: full HD, HD, 2:3 portrait and 9:16, each in success and fail.
      orientations: {
        landscape: { width: 1920, height: 1080, dpr: 2, isMobile: false, hasTouch: false },
        hd: { width: 1280, height: 720, dpr: 2, isMobile: false, hasTouch: false },
        portrait23: { width: 1080, height: 1620, dpr: 2, isMobile: true, hasTouch: true },
        portrait: { width: 1080, height: 1920, dpr: 2, isMobile: true, hasTouch: true }
      },
      scenarios: { success: 'snap-success', fail: 'snap-fail' }
    },
    // #vid-3: the short pair (10 s), a portal's preview slot. The comeback's
    // last three beats on world 5; "so close" cut down, on world 6.
    '10s': {
      durationMs: 10_000,
      orientations: {
        landscape: { width: 1280, height: 720, dpr: 2, isMobile: false, hasTouch: false },
        portrait: { width: 720, height: 1280, dpr: 2, isMobile: true, hasTouch: true }
      },
      scenarios: { success: 'snap-success-10s', fail: 'snap-fail-10s' }
    },
    // #vid-3: the 30 s pair is a different story, not a padded short one:
    // success = a lost round, then the whole comeback in another world;
    // fail = a won round, then "so close" in another world, and the retry.
    '30s': {
      durationMs: 30_000,
      orientations: {
        landscape: { width: 1920, height: 1080, dpr: 2, isMobile: false, hasTouch: false },
        portrait: { width: 1080, height: 1920, dpr: 2, isMobile: true, hasTouch: true }
      },
      scenarios: { success: 'snap-success-30s', fail: 'snap-fail-30s' }
    },
    // #Screen-1: short takes whose PNG frames become the store screenshots
    // (pnpm screenshots:promo picks the frames). Never part of a plain
    // `pnpm preview:video`: `only` lists its own scenario ids.
    screens: {
      durationMs: 3_400,
      orientations: {
        landscape: { width: 1920, height: 1080, dpr: 2, isMobile: false, hasTouch: false },
        portrait: { width: 1080, height: 1920, dpr: 2, isMobile: true, hasTouch: true }
      },
      scenarios: { hud: 'screen-hud', w1: 'screen-w1', w4: 'screen-w4', w5: 'screen-w5', w6: 'screen-w6' },
      only: ['hud', 'w1', 'w4', 'w5', 'w6'],
      quality: ['high']
    },
    // Poki's animated thumbnail: square, 4-6 s, 50 fps or more, two scenes.
    poki: {
      durationMs: 5_000,
      fps: 60,
      orientations: {
        square: { width: 1080, height: 1080, dpr: 2, isMobile: false, hasTouch: false }
      },
      scenarios: { success: 'snap-poki' },
      only: ['success']
    }
  },

  scenarios: ['success', 'fail'],
  fps: 30,
  quality: ['lossless', 'high'],
  outDir: 'preview-videos',
  capture: 'virtual',
  seedRandom: 7,

  // ── Interface ──
  // The table, the board, the pucks, the egg and the pull band stay: they are
  // the game. Everything else goes: the HUD and corner buttons, turn banners,
  // callouts with words, the world-1 pull arrows and the idle lesson, the
  // result card and every modal (teleported to <body>, outside #app).
  clean: {
    enabled: true,
    keep: [],
    hide: [
      '.snap-hud', // stage badge, puck pips, coins, chest
      '.snap-corner', // mute, map, modes, settings, shop, meta buttons
      '.snap-banners', // turn and goal banners, "thinking…"
      '.npc-special', '.frozen-skip', '.boss-intro', '.boss-down', // callouts with words
      '.npc-label', // "Opponent is aiming…" over the egg (added after the first take)
      '.game-text', // safety net: any label in the game's display font, so a new one can't leak in
      '.multi-kill', // "Double!"
      '.pull-arrows', '.drag-lesson', // the world-1 teaching layer
      '.f-reward', // the result card's overlay (it lives inside #app, not teleported)
      'body > :not(#app)' // modals, toasts
    ],
    suppressCanvasText: true,
    // The game's own clean flag: no HUD rows to make room for, so the board
    // and the egg fill the frame (game/snap/layout.ts, #base-52).
    urlParams: { clean: '1' }
  },

  urlParams: {}
}
