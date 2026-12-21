# UI paint audit (roadmap #15)

Finds UI that is still drawn by CSS/SVG instead of the painted Storybook Gouache kit.

## Egg Snap

`snap-audit.mjs` walks every Egg Snap screen on desktop (1280×720) and phone (390×844 @2×) through the dev handle
`window.__snap`: first-time HUD, "New!" cards, results, gift, meta dialogs (achievements, pass, daily), shop tabs,
map, modes, options, leaderboard, boss, "Ouch", 2-player arena/match/result, online lobby. On each screen it runs
`census.js`, which lists every visible element (and pseudo element) with CSS-drawn paint and no painted image, mapped
to its Vue component, and crops each one. `snap-findings.mjs` holds the judged findings (paint / wire existing
art / fix / keep). `snap-report.mjs` builds `reports/ui-audit-15/index.html` from both.

```sh
npx vite --port 5391 --strictPort --host 127.0.0.1    # check the served <title> is Egg Snap
node tools/ui-audit/snap-audit.mjs                     # → tools/ui-audit/out/snap/ (shots, crops, states.json)
node tools/ui-audit/snap-report.mjs --open             # → reports/ui-audit-15/index.html, opened in Brave
```

`UI_AUDIT_URL` picks another server and `ONLY=desktop|phone` runs one view. Judge every hit by eye: painted parts
with a CSS fallback (a border-image over a gradient) and scrims show up as census hits too. Open items go to
`ui-todo.md` (section "UI paint audit").

Harness traps: block outside hosts only (the dev server serves `src/utils/pokiPlugin.ts` and friends, and a
`/poki/` route filter breaks the boot). The meta row is only up between matches, so the walk reaches it through a
result card's "Stages" button.

## Merge Legions (donor)

`capture.mjs` / `capture2.mjs` are the donor's walk through `window.__video` (Merge Legions screens). They do not
run against Egg Snap.
