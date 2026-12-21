// The judged findings of the roadmap #15 audit (21 Dec 2026). Each finding
// names the screenshots (`out/snap/shots/<shot>.png`) and the region to crop
// for the report, in CSS px (phone shots are scaled by the report).
//
// verdict: paint = a new painting would make the UI more consistent
//          wire  = painted art for it already exists, only wire it
//          fix   = not paint: layout or behaviour around the painted kit
//          keep  = stays procedural on purpose

export const VERDICTS = {
  paint: { label: 'Paint it' },
  wire: { label: 'Wire existing art' },
  fix: { label: 'Fix layout / behaviour' },
  keep: { label: 'Keep procedural' }
}

export const FINDINGS = [
  {
    id: 'UIP-01', verdict: 'wire', prio: 'high',
    title: 'Two-player round result: a flat blue gradient card',
    where: 'Local 2 players, after every round (SnapVersusResult).',
    code: 'src/components/snap/SnapVersusResult.vue .vs-card: linear-gradient(180deg, #2b3f9e, #1b2763), border-radius 1.2rem',
    fit: 'No. It is the only screen in the game that is a plain blue app panel: no frame, no wood, no paper. It sits over the painted board between painted buttons.',
    rec: 'Put it on the painted F-Modal frame with the title on its plaque (as the first-win gift), the two scores on paper plates with the painted puck of each side, and one secondary button tone (UIA-02). Needs no painting. The card also never showed on the dev server before this audit: a TypeScript `as const` in its pug template was a syntax error there (fixed).',
    todo: 'new row UIP-01',
    shots: [{ shot: 'desktop-versus-result', x: 425, y: 165, w: 430, h: 390 }, { shot: 'phone-versus-result', x: 0, y: 250, w: 390, h: 380 }]
  },
  {
    id: 'UIP-02', verdict: 'fix', prio: 'high',
    title: 'The meta row (achievements, duel pass, daily rewards, free coins) is almost never on screen',
    where: 'Bottom right, between matches only. A match starts at once after every result, and when the egg opens a session it starts before the player can tap anything. So a returning player sees the row only blurred behind the result card.',
    code: 'src/views/SnapScene.vue: template(v-if="inMatch && !versus") → specials bar, div.meta-row(v-else-if) → only while no match runs',
    fit: 'The buttons are painted and fit. But a painted button nobody can reach adds nothing. Roadmap #16 now unlocks daily rewards after stage 6 and achievements after stage 7, and both pop with a glow the first time they appear. Behind the result card, that pop is hard to see.',
    rec: 'Owner decision. Option A: show the meta row on the result card itself (a row of painted squares under the buttons). Option B: keep the row in the corner during the player\'s turn and move the specials bar above it. Option C: put the row on the stage map. A is the smallest change and the moment players look for rewards.',
    todo: 'new row UIP-02 (owner decision)',
    shots: [{ shot: 'desktop-meta-row', x: 1100, y: 585, w: 180, h: 135, note: 'after "Stages" on a result card' }, { shot: 'desktop-result-lose', x: 1080, y: 560, w: 200, h: 160, note: 'where a player usually sees it' }]
  },
  {
    id: 'UIP-03', verdict: 'wire', prio: 'high',
    title: 'The result card has no panel (still open: UIA-01)',
    where: 'Result card after every campaign match.',
    code: 'src/components/atoms/FReward.vue + SnapResultCard.vue: title, stars, coins and rank float on the blurred board under a ribbon at the top edge',
    fit: 'Partly. Every part is painted, but they float on a blur with no frame, and the ribbon hangs far above the content. Every other dialog sits in the painted frame.',
    rec: 'As UIA-01: the painted modal frame, with the ribbon on its top edge and the star captions on a paper plate.',
    todo: 'UIA-01 (open)',
    shots: [{ shot: 'desktop-result-win', x: 470, y: 0, w: 340, h: 610 }]
  },
  {
    id: 'UIP-04', verdict: 'paint', prio: 'med',
    title: 'Player seats in 2-player mode: navy glass pills',
    where: 'Local 2 players: "Player 1 · 0" and "Player 2 · 0" at each player\'s edge (and online).',
    code: 'src/views/SnapScene.vue .vs-seat: rgba(15, 26, 48, 0.72) pill, 2px #0f1a30 border',
    fit: 'No. Dark translucent glass pills next to the painted plaques of the campaign HUD.',
    rec: 'Paint a seat name plate: a short walnut plank with a puck socket on the left and a gold-rimmed score window on the right, plus a lit version for the side whose turn it is. Until then, the painted turn-badge spares (walnut, plum; UI-04) can carry them.',
    todo: 'new row UIP-04 (sheet snap-ui-parts-2)',
    shots: [{ shot: 'desktop-versus-match', x: 140, y: 58, w: 140, h: 50 }, { shot: 'desktop-versus-match', x: 140, y: 658, w: 140, h: 50 }]
  },
  {
    id: 'UIP-05', verdict: 'paint', prio: 'med',
    title: 'Achievement icons: the same grey trophy on a slate tile in every row',
    where: 'Achievements dialog, the icon of each row.',
    code: 'src/components/organisms/AchievementsModal.vue (the donor\'s generic trophy glyph tile)',
    fit: 'Partly. The rows are painted plates, but every row shows the same small trophy on a dark slate square, which reads as a placeholder.',
    rec: 'Paint one medallion per achievement family in the gouache style: first win, stars, 3-star stage, win streak, boss beaten, pucks knocked off, multi-kill, worlds. Eight medallions on one sheet; a locked row shows its medallion greyed.',
    todo: 'new row UIP-05 (sheet snap-ach-medals)',
    shots: [{ shot: 'desktop-achievements', x: 368, y: 205, w: 545, h: 300 }]
  },
  {
    id: 'UIP-06', verdict: 'wire', prio: 'med',
    title: '"New!" lesson card: the mini-board is a CSS checker',
    where: 'The "New!" card before a new stage idea (stage 1, every boss, every new board element).',
    code: 'src/components/snap/SnapNewIdeaCard.vue .idea-board: repeating-conic-gradient(#a8693a, #e9c99a)',
    fit: 'Partly. The frame, ribbon, pieces and caption are painted, but the board under them is a flat two-colour checker, while the real board just behind it wears the painted seamless tiles.',
    rec: 'Draw the mini-board with the painted tiles of the board skin in use (TILE-01, `images/snap/boards/<skin>-light/-dark`) and the board frame. With UIA-14 (show the egg and the pull-back on the first card).',
    todo: 'new row UIP-06 (with UIA-14)',
    shots: [{ shot: 'desktop-first-card', x: 475, y: 150, w: 330, h: 340 }]
  },
  {
    id: 'UIP-07', verdict: 'wire', prio: 'low',
    title: 'First-win gift: CSS sunburst behind the prize',
    where: 'First-win gift prompt.',
    code: 'src/components/snap/SnapGiftPrompt.vue .gift__rays: repeating-conic-gradient + radial mask',
    fit: 'Mostly. It reads as a glow, but the result card already turns the painted light rays (`images/snap/ui/reward-rays.webp`) behind its stars, so the two reward moments look different.',
    rec: 'Use the painted reward rays here too (same image, smaller).',
    todo: 'new row UIP-07',
    shots: [{ shot: 'desktop-gift', x: 545, y: 250, w: 190, h: 160 }]
  },
  {
    id: 'UIP-08', verdict: 'paint', prio: 'low',
    title: 'Dividers: a gradient line with a dot in Options, dashed lines between map worlds, a dotted path between map stops',
    where: 'Options (under difficulty and graphics), stage map (between worlds and between stops).',
    code: 'src/components/organisms/OptionsModal.vue .opt-rule (linear + radial gradient); src/components/snap/SnapStageMap.vue world border-top dashed, ::after dotted path',
    fit: 'Mostly. They are thin and warm-coloured, so they do not jump out, but they are the only line work in the dialogs that is not painted.',
    rec: 'Paint one small divider set: a thin brass rule with a rivet in the middle (Options, map worlds) and a dotted crumb trail (map path). One sheet, tiled horizontally. Low priority: only worth it with the next kit sheet.',
    todo: 'new row UIP-08 (with the next kit sheet)',
    shots: [{ shot: 'desktop-options', x: 370, y: 270, w: 540, h: 30 }, { shot: 'desktop-map', x: 365, y: 130, w: 470, h: 120 }]
  },
  {
    id: 'UIP-09', verdict: 'fix', prio: 'med',
    title: 'Options: the red reset button peeks out above "Close"',
    where: 'Options dialog, desktop only (on a phone the reset button shows in full above "Close").',
    code: 'src/components/organisms/OptionsModal.vue: the scrolling list ends under the footer, the reset slab\'s top edge shows over "Close"',
    fit: 'No. A sliver of red slab above the close button looks like a rendering error.',
    rec: 'Give the list bottom padding so the reset button scrolls fully into view, or move it above the graphics row. With UIA-07 (the darker painted brick plate).',
    todo: 'new row UIP-09 (with UIA-07)',
    shots: [{ shot: 'desktop-options', x: 540, y: 590, w: 200, h: 80 }, { shot: 'phone-options', x: 120, y: 610, w: 150, h: 130, note: 'phone: in full' }]
  },
  {
    id: 'UIP-10', verdict: 'fix', prio: 'low',
    title: 'Keyboard focus: a square gold outline around round painted buttons',
    where: 'Any button after a key press: the close X, pass tiles, the rank chip, gift buttons.',
    code: 'src/App.vue: button:focus-visible { outline: 0.18em solid #ffd84a }',
    fit: 'Mostly. The colour is the kit\'s gold (owner 2026-12-20), but a square box around a round or notched painted button looks like a browser default.',
    rec: 'Keep it procedural (it has to follow every control), but follow the shape: `border-radius: inherit` on the outline, and a soft gold drop-shadow ring on round buttons (close X, HUD squares, medallions) instead of the box.',
    todo: 'new row UIP-10',
    shots: [{ shot: 'desktop-daily', x: 928, y: 205, w: 76, h: 76 }, { shot: 'desktop-pass', x: 360, y: 365, w: 75, h: 90 }]
  },
  {
    id: 'UIP-11', verdict: 'wire', prio: 'low',
    title: 'Treasure chest "+100": a flat orange pill (still open: UIA-16)',
    where: 'Top right under the coin badge, every match.',
    code: 'src/components/organisms/TreasureChest.vue: orange fill + shadow chip',
    fit: 'No. A flat orange pill with white text under a painted chest.',
    rec: 'As UIA-16: the short painted label ribbon (UI-03 `label-ribbon-short`) with dark-ink text, or a gold plate from the kit.',
    todo: 'UIA-16 (open)',
    shots: [{ shot: 'desktop-match-hud', x: 1205, y: 45, w: 75, h: 90 }]
  },
  {
    id: 'UIP-12', verdict: 'keep', prio: 'low',
    title: 'Stays procedural on purpose: scrims, vignette, aim band, sheens, the board canvas',
    where: 'Every screen.',
    code: 'fm-scrim / f-reward / idea-overlay backdrops, snap-shake::after vignette, SnapAimOverlay band, coin-badge::before sheen, the board canvas',
    fit: 'Yes. Backdrops and vignettes are light, not objects. The aim band follows the finger. The coin sheen is a moving light over painted art. The board canvas already draws only painted parts.',
    rec: 'Keep. A painting would add bytes and nothing a player would notice.',
    todo: 'listed under "Not painted on purpose"',
    shots: [{ shot: 'desktop-first-hud', x: 0, y: 0, w: 1280, h: 720, note: 'vignette at the edges' }]
  }
]
