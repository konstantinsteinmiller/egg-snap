# i18n sweep (#base-83), 18 Dec 2026

The question: is every word Snap shows translated in all 21 locales, and does it
fit on every screen size, including Chinese, Japanese, Korean (CJK) and
right-to-left Arabic?

## Completeness

- **Parity test**: every locale carries every English key, with the same
  `{slots}` and no blanks (`tests/legion/i18nParity.test.ts`, 81 tests).
- **Untranslated copies**: 403 keys reach Snap's screens. A scan found the
  values that still equal the English text. Nearly all are correct as they
  are: Arena, Boss, Audio, Lobby, Start, Mega!, Wow!, "Best of 3",
  Obsidian, Arenas, Options, Rare, General, Later. Three were wrong:
  - German and Dutch used "Stage" for a locked skin, where the rest of their
    UI says "Etappe" and "Level";
  - Dutch had "Claim" where its own other button says "Claimen".
- **Hardcoded text**: a scan of every Snap template found no visible copy
  outside i18n. Every `aria-label`, `title` and `placeholder` is bound to a
  translation.
- One component, `FSpeechBubble`, asks for a key no locale has. It is never
  rendered, so it is listed as #cleanup-14.

## Fit, on screen

`scripts/i18n-sweep/sweep.mjs` opens the plain web build in every locale on
three viewports:

- desktop 1280×720;
- the smallest portrait phone, 320×658;
- landscape phone 740×360.

On each it walks every Snap screen: HUD, shop and its three tabs, map, modes,
options, result, gift prompt, "New!" card, stage 2 and a loss. That is 63 runs
and about 690 screens. It flags text that:

- spills out of its button or panel;
- leaves the screen where no scroller can bring it back;
- is cut by an ellipsis;
- sits under another element in the top dialog.

The first full run found:

| Problem | Where | Fix |
|---|---|---|
| The gift title was cut off ("GESCHENK FÜR DEN ERSTE…") | 14 locales, mostly on the 320 px phone, also es, ru and uk on desktop | Dialog titles shrink to fit (down to 70 %) before an ellipsis may cut them. The 12 longest translations were shortened to the compact form English uses ("First win gift!" → "victory gift") |
| The close button covered the third shop tab ("Specials" and its translations) | 11 locales on the 320 px phone | The tab row leaves the close button its room. On narrow phones the tabs share the row equally and their labels fit themselves |
| Tab labels lost their last letter ("ФИШКI") | Russian, German, Korean on the 320 px phone | Same fix. A tab sized by its own label shrank along with the label and never fitted |
| Long words spilled out of shop cards ("Классическое дерево") | Russian, Kazakh on the 320 px phone | Card names fit themselves to the card |
| Korean broke words mid-syllable ("네온 그/리드") | Korean, every size | Korean breaks between words (`word-break: keep-all`) |
| A Japanese line started with a small っ ("く/っつく") | Japanese | Strict Japanese line breaking |

After the fixes, a full run (63 runs, 691 screens) found only five tab labels
that still did not fit on the 320 px phone. Those were fixed by tighter tab
padding on narrow phones and a 62 % floor for tab labels. A rerun of the
affected locales (es, kk, pl, pt, uk, plus ja, it; 21 runs, 224 screens) found
**no issues**. Every sampled screenshot measures SHARP.

## CJK and right to left

- **Arabic** boots right to left (`dir="rtl"`). The HUD, the map path (stage
  1 on the right), the dialogs and the buttons mirror. Text uses the Arabic
  system faces after the game's Latin display face.
- **Chinese, Japanese, Korean** each now get their own system fonts first.
  The three used to share one stack, with the Chinese face first on macOS and
  the Japanese faces first on Windows. So Japanese on a Mac, and Chinese on
  Windows, drew shared characters in the other language's letterforms.
- **Thai and Hindi** fall through to the system's own fonts. Their
  screenshots render cleanly.

## Limits

- **Fit is measured; the wording is not reviewed.** A native speaker still
  needs to read every locale. The shortened gift titles also need that read.
- **The sweep sees what a fresh player reaches in two stages.** Stage names
  and screens from later worlds are covered by the parity test only. So are
  online-lobby states other than the first and the versus result card.
- The fit floor is 70 % for titles and card names, 62 % for tab labels on
  narrow phones. A future, longer string past that floor would show an
  ellipsis again. The sweep catches it if it is re-run after copy changes.
