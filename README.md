# Egg Snap

**Flick your pucks, knock the egg's pucks off the board.** A turn-based
puck-flicking board duel for web portals: pull back, aim, release. Five worlds
of five stages (Toy Table, Workshop, Frozen Pond, Candy Factory, Magnet Lab),
each stage with one new idea and a boss egg at the end of every world. Special
pucks (bomb, glue, orbit), stars, skins and boards, a 2-player mode on one
device, and an egg that babbles at you in its own made-up language.

The game was called "Snap Duel Masters" until 20 Dec 2026. It was renamed
"Egg Snap": the opponent plays with its baby eggs, and "Duel Masters" is a
Wizards of the Coast trademark (`docs/name-check.md`).

## How to play

Press on one of your pucks, drag back like a slingshot and let go. Push every
enemy puck off the table before you lose yours. Mouse or touch. Tap a special
puck on the board to see what it does. The full player-facing copy (short
description, description, how to play, controls, portal categories) is in
[`description.md`](description.md).

## Docs

- **Plan:** `old-tech-root/implementation-plan.md` (authoritative, git-ignored
  folder); checklist in [`roadmap.md`](roadmap.md)
- **Store copy:** [`description.md`](description.md) (listing text, categories), [`docs/store-text.md`](docs/store-text.md) (features, per-portal notes)
- **Ads:** [`docs/ads.md`](docs/ads.md)
- **Poki playtest setup and events:** [`POKI-TEST.md`](POKI-TEST.md)
- **Portal build QA:** [`docs/portal-qa.md`](docs/portal-qa.md)
- **Save proof:** [`docs/save-hydration-proof.md`](docs/save-hydration-proof.md)
- **i18n sweep:** [`docs/i18n-sweep.md`](docs/i18n-sweep.md)
- **Latest playtest:** [`docs/playtest-2026-12-18.md`](docs/playtest-2026-12-18.md)

```
pnpm dev                      # the game at /
pnpm test                     # vitest (tests/snap/** is the Snap suite)
pnpm balance                  # stage balance harness (three bots per stage)
pnpm build:<platform>         # crazy-web, poki, playgama, gamepix, gamemonetize, itch, wavedash, …
```

The zip scripts use `scripts/zip-dist.mjs` (a real PKZIP).
`tar -a -cf x.zip` writes a TAR on machines where Git's tar comes first.

Checks against a built bundle:

- `node scripts/portal-qa/qa.mjs <dist> <platform> <out>`: boot under a portal
  hostname, with SDK calls, size, outside requests and screenshots;
- `node scripts/save-proof/proof.mjs <dist> <platform> <out>`: the save
  survives a reload;
- `node scripts/i18n-sweep/sweep.mjs <dist> <out>`: every locale fits.

On the dev server and on localhost, `window.__snap` drives the game: load a
stage, force a win, set coins.

## Origin

Built on the Merge Legions frame: platform builds, SaveManager, ads, i18n in
21 locales, the F-component UI kit. That game's code is still in the tree,
dormant. It is marked for cleanup on the roadmap (`#cleanup-*`) and is not
removed without the owner's approval. The original Snap prototype is kept in
`old-tech-root/` for reference.
