// Snap Duel Masters' entry to the preview-video pipeline (#base-89):
//   pnpm preview:video [flags]      → record.mjs's CLI with snap.config.mjs
// (preview.config.mjs and its scenarios are the donor's: #cleanup-15.)
process.env.PREVIEW_CONFIG ||= 'snap.config.mjs'
const { main } = await import('./record.mjs')
main()
  .then((code) => { process.exitCode = code })
  .catch((err) => { console.error(`\n✗ ${err.stack ?? err.message}\n`); process.exitCode = 1 })
