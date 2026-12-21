// The egg's voice (#base-79, owner 2026-12-20): no words in any language, a
// made-up egg babble, so nothing needs translating; the emotion carries it.
// Three character designs for ElevenLabs Voice Design, each previewed three
// times speaking the same line, which runs taunt → startled → sad → cheer.

export const PREVIEW_TEXT =
  '[mischievous] Nyeh-heh-heh! Wobba-wobba, poko-loko-yoo! [gasps] Wah! Eggy-boo?! ' +
  '[sad] Ooh noo-wo... bweeeh, plipp-plopp... [excited] Yippa-yappa! Eggo-champo-YAAA! [laughs] Hee-hee-hee!'

export const DESIGNS = [
  { id: 'squeak', title: 'Squeaky toy egg',
    description: 'A tiny round cartoon egg creature with a squeaky, very high, bubbly voice, babbling in a made-up gibberish language like a cute wind-up toy. Extremely expressive, giggly and mischievous, fast bouncy delivery, clean studio recording.' },
  { id: 'goof', title: 'Goofy puppet egg',
    description: 'A chubby goofy cartoon egg with a warm, slightly nasal, wobbly mid-pitched voice, speaking cheerful nonsense words like a silly puppet on a kids show. Over-the-top dramatic emotions, big comedic timing, clean studio recording.' },
  { id: 'gremlin', title: 'Cheeky gremlin egg',
    description: 'A cheeky little egg gremlin with a raspy, crackly, slightly sped-up voice, chattering made-up gibberish, cackling and sulking theatrically like a tiny cartoon villain. Playful, never scary, clean studio recording.' }
]

// The moments the egg reacts to (src/views/SnapScene.vue `reactEgg` and the
// engine's npc emotion). Three takes each, so a busy match does not repeat.
// Gibberish only: no real word in any language.
export const CUES = [
  { id: 'taunt', note: 'the player shot and knocked nothing off', lines: [
    '[mischievous] Nyeh-nyeh-nyeh! Poko-miss-o!', '[laughs] Hee-hee! Wobba-flopp!', '[teasing] Ooh-la-la, nopey-nope! Hehe!'] },
  { id: 'happy', note: 'the egg knocked one of your pucks off', lines: [
    '[excited] Yippa! Boinky-boo!', '[laughs] Ha-ha! Plonko-gone-o!', '[giggles] Hee-hee, byeee-bo!'] },
  { id: 'sad', note: 'the egg lost pucks (a multi-kill, its own miss)', lines: [
    '[sad] Ooh noo-wo... bweeeh.', '[whimpers] Myuuh... plipp-plopp...', '[sighs] Awww, eggy-sniff...'] },
  { id: 'hit', note: 'a blast went off, or you armed a special puck', lines: [
    '[gasps] Wah!', '[surprised] Eep! Bonko?!', '[startled] Woah-oh! Yikesy!'] },
  { id: 'aim', note: 'the egg starts thinking about its shot (sparingly)', lines: [
    '[curious] Hmmm... boop-a?', '[thoughtful] Hmm-hmm, tikki-tak...', '[sly] Ooh-hoo... wiggle-wiggle...'] },
  { id: 'win', note: 'the egg wins the match', lines: [
    '[excited] Yippa-yappa! Eggo-champo-YAAA!', '[laughs] Wa-ha-ha! Eggy numero-uno!', '[cheering] Wooo-hoo! Shelly-shelly-yay!'] },
  // Roadmap #17 (21 Dec 2026): the egg loses 2+ pucks in one shot and swears
  // under its breath, cartoon-style: angry mumbled gibberish, never a real word.
  { id: 'grumble', note: 'the egg lost 2+ of its pucks in one shot (angry mumbled swearing, short: about 2 s)', lines: [
    '[angry muttering] Grrr... shmakka-bonk!',
    '[grumbling] Hmph! Flubba-crunk!',
    '[furious] Rrrgh! Shnick-SHMOOK! Bah!'] },
  { id: 'lose', note: 'the egg loses the match', lines: [
    '[crying] Waaah! Noo-wo-wo-woo!', '[dramatic] Bwaaa... eggy-crack... [sobs]', '[sad] Ooooh... plopp. [sighs] Bweh.'] }
]
