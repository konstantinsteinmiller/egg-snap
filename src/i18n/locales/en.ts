// English source bundle. Single source of truth for translation keys — every
// new player-facing string gets a key here first; the per-language files in
// this folder mirror the shape. Vite ships each non-English locale as its own
// lazy chunk (see `src/i18n/index.ts`).
export default {
  // Egg Snap: the match HUD, banners, result card and shop.
  'snap': {
    'play': { 'slam': 'Flip the table', 'block': 'Tap now!', 'dare': 'One shot. Bet you can\'t!', 'trick': 'Trick shot!', 'album': 'Album', 'unknown': 'Not hatched yet' },
    'yourTurn': 'Your turn',
    'opponentTurn': 'Opponent\'s turn',
    'opponentThinking': 'Opponent is aiming…',
    'goalHint': 'Push the enemy pucks off the board!',
    'dragLesson': 'Pull back from your puck, then let go to shoot it.',
    // "New!" card per stage idea (#base-29): five words at most.
    'idea': {
      'new': 'New!',
      'tapAnywhere': 'Tap anywhere',
      'w1_1': 'Knock them off the board!',
      'w1_2': 'Make any puck a bomb!',
      'w1_3': 'Butter slides. Mind the pan!',
      'w1_4': 'Boards bounce. Goal\'s wide open!',
      'w1_5': 'Hit the big egg sideways!',
      'w2_1': 'Crates break after two hits!',
      'w2_2': 'Holes swallow any puck!',
      'w2_3': 'A goal counts double!',
      'w2_4': 'Belts carry pucks every turn!',
      'w2_5': 'The arm never stops turning!',
      'w3_1': 'Ice makes pucks glide far!',
      'w3_2': 'Snow stops pucks cold!',
      'w3_3': 'Thin ice cracks, then breaks!',
      'w3_4': 'Frost pucks freeze on touch!',
      'w3_5': 'The ice wall grows back!',
      'w4_1': 'Gumdrops stop pucks dead!',
      'w4_2': 'Hit jawbreakers hard: they split!',
      'w4_3': 'Pucks jump between twin swirls!',
      'w4_4': 'Fizz bends a puck\'s path!',
      'w4_5': 'King Gummy makes minions!',
      'w5_1': 'Magnets pull passing pucks in!',
      'w5_2': 'Repulsors push pucks away!',
      'w5_3': 'Magnets drag their neighbours!',
      'w5_4': 'Plates swap the standing gates!',
      'w5_5': 'Dr. Ohm flips every magnet!',
      'w6_1': 'No corners: mind the edges!',
      'w6_2': 'Two islands, one bridge!',
      'w6_3': 'The outer ring falls away!',
      'w6_4': 'The egg has your specials!',
      'w6_5': 'The Grandmaster changes the board!',
      'remix': 'Ideas from every world, mixed!'
    },
    // Phase D (#base-31..40): stars, result card, map, stage names, pass, achievements, first-win gift.
    'stars': {
      'win': 'Win',
      'keep': 'Keep {n} pucks',
      'quick': '{n} shots or fewer'
    },
    'result': {
      'next': 'Next:',
      'nextButton': 'Next',
      'rematch': 'Rematch',
      'stages': 'Stages',
      'newBest': 'New best!',
      'worldSoon': 'World {n} is coming soon!'
    },
    'map': {
      'title': 'Stages',
      'world': 'World {n}',
      'world1': 'Toy Table',
      'world2': 'Workshop',
      'world3': 'Frozen Pond',
      'world4': 'Candy Factory',
      'world5': 'Magnet Lab',
      'world6': 'The Masters\' Table',
      'remix': 'Remix',
      'remixHint': 'Beat the Grandmaster',
      'round': 'Round {n}',
      'play': 'Play',
      'soon': 'Coming soon',
      'stage': 'Stage {n}',
      'boss': 'Boss'
    },
    'stageName': {
      'w1_1': 'First Flick',
      'w1_2': 'Short Fuse',
      'w1_3': 'Breakfast',
      'w1_4': 'Face-Off',
      'divider': 'The Divider',
      'pinball': 'Pinball Corner',
      'w1_5': 'Big Yolk',
      'w2_1': 'Harbour',
      'w2_2': 'Mini Golf',
      'w2_3': 'Kick-Off',
      'w2_4': 'Checkout',
      'w2_5': 'Clank',
      'w3_1': 'Black Ice',
      'w3_2': 'Snowdrift',
      'w3_3': 'Thin Ice',
      'w3_4': 'Freezer',
      'w3_5': 'Frost Queen',
      'w4_1': 'Gumdrops',
      'w4_2': 'Jawbreakers',
      'w4_3': 'Wormholes',
      'w4_4': 'Fizz',
      'w4_5': 'King Gummy',
      'w5_1': 'Attract',
      'w5_2': 'Repel',
      'w5_3': 'Polarity',
      'w5_4': 'Trapdoors',
      'w5_5': 'Dr. Ohm',
      'w6_1': 'Cross Board',
      'w6_2': 'Island Hop',
      'w6_3': 'Shrinking Board',
      'w6_4': 'Mirror Match',
      'w6_5': 'The Grandmaster',
      'remix': 'Remix'
    },
    'pass': {
      'tierSkin': 'Tier {n}: {name}', 'skin': 'Skin', 'rareSkin': 'Rare skin',
      'title': 'Duel Pass',
      'perWin': 'per win',
      'perKnockOff': 'per knock-off',
      'perStar': 'per star',
      'maxed': 'PASS COMPLETE',
      'tier': 'Tier {n}: {coins} coins',
      'tierChest': 'Tier {n}: chest, {coins} coins'
    },
    'achSubtitle': 'Reach milestones to earn coins.',
    'ach': {
      'firstWin': { 'name': 'First Victory', 'desc': 'Win your first match.' },
      'wins10': { 'name': 'On a Roll', 'desc': 'Win 10 matches.' },
      'wins50': { 'name': 'Table Champion', 'desc': 'Win 50 matches.' },
      'wins200': { 'name': 'Duel Master', 'desc': 'Win 200 matches.' },
      'knock25': { 'name': 'Flicker', 'desc': 'Knock 25 enemy pucks off.' },
      'knock200': { 'name': 'Sweeper', 'desc': 'Knock 200 enemy pucks off.' },
      'knock1000': { 'name': 'Board Clearer', 'desc': 'Knock 1,000 enemy pucks off.' },
      'stars5': { 'name': 'Rising Star', 'desc': 'Collect 5 stars.' },
      'stars15': { 'name': 'Star Collector', 'desc': 'Collect all 15 stars of world 1.' },
      'threeStar': { 'name': 'Perfect Flick', 'desc': 'Earn 3 stars on a stage.' },
      'boss1': { 'name': 'Yolk Breaker', 'desc': 'Beat Big Yolk.' },
      'streak3': { 'name': 'Hat Trick', 'desc': 'Win 3 matches in a row.' },
      'streak5': { 'name': 'Unstoppable', 'desc': 'Win 5 matches in a row.' },
      'world1': { 'name': 'Toy Table Hero', 'desc': 'Clear all 5 stages of world 1.' },
      'boss2': { 'name': 'Boss Breaker', 'desc': 'Win 2 boss matches.' },
      'world2': { 'name': 'Workshop Hero', 'desc': 'Clear all 10 stages up to world 2.' },
      'boss3': { 'name': 'Ice Breaker', 'desc': 'Win 3 boss matches.' },
      'world3': { 'name': 'Frozen Pond Hero', 'desc': 'Clear all 15 stages up to world 3.' },
      'boss4': { 'name': 'Sugar Crusher', 'desc': 'Win 4 boss matches.' },
      'world4': { 'name': 'Candy Factory Hero', 'desc': 'Clear all 20 stages up to world 4.' },
      'boss5': { 'name': 'Pole Breaker', 'desc': 'Win 5 boss matches.' },
      'world5': { 'name': 'Magnet Lab Hero', 'desc': 'Clear all 25 stages up to world 5.' },
      'boss6': { 'name': 'Checkmate', 'desc': 'Win 6 boss matches.' },
      'world6': { 'name': 'Grand Champion', 'desc': 'Clear all 30 stages up to world 6.' }
    },
    // Rewarded offers on the result card (#base-85): spoken labels only.
    'ad': {
      'doubleAria': 'Watch an ad: double your coins',
      'bombAria': 'Watch an ad: rematch with a free Bomb Puck'
    },
    'gift': {
      'title': 'First win gift!',
      'body': 'This puck skin is yours. Wear it now?',
      'later': 'Later',
      'keepOld': 'Keep old',
      'allSkins': 'All skins'
    },
    // Phase E (#base-41..48): special pucks, multi-kill callouts, pucks-left pips.
    'special': {
      'bomb': { 'name': 'Bomb Puck', 'desc': 'Blows up at its first hit and clears everything close by.' },
      'glue': { 'name': 'Glue Puck', 'desc': 'Sticks where it stops. Nothing can push it off.' },
      'orbit': { 'name': 'Orbit Puck', 'desc': 'After its first hit it curls around and sweeps the group.' },
      'airstrike': { 'name': 'Air Strike', 'desc': 'An airship bombs the egg\'s pucks: tap to drop. Uses no turn.' }
    },
    // A tap on a special puck explains it (owner 2026-12-20, SnapPuckTip).
    'unit': {
      'light': { 'name': 'Feather Puck', 'desc': 'Small and light: it slides far, and a hit sends it flying.' },
      'freezer': { 'name': 'Frost Puck', 'desc': 'Any puck it hits hard is frozen and skips a turn.' },
      'splitter': { 'name': 'Jawbreaker', 'desc': 'A hard hit breaks it into two small shards.' },
      'shard': { 'name': 'Shard', 'desc': 'A small half: light, and it stops quickly.' },
      'magnet': { 'name': 'Magnet Puck', 'desc': 'While it moves, it drags nearby pucks along.' },
      'heavy': { 'name': 'Big Yolk', 'desc': 'Huge and heavy. Hit it hard, best from the side. Bombs only shove it.' },
      'king': { 'name': 'King Gummy', 'desc': 'Heavy and bomb-proof. Calls a minion every few turns.' },
      'ohm': { 'name': 'Dr. Ohm', 'desc': 'Heavy, bomb-proof and a magnet himself. Flips every magnet each turn.' },
      'master': { 'name': 'The Grandmaster', 'desc': 'Huge, heavy and bomb-proof. Changes the board twice as he loses pucks.' }
    },
    'board': { 'title': 'Leaderboard', 'empty': 'The leaderboard loads with the next connection.', 'you': 'You', 'wins': '{n} wins' },
    'specials': { 'title': 'Special pucks', 'tryIt': 'Try it!', 'have': 'You have {n}', 'packWhat': 'What does ×{n} mean?', 'packHelp': 'One buy gives you {n} × {name}. In a match, tap it, then one of your pucks.' },
    'airstrike': { 'packHelp': 'One buy gives you {n} × {name}. In a match, tap it on your turn.', 'drop': 'Drop the bomb!', 'space': 'Space', 'click': 'Click', 'tap': 'Tap', 'auto': 'Wait, and it hits the marked puck' },
    'flag': { 'open': 'Stage menu', 'replay': 'Replay stage', 'surrender': 'Surrender', 'surrenderAsk': 'Surrender? It counts as a loss', 'stages': 'Change stage', 'back': 'Keep playing' },
    'track': { 'label': 'Next skin' },
    'wheel': { 'title': 'Lucky Wheel', 'spinning': 'Spinning…', 'respin': 'Spin again', 'continue': 'Continue', 'wonCoins': '{mult}x coins: +{coins}', 'wonSkin': 'New skin: {name}! +{coins}', 'wonBonus': 'Bonus: +{coins}', 'newSkin': 'New skin!' },
    'multi': { 'double': 'Double!', 'triple': 'Triple!', 'mega': 'Mega!', 'ouch': 'Ouch ×{n}' },
    'pips': { 'you': 'Your pucks: {n}', 'them': 'Their pucks: {n}' },
    // #base-76: Big Yolk's boss presentation.
    // World 3 (#worlds-11): every puck of the side to play is frozen.
    'frost': { 'skip': 'Frozen! Turn skipped' },
    // World 6 (#worlds-28/30) callouts and the campaign ending (#worlds-30/31).
    'masters': { 'phase': 'Phase {n}', 'shrink': 'The board shrinks!', 'goal': 'Goal! Counts double!' },
    'difficulty': { 'easy': 'Easy', 'normal': 'Normal', 'hard': 'Hard', 'next': 'Starts with the next match.', 'hint': { 'easy': 'The egg misses more and trips over its own pucks.', 'normal': 'A fair duel: the egg plays the stage as built.', 'hard': 'The egg aims true and thinks further ahead.' } },
    'ending': { 'title': 'Champion of the Table!', 'body': 'You beat the Grandmaster. Every egg in the land bows to you!', 'remix': 'Play Remix' },
    'bossShow': {
      'title': 'Boss',
      'warn': 'The boss is aiming!',
      'down': '{name} is down!'
    },
    // Phase H (#base-61..69): online 1v1 with a friend.
    'online': {
      'title': 'Play a Friend',
      'create': 'Create room',
      'join': 'Join',
      'codeLabel': 'Room code',
      'creating': 'Opening a room…',
      'waiting': 'Waiting for your friend…',
      'shareHint': 'Send your friend the link or the code.',
      'copyLink': 'Copy invite link',
      'copied': 'Copied!',
      'shareTitle': 'Share with',
      'shareCrazy': 'CrazyGames friends',
      'shareCrazyHint': 'Your friends can now join you from the CrazyGames friends list.',
      'shareEmail': 'Email',
      'shareMessage': 'Play Egg Snap with me! Room {code}: {link}',
      'shareSubject': 'A duel in Egg Snap',
      'expires': 'Closes in {s} s',
      'connecting': 'Connecting…',
      'joiningName': 'Joining {name}\'s match…',
      'you': 'You',
      'friend': 'Friend',
      'arena': 'Arena',
      'hostPicks': 'Your friend picks the arena',
      'ready': 'Ready',
      'start': 'Start',
      'waitingReady': 'Waiting for both players…',
      'leave': 'Leave',
      'back': 'Back',
      'tryAgain': 'Try again',
      'newRoom': 'New room',
      'expired': 'Nobody joined. The room is closed.',
      'reconnecting': 'Connection lost. Waiting for your friend… {s} s',
      'turnOf': '{name}\'s turn',
      'surrender': 'Give up',
      'surrenderAsk': 'Give up this round?',
      'forfeitWin': 'Your friend left. You win!',
      'rematchWaiting': 'Waiting for {name}…',
      'lobby': 'Lobby',
      'emotes': 'Emotes',
      'youWin': 'You win the round!',
      'theyWin': '{name} wins the round!',
      'youMatch': 'You win the match!',
      'theyMatch': '{name} wins the match!',
      'err': {
        'joinFailed': 'Could not reach that room. Check the code and try again.',
        'createFailed': 'Could not open a room. Check your connection.',
        'versionMismatch': 'Your friend has another version of the game. Both reload the page.',
        'connectionLost': 'The connection was lost.',
        'opponentLeft': 'Your friend left the match.',
        'badCode': 'That code does not look right.'
      },
      'emote': {
        'nice': 'Nice shot!',
        'oops': 'Oops!',
        'wow': 'Wow!',
        'gg': 'Good game!'
      }
    },
    // Phase G (#base-57..60): local 2-player, modes and arenas.
    'versus': {
      'title': 'Game modes',
      'campaign': 'Campaign',
      'twoPlayers': '2 Players',
      'twoHint': 'One device, face to face',
      'friend': 'Play a Friend',
      'arenaTitle': 'Pick an arena',
      'bestOf': 'Best of 3',
      'player': 'Player {n}',
      'turn': 'Player {n}\'s turn',
      'wins': 'Player {n} wins!',
      'seriesWin': 'Player {n} wins the series!',
      'next': 'Next round',
      'swap': 'Swap sides',
      'arenas': 'Arenas',
      'again': 'Play again',
      'locked': 'Unlock it in the campaign'
    },
    'youWin': 'You win!',
    'youLose': 'You lose',
    'draw': 'Draw!',
    'rewards': 'Rewards',
    'shop': {
      'title': 'Shop',
      'pucks': 'Pucks',
      'boards': 'Boards',
      'specials': 'Specials',
      'equip': 'Equip',
      'equipped': 'Active',
      'rare': 'Rare',
      'eggs': 'Eggs',
      'watch': 'Watch',
      'noVideo': 'No video'
    },
    'skin': {
      'classic': 'Classic',
      'neon': 'Neon Pulse',
      'gold': 'Royal Gold',
      'ruby': 'Ruby Fire',
      'emerald': 'Emerald',
      'galaxy': 'Galaxy'
    },
    'eggSkin': {
      'pirate': 'Pirate',
      'ninja': 'Ninja',
      'wizard': 'Wizard',
      'knight': 'Knight',
      'viking': 'Viking',
      'diver': 'Deep-Sea Diver',
      'chef': 'Chef',
      'panda': 'Panda',
      'bee': 'Bumblebee',
      'penguin': 'Penguin',
      'kitten': 'Kitten',
      'princess': 'Princess',
      'king': 'King',
      'robot': 'Robot',
      'snowman': 'Snowman',
      'vampire': 'Vampire',
      'rockstar': 'Rockstar',
      'frog': 'Frog',
      'dragon': 'Baby Dragon',
      'surprise': 'Egg Surprise',
      'dino': 'Dino',
      'strawberry': 'Strawberry',
      'mummy': 'Mummy',
      'detective': 'Detective',
      'bunny': 'Bunny',
      'elf': 'Santa\'s Elf',
      'halloween': 'Halloween',
      'boiled': 'Boiled Egg',
      'galactic': 'Galactic Specimen',
      'chick': 'Hatchling',
      'cracked': 'Cracked Shell',
      'santa': 'Santa',
      'candy': 'Candy Cone',
      'unicorn': 'Unicorn',
      'yolk': 'Sunny Yolk',
      'eggtastic': 'Eggtastic',
      'easter': 'Easter Egg'
    },
    'boardSkin': {
      'wood': 'Classic Wood',
      'marble': 'Marble',
      'jade': 'Jade Temple',
      'obsidian': 'Obsidian',
      'neon': 'Neon Grid',
      'elven': 'Elvenwood',
      'wild': 'Wild Kingdom',
      'stone': 'Stone Age',
      'steam': 'Clockwork',
      'high': 'Sky Citadel',
      'dark': 'Shadow Keep'
    }
  },
  'gameName': 'Merge Legions',
  // ─── Merge Legion UI chrome (source locale; en is the runtime fallback for
  // every other locale via vue-i18n `fallbackLocale`). Unit & boss
  // proper-nouns live in the data files — full content localisation is a
  // dedicated follow-up (see the roadmap). ───────────────────────────────────
  'prism': {
    'spawn': 'Spawn',
    'instantSpawn': 'Instant Spawn',
    'doubleDamage': '2x Damage',
    'freeGold': 'War Chest',
    'gridFull': 'Grid full — merge or deploy to make room!',
    'hintDrag': 'Drag matching units together to merge'
  },
  'welcomeBack': {
    'title': 'Welcome back, commander!',
    'body': 'Your army kept fighting while you were away:'
  },
  'battle': {
    'spellDesc': { 'heal': "Restores 25% of every unit's health.", 'reviveGuard': "For 30s, any unit that falls instantly revives at full health.", 'defender': "Turns your top melee unit into a tank: 2× health, 80% less damage, for 2 minutes.", 'meteor': "Rains meteors across the field, blasting all enemies.", 'warcry': "For 8s your army deals +60% damage and attacks 30% faster.", 'legionCall': "Summons 3 spectral warriors one tier below your best for 20s. Charges fast when your units fall.", 'executionerMark': "Marks the toughest enemy for 10s: it takes +75% damage and is executed below 12% health.", 'soulPact': "Your strongest unit gains a twin — the next-strongest is sacrificed for it. Recharges in 3 minutes." },
    'mutationWave': "MUTATION!",
    'overrunSetbackHint': "These waves are too strong for you — build up your army on easier waves first.",
    'spells': { 'heal': "Heal", 'reviveGuard': "Revive Guard", 'defender': "Defender", 'warcry': "Warcry of the Legion", 'legionCall': "Legion Call", 'executionerMark': "Executioner's Mark", 'soulPact': "Soul Pact" },
    'pactNeedsSacrifice': "Soul Pact needs a lower-tier unit on the field to sacrifice.",
    'bossNames': { 'b0': "Glorp the Devourer", 'b1': "King Sludgefist", 'b2': "Mawzilla", 'b3': "The Gate-Eater", 'b4': "Grumblor Prime" },
    'wave': 'Wave {n}',
    'best': 'Best {n}',
    'waveStart': 'Wave {n}',
    'nextWave': 'Wave {n} in…',
    'waveCleared': 'Wave cleared! +{n}',
    'bossIncoming': 'BOSS INCOMING!',
    'overrun': 'OVERRUN!',
    'overrunBody': 'The gate has fallen — regroup and hold the line!',
    'deployHint': 'Drop to deploy!',
    'armyFullHint': 'Army full — drop onto a same-tier fighter to merge!',
    'fever': 'FEVER!!!',
    'rampage': 'RAMPAGE!',
    'ultimate': 'Meteor Storm',
    'multBounty': '{mult}× the boss bounty!',
    'nextChest': 'Next: 🎁 wave {n}',
    'newEnemyAt': 'New enemy at wave {n}!',
    'newEnemy': 'New enemy incoming!',
    'chestWave': 'War chest! +{n}',
    'waveSetback': 'Pushed back to wave {n}!',
    'rally': 'RALLY!',
    'rallyBody': 'Watch to resurrect your fallen fighters!',
    'coinBuff': {
      'offerTitle': 'The chest holds {mult}× gold!',
      'label': '{mult}× Coin Income',
      'duration': 'for {m} minutes',
      'expiresIn': 'Offer ends in {n}s'
    },
    'tutorial': {
      'spawn': 'Tap SPAWN to recruit two sparks!',
      'merge': 'Drag one spark onto the other to MERGE them!',
      'deploy': 'Drag your fighter into the arena to join the fight!',
      'fieldMerge': 'Build another unit of the same tier and drop it onto your fighter to HEAL & RANK UP!'
    },
    'codex': {
      'title': 'Unit Codex',
      'names': { 't1': 'Magma Mote', 't2': 'Frost Whirl', 't3': 'Boulder Brute', 't4': 'Glacier Guard', 't5': 'Tide Drop', 't6': 'Crag Colossus', 't7': 'Nebula Eye', 't8': 'Void Wraith', 't9': 'Golden Talon', 't10': 'Phoenix Sovereign', 't11': 'Obsidian Warlord', 't12': "Pink Songbird", 't13': "Blue Fae", 't14': "Star Owl", 't15': "Ink Drop", 't16': "Halo Chick", 't17': "Crystal Golem", 't18': "Moth Sprite", 't19': "Cosmic Crystal", 't20': "Elder Owl", 't21': "Steel Sentinel", 't22': "Mercury Trickster", 't23': "Lodestone Tyrant", 't24': "Amber Warden", 't25': "Dune Djinn", 't26': "Caustic Flask", 't27': "Bramble Heart", 't28': "Coral Monarch", 't29': "Glowcap Sage", 't30': "Stormcloud Fury", 't31': "Jade Oracle", 't32': "Rune Monolith", 't33': "Chrono Engine", 't34': "Origami Spirit", 't35': "Bubble Sprite", 't36': "Glitch Cube", 't37': "Echo Bell", 't38': "Spirit Lantern", 't39': "Mirror Specter", 't40': "Ruby Heart", 't41': "Frostfire Wisp", 't42': "Diamond Paragon", 't43': "Plasma Dynamo", 't44': "Comet Herald", 't45': "Aurora Seraph", 't46': "Solar Emperor", 't47': "Wishing Star", 't48': "Pulsar Beacon", 't49': "Dark Matter", 't50': "Singularity Prime", 't101': 'Magma Mote', 't102': "Cinder Pup", 't103': "Magma Brawler", 't104': "Lava Shieldbearer", 't105': "Flamecrest Guard", 't106': "Pyre Knight", 't107': "Inferno Smasher", 't108': "Magma King", 't109': "Volcano Titan", 't110': "Sun Colossus", 't111': 'Frost Whirl', 't112': "Sleet Spinner", 't113': "Shard Gale", 't114': "Ice Staff Squall", 't115': "Rime Warden", 't116': "Blizzard Mage", 't117': "Glacier Mantle", 't118': "Icicle King", 't119': "Frost Tempest", 't120': "Glacier Titan", 't121': 'Boulder Brute', 't122': "Pebble Guard", 't123': "Rock Fist", 't124': "Shield Crag", 't125': "Pillar Breaker", 't126': "Bronze Bulwark", 't127': "Moss Hammer", 't128': "Crag King", 't129': "Mountain Warden", 't130': "Living Mountain", 't131': 'Tide Drop', 't132': "Shell Splash", 't133': "Coral Caster", 't134': "Bubble Guard", 't135': "Pearl Mystic", 't136': "Cascade Sage", 't137': "Reef King", 't138': "Pearl Tempest", 't139': "Tidal Lord", 't140': "Ocean Titan", 't141': 'Golden Talon', 't142': "Fluff Fledgling", 't143': "Feather Archer", 't144': "Helm Chick", 't145': "Spark Wing", 't146': "Storm Bowman", 't147': "Thunder King", 't148': "Cloud Hawk", 't149': "Storm Sovereign", 't150': "Thunderbird Titan", 't151': "Blue Fae", 't152': "Vine Sprout", 't153': "Thorn Spear", 't154': "Crystal Wing", 't155': "Twin Thorn", 't156': "Antler Grove", 't157': "Moon King", 't158': "Leaf Warden", 't159': "Moonlit Guardian", 't160': "Full Moon Titan", 't161': "Origami Spirit", 't162': "Paper Fold", 't163': "Fan Trickster", 't164': "Glyph Dealer", 't165': "Cape Conjurer", 't166': "Crane Caller", 't167': "Fold King", 't168': "Paper Sage", 't169': "Thousand Cranes", 't170': "Origami Titan", 't171': 'Nebula Eye', 't172': "Star Shell", 't173': "Orb Gunner", 't174': "Void Cannon", 't175': "Twin Launcher", 't176': "Galaxy Core", 't177': "Dark Star King", 't178': "Void Lord", 't179': "Event Horizon", 't180': "Black Hole Titan" },
      'locked': 'Merge two Tier {n} to discover!',
      'effects': { 'none': "Rapid strikes — fast and relentless.", 'burn': "Hits leave damage that keeps ticking.", 'knockback': "Heavy blows knock enemies backward.", 'heal': "Every hit heals your weakest ally.", 'splash': "Each hit bursts onto every nearby enemy.", 'poison': "Hits stack damage over time.", 'chain': "Attacks leap to three more enemies.", 'frost': "Slows on hit; a pulse stuns nearby crowds.", 'midas': "High crit chance and bonus gold on every hit.", 'eruption': "Explodes on impact, burning every nearby enemy." },
      'abilities': {
        'none': 'A molten spark — fast, fearless, and first through the gate.',
        'burn': 'Biting frost lingers — enemies keep taking damage after the hit.',
        'knockback': 'Hurls boulders that smash enemies backward.',
        'heal': 'Radiates renewing frost — every hit heals your weakest ally.',
        'splash': 'Crashing waves strike every nearby enemy.',
        'poison': 'Choking grit stacks up for heavy damage over time.',
        'chain': 'Starfire arcs to three extra enemies.',
        'frost': 'A creeping dread slows foes and locks crowds in place.',
        'midas': 'High crit chance and bonus gold on every hit.',
        'blackhole': 'Conjures a searing vortex that pulls the horde in and burns it to ash.',
        'eruption': 'Erupts on impact — a molten splash burns every nearby enemy.'
      }
    },
    'mutators': {
      'goldRush': 'GOLD RUSH! {mult}× bounty',
      'frostMarch': 'FROST MARCH! Chilling hits',
      'horde': 'HORDE! Double the swarm',
      'elite': 'ELITE! A champion leads the wave'
    },
    'upgrades': {
      'attack': 'War Horns',
      'vitality': 'Vitality',
      'bounty': 'Bounty',
      'automation': 'Imp',
      'recruit': 'Recruits',
      'maxed': 'MAX',
      'desc': {
        'attack': 'Raises the attack damage of your whole army.',
        'vitality': 'Raises the maximum health of every fighter.',
        'bounty': 'Earn more coins from every enemy you kill.',
        'automation': 'Merges units for you automatically, faster each level.',
        'recruit': 'New units spawn at a higher tier.'
      }
    }
  },
  'cancel': 'Cancel',
  'close': 'Close',
  'ok': 'Ok',
  'continue': 'Continue',
  'tapToContinue': 'Tap to continue',
  'clickToContinue': 'Click to continue',
  'stage': 'Stage',
  'rewards': 'REWARDS',
  'tip': 'Tip',
  'crazyGamesOnly': 'This game is only available on',
  'startTouch': 'Tap to Start',
  'startDesktop': 'Click to Start',
  'startSubhint': 'Roll upward — change direction to dodge the gaps and obstacles!',
  'hints': {
    'tapToTurn': 'Tap to change direction',
    'clickToTurn': 'Click / Space to change direction'
  },
  'powerups': {
    'invuln': 'Invincible',
    'magnet': 'Coin Magnet',
    'dodge': 'Dodge Master',
    'slowmo': 'Slow Motion',
    'push': 'Push Force',
    'racer': 'Racer!'
  },
  'secondChance': {
    'title': 'Keep rolling?',
    'body': 'Watch a short ad to revive and continue your run.',
    'watch': 'Watch & Continue',
    'skip': 'Skip'
  },
  'result': {
    'win': 'STAGE CLEAR!',
    'lose': 'GAME OVER',
    'fell': 'You fell into a gap!',
    'crashed': 'You crashed into an obstacle!',
    'tiles': 'Tiles',
    'winReward': 'incl. +{n} stage bonus',
    'double': 'Double coins',
    'firstRunDouble': '2× — first run today!',
    'almost': 'Almost! {n} more tiles to clear.',
    'retry': 'Retry'
  },
  'ads': {
    'watch': 'Watch',
    'revive': 'Revive',
    'secondChance': 'Second Chance',
    'doubleCoins': '2× Coins',
    'plusCoins': '+{n} coins'
  },
  'achievements': {
    'title': 'Achievements',
    'subtitle': 'Hit lifetime milestones to earn gold.',
    'claim': 'Claim',
    'claimAll': 'Collect all', 'claimed': 'Claimed',
    'unlocked': 'Achievement complete!',
    'progress': '{c} / {t}',
    'items': {
      'kills100': { 'name': 'First Hundred', 'desc': 'Defeat 100 enemies.' },
      'kills1k': { 'name': 'Slayer', 'desc': 'Defeat 1,000 enemies.' },
      'kills10k': { 'name': 'Exterminator', 'desc': 'Defeat 10,000 enemies.' },
      'wave10': { 'name': 'Line Holder', 'desc': 'Reach wave 10.' },
      'wave25': { 'name': 'Front Commander', 'desc': 'Reach wave 25.' },
      'wave50': { 'name': 'Warlord', 'desc': 'Reach wave 50.' },
      'boss1': { 'name': 'Giant Slayer', 'desc': 'Defeat your first boss.' },
      'boss10': { 'name': 'Boss Hunter', 'desc': 'Defeat 10 bosses.' },
      'boss50': { 'name': 'Kingsbane', 'desc': 'Defeat 50 bosses.' },
      'merges50': { 'name': 'Combiner', 'desc': 'Merge units 50 times.' },
      'merges500': { 'name': 'Merge Master', 'desc': 'Merge units 500 times.' },
      'tier5': { 'name': 'Blazing Forge', 'desc': 'Create a Tier 5 unit.' },
      'tier8': { 'name': 'Frozen Forge', 'desc': 'Create a Tier 8 unit.' },
      'tier10': { 'name': 'Cosmic Forge', 'desc': 'Create the Tier 10 unit.' },
      'fieldMerge1': { 'name': 'Field Medic', 'desc': 'Perform your first field merge.' },
      'fieldMerges25': { 'name': 'Battle Smith', 'desc': 'Perform 25 field merges.' },
      'combo10': { 'name': 'Rampage', 'desc': 'Reach a ×10 kill combo.' },
      'combo25': { 'name': 'Unstoppable', 'desc': 'Reach a ×25 kill combo.' },
      'waves100': { 'name': 'Campaigner', 'desc': 'Clear 100 waves in total.' },
      'waves500': { 'name': 'War Eternal', 'desc': 'Clear 500 waves in total.' }
    }
  },
  'missions': {
    'title': 'Daily Missions',
    'subtitle': 'Complete goals each day for coins.',
    'claim': 'Claim',
    'done': 'Claimed',
    'types': {
      'coins': 'Collect {n} coins today',
      'tiles': 'Travel {n} tiles in one run',
      'items': 'Grab {n} item boxes today',
      'clears': 'Clear {n} stages today'
    }
  },
  'endless': {
    'badge': 'Endless',
    'toEndless': 'Endless Mode',
    'toCampaign': 'Campaign',
    'best': 'Best: {n}'
  },
  'boon': {
    'title': 'Choose a boon',
    'names': {
      'secondChance': 'Second Chance',
      'startPowerup': 'Head Start',
      'coinBoost': 'Coin Rush'
    },
    'descriptions': {
      'secondChance': 'Begin the next stage with a Second Chance shield.',
      'startPowerup': 'Begin the next stage with a random power-up.',
      'coinBoost': '1.2× coins for the whole next stage.'
    }
  },
  'upgrades': {
    'title': 'Upgrades',
    'subtitle': 'Spend coins to power up permanently.',
    'level': 'Lv.{n}',
    'maxedOut': 'MAXED',
    'sellBack': 'Sell +{n}',
    'spotlight': 'Spend!',
    'unlocksAtStage': '🔒 Stage {n}',
    'names': {
      'powerupDuration': 'Power Boost',
      'magnetRange': 'Magnet Range',
      'coinValue': 'Coin Value',
      'itemLuck': 'Lucky Boxes',
      'dodgeApprentice': 'Dodge Apprentice',
      'deathMagnet': 'Death Magnet',
      'autoCollect': 'Auto-Collect',
      'rollingBoulder': 'Rolling Boulder'
    },
    'descriptions': {
      'powerupDuration': 'All power-ups last longer (+0.75s per level).',
      'magnetRange': 'The Coin Magnet reaches further.',
      'coinValue': 'Each coin you grab is worth more.',
      'itemLuck': 'Item boxes appear more often.',
      'dodgeApprentice': 'Auto-dodge one deadly tile, then recharge (10s; −0.5s per level).',
      'deathMagnet': 'On death, grab every coin within 4 tiles — bank what you would have lost.',
      'autoCollect': 'Always collect coins from nearby tiles — a permanent 1-tile magnet.',
      'rollingBoulder': 'Roll straight through box obstacles, unharmed.'
    },
    'secondChance': {
      'name': 'Second Chance',
      'description': 'Start each run with angel wings — survive one crash or fall. Active until used.',
      'active': 'ACTIVE',
      'watch': 'Free'
    }
  },
  'battlePass': {
    'title': 'War Campaign',
    'progress': '{current} / {total}',
    'daysLeft': '{n}d left',
    'maxed': 'CAMPAIGN COMPLETE',
    'xpProgress': '{current} / {total} XP',
    'howToEarn': 'How to earn XP',
    'perAttempt': 'per run',
    'perStageFinish': 'per stage clear',
    'perKill': 'per kill',
    'perMerge': 'per merge',
    'perWave': 'per wave',
    'perBoss': 'per boss',
    'unlockHint': 'Reach {n} XP to unlock the next reward — unclaimed rewards stay until you tap them.'
  },
  'dailyRewards': {
    'title': 'Daily Rewards',
    'subtitle': 'Sign in every day to keep your streak.',
    'day': 'Day {n}',
    'dayShort': 'D{n}'
  },
  'skins': {
    'title': 'Ball Skins',
    'subtitle': 'Spend coins to unlock and equip new looks.',
    'equip': 'Equip',
    'equipped': 'Equipped',
    'locked': 'Stage {n}',
    'new': 'New!',
    'rarity': {
      'common': 'Common',
      'rare': 'Rare',
      'epic': 'Epic'
    }
  },
  'options': {
    'title': 'Options',
    'general': 'General',
    'audio': 'Audio',
    'language': 'Language',
    'difficulty': 'Difficulty',
    'soundEffects': 'Sound Effects',
    'mute': "Mute sound",
    'unmute': "Turn sound on",
    'music': 'Music',
    'musicTrack': 'Music Track',
    'graphics': 'Graphics',
    'graphicsModes': {
      'auto': 'Auto',
      'full': 'Full',
      'reduced': 'Reduced'
    },
    'resetCampaign': 'Reset campaign', 'resetTitle': 'Start over?', 'resetBody': 'Back to stage 1: all stars and cleared stages are gone. Your coins, skins, special pucks and achievements stay. This cannot be undone.', 'resetConfirm': 'Yes, start over', 'resetCancel': 'Keep my progress', 'graphicsHints': {
      'auto': 'Switches to fewer effects by itself on slow devices.',
      'full': 'Every effect, always.',
      'reduced': 'Fewer moving effects for smoother play on slow devices.'
    },
    'musicTracks': {
      'legions': 'Main Theme',
      'cozy': 'Cozy Harmony',
      'battle': 'Battle Theme'
    },
    'close': 'Save & Close',
    'difficulties': {
      'easy': 'Easy',
      'medium': 'Medium',
      'hard': 'Hard'
    },
    'difficultyHints': {
      'easy': 'Slower travel speed — more time to react.',
      'medium': 'The standard, balanced pace.',
      'hard': 'Faster travel speed — tighter, more precise timing.'
    }
  },
  'adsBlocked': {
    'title': "Couldn't show ad",
    'body': 'We tried to show you a video so you could earn your reward, but something on your browser is blocking ads.',
    'allowPrefix': 'Please allow ads on',
    'allowSuffix': '(or pause your ad-blocker for this game) and try again.',
    'gotIt': 'Got it'
  },
  'saveStatus': {
    'restoredTitle': 'Cloud save restored',
    'restoredBody': '+{n} bonus coins for the recovery',
    'tap': 'tap',
    'pausedTitle': 'Cloud sync paused',
    'pausedBody': 'Playing offline. Your progress is saved here.',
    'retry': 'Retry',
    'dismiss': 'dismiss'
  },
  'loading': {
    'tooLong': 'Loading taking too long? Try disabling your ad blocker and refresh.'
  },
  'license': {
    'denied': 'Access Denied: Please purchase a license.'
  },
  // Global rank badge (RankBadge.vue — the HUD chip beside the league badge, and
  // the run-end card). {n} / {rank} are pre-formatted integers; `of` renders on
  // its own line under the rank.
  'leaderboard': {
    'rank': '#{n}',
    'of': 'of {n}',
    'aria': 'Leaderboard rank {rank} of {n}',
    'ariaRank': 'Leaderboard rank {rank}'
  },
  // New-tier discovery moment (TierRevealFx.vue): the label over the unit a
  // merge just created for the first time. {n} is the tier number.
  'tierReveal': {
    'title': 'NEW UNIT!',
    'tier': 'Tier {n}'
  },
  // ═══ Merge Legions ════════════════════════════════════════════════════════
  // One namespace per workstream (game-implementation-plan.md §6). Add keys
  // only inside your own namespace; every key must later reach all 21 locales.
  // Scene UI — shop, bench, line, HUD, recap card. Owner: scene-ui.
  'legion': {
    // Roadmap #1 (Phase B/C): HUD labels, rival banner, merge hint, row tags.
    'hud': { 'lives': 'Lives', 'wins': 'Wins {n}/{max}' },
    'rival': { 'unknown': 'Rival legion', 'round': 'Round {n}', 'aria': 'Next opponent: {name}, round {n}' },
    'hint': { 'merge': 'Two alike make one stronger!', 'mergeRankUp': 'Merge Units to rank up!' },
    'rows': { 'front': 'Front +20% HP', 'back': 'Back +20% DMG' }, 'nudge': { 'benchTitle': 'Bench units don\'t fight', 'benchBody': 'Drag it onto the line!', 'emptyTitle': 'Your line is empty', 'emptyBody': 'Drag a unit onto the line!' },
    // The one word on the thumb-zone button.
    'fight': 'Fight',
    'recap': {
      'win': 'Victory!',
      'bossWin': 'Boss slain!',
      'loss': 'Defeat',
      'draw': 'Draw'
    },
    // Screen-reader labels for the wordless controls. {name} = unit / relic
    // name, {cost}/{n}/{max} = numbers.
    'aria': {
      'offer': '{name}, costs {cost} gold',
      'sold': '{name}, sold',
      'freeze': 'Freeze this offer for the next round',
      'unfreeze': 'Unfreeze this offer',
      'reroll': 'New offers for {cost} gold',
      'fighting': 'Battle in progress',
      'hearts': '{n} of {max} hearts',
      'wins': '{n} of {max} wins',
      'gold': '{n} gold',
      'traits': 'Active traits',
      'trait': '{name}: {n} in the line',
      'relics': 'Relics',
      'relicEmpty': 'Empty relic slot',
      'mvp': 'Most valuable unit: {n} damage',
      'resumed': 'Run resumed: {hearts} hearts, {wins} wins'
    }
  },
  // Battle theatre inside the arena — banners, speed toggle, meteor. Owner: arena.
  'legionArena': {
    // "vs" card of the battle intro; the boss tag replaces the trophy count on boss rounds.
    'vs': 'VS',
    'boss': 'BOSS',
    // Screen-reader label of the trophy count on the "vs" card. {n} = trophies.
    'trophies': '{n} trophies',
    // One-word flash when the intro ends and the fight begins.
    'fight': 'FIGHT!',
    // From 30 s every hit is amplified until one side falls.
    'suddenDeath': 'SUDDEN DEATH',
    // Result banner — one short word under the crown / cracked shield / crossed blades.
    'victory': 'VICTORY',
    'defeat': 'DEFEAT',
    'draw': 'DRAW',
    // Speed toggle: visible label and its screen-reader label. {n} = 1 or 2.
    'speedValue': '{n}×',
    'speedAd': 'Watch a video: 2× speed for {m} min',
    'speed': 'Battle speed {n}×',
    // Meteor relic button (screen reader).
    'meteor': 'Cast the meteor',
    // Screen-reader labels of the two army health bars at the top of the arena.
    'yourArmy': 'Your army',
    'enemyArmy': 'Enemy army',
    // Screen-reader labels of the five line slots. {n} = slot number (1 = front).
    'emptySlot': 'Line slot {n}: empty',
    'slotUnit': 'Line slot {n}: {name}, rank {rank}'
  },
  // Families, traits, relics, bosses: display names + one-line effects. Owner: battle.
  // Numbers in the copy mirror src/game/legion/{traits,relics}.ts — keep them in step.
  'legionData': {
    // The eight elemental families (trait chip / codex headers).
    'families': {
      'ember': 'Ember',
      'frost': 'Frost',
      'stone': 'Stone',
      'sky': 'Sky',
      'void': 'Void',
      'curio': 'Curio',
      'tide': 'Tide',
      'wild': 'Wild'
    },
    // Combat role of a family (codex / unit info).
    'roles': {
      'bruiser': 'Bruiser',
      'tank': 'Tank',
      'skirmisher': 'Skirmisher',
      'controller': 'Controller',
      'striker': 'Striker',
      'healer': 'Healer',
      'caster': 'Caster',
      'artillery': 'Artillery'
    },
    // What a line trait does with 2 / 4 units of the family in the line. One short line each.
    'traits': {
      'ember': { 'l2': 'All your hits burn', 'l4': 'Burning enemies explode when they fall' },
      'frost': { 'l2': 'Enemies start the fight slowed', 'l4': 'A freeze nova hits the enemy line at 3 s' },
      'stone': { 'l2': 'Your front unit starts with a big shield', 'l4': 'Every unit starts shielded; melee hits knock back' },
      'sky': { 'l2': '+10% crit chance for your whole line', 'l4': 'Crits hit three times as hard' },
      'void': { 'l2': 'An opening black hole drags the enemy together', 'l4': 'A new black hole every 5 s' },
      'curio': { 'l2': 'Every 2nd hit chains lightning', 'l4': 'Chains jump further, hit one more foe and stun' },
      'tide': { 'l2': 'Back-row hits heal your weakest unit', 'l4': 'Every hit poisons' },
      'wild': { 'l2': 'Your whole line slowly regrows health', 'l4': 'The first Wild to fall sprouts back' }
    },
    // Relic names + one-line effects (shop card, relic strip, recap).
    'relics': {
      'meteor': { 'name': 'Meteor', 'desc': 'Rains 5 meteors on the enemy. Tap to drop them at the perfect moment; they fall on their own at 6 s.' },
      'heal': { 'name': 'Heal', 'desc': 'The first time an ally drops below half health, your whole line heals 20%.' },
      'reviveGuard': { 'name': 'Revive Guard', 'desc': 'The first of your units to fall rises again with 20% health.' },
      'shieldCrest': { 'name': 'Shield Crest', 'desc': 'Your front unit draws every enemy attack and starts with an extra shield.' },
      'warcry': { 'name': 'Warcry', 'desc': 'When your line first strikes, it hits 20% harder for 3 s.' },
      'legionCall': { 'name': 'Legion Call', 'desc': 'At 5 s, 3 spectral warriors of your line’s main family join the fight.' },
      'executionersMark': { 'name': 'Executioner’s Mark', 'desc': 'The enemy’s strongest unit takes 10% more damage and is executed below 12% health.' },
      'soulPact': { 'name': 'Soul Pact', 'desc': 'Drop it on a unit: your weakest other unit becomes its copy.' }
    },
    // Boss names, one per MIW boss sprite (the "vs" card, the boss bar, the recap).
    'bosses': {
      'slime-tower': 'Glorp the Devourer',
      'orc': 'Grumblor Prime',
      'fire-dragon': 'Pyraxis the Scorcher',
      'troll': 'Old Mossback',
      'worm': 'Mawzilla',
      'silver-dragon': 'Frostfang the Silver'
    },
    // PvE walker names (FTUE bots, boss escorts).
    'walkers': {
      'slime': 'Slime',
      'caterpillar': "Spider",
      'goblin': 'Goblin Runner',
      'ogre': "Stone Golem",
      'centaur': "Orc Thrower",
      'dryad': "Goblin Shaman"
    }
  },
  // Run end, garrison, leagues, codex, rewarded offers. Owner: meta.
  'legionMeta': {
    'achievementsSubtitle': 'Lifetime milestones pay war-chest gold.',
    'achievements': {
      'firstMerge': { 'name': 'Twin Souls', 'desc': 'Merge two identical units.' },
      'firstWin': { 'name': 'First Blood', 'desc': 'Win a round.' },
      'firstCrown': { 'name': 'Crowned', 'desc': 'Win 10 rounds in a single run.' },
      'wins25': { 'name': 'Veteran', 'desc': 'Win 25 rounds.' },
      'wins100': { 'name': 'Warlord', 'desc': 'Win 100 rounds.' },
      'wins500': { 'name': 'Legend of the Line', 'desc': 'Win 500 rounds.' },
      'crowns5': { 'name': 'Five Crowns', 'desc': 'Earn the crown 5 times.' },
      'crowns25': { 'name': 'Crown Collector', 'desc': 'Earn the crown 25 times.' },
      'merges100': { 'name': 'Forgemaster', 'desc': 'Merge 100 times.' },
      'merges500': { 'name': 'Merge Master', 'desc': 'Merge 500 times.' },
      'discover10': { 'name': 'Curious Mind', 'desc': 'Discover 10 forms.' },
      'discover25': { 'name': 'Naturalist', 'desc': 'Discover 25 forms.' },
      'discover50': { 'name': 'Complete Codex', 'desc': 'Discover all 50 forms.' },
      'bossSlimeTower': { 'name': 'Tower Toppler', 'desc': 'Defeat the Slime Tower.' },
      'bossOrc': { 'name': 'Orc Breaker', 'desc': 'Defeat the Orc.' },
      'bossFireDragon': { 'name': 'Dragonfire Doused', 'desc': 'Defeat the Fire Dragon.' },
      'bossTroll': { 'name': 'Troll Toll', 'desc': 'Defeat the Troll.' },
      'bossWorm': { 'name': 'Worm Turner', 'desc': 'Defeat the Worm.' },
      'bossSilverDragon': { 'name': 'Silver Slayer', 'desc': 'Defeat the Silver Dragon.' },
      'trait4': { 'name': 'Full Synergy', 'desc': 'Win a round with a level-4 trait.' },
      'trait4x10': { 'name': 'Harmony', 'desc': 'Win 10 rounds with a level-4 trait.' },
      'soulPact': { 'name': 'Soul Bound', 'desc': 'Seal a Soul Pact.' },
      'streak3': { 'name': 'Hot Streak', 'desc': 'Win 3 rounds in a row.' },
      'streak6': { 'name': 'Unstoppable', 'desc': 'Win 6 rounds in a row.' },
      'streak10': { 'name': 'Flawless Crown', 'desc': 'Win 10 rounds in a row.' },
      'leagueSilver': { 'name': 'Silver Standard', 'desc': 'Reach the Silver league.' },
      'leagueGold': { 'name': 'Gold Rush', 'desc': 'Reach the Gold league.' },
      'leaguePlatinum': { 'name': 'Platinum Poise', 'desc': 'Reach the Platinum league.' },
      'leagueDiamond': { 'name': 'Diamond Mind', 'desc': 'Reach the Diamond league.' },
      'leagueMaster': { 'name': 'Master Tactician', 'desc': 'Reach the Master league.' },
      'leagueGrandmaster': { 'name': 'Grandmaster', 'desc': 'Reach the Grandmaster league.' },
      'leagueSingularity': { 'name': 'Event Horizon', 'desc': 'Reach the Singularity league.' },
      'runs10': { 'name': 'Campaigner', 'desc': 'Finish 10 runs.' },
      'garrison25': { 'name': 'Iron Garrison', 'desc': 'Win 25 Garrison defences.' }
    },
    // War Campaign XP sources ({n} = tier number in `tierUp`).
    'battlePass': {
      'perWin': 'per win',
      'perMerge': 'per merge',
      'perDiscover': 'per new form',
      'perCrown': 'per crown',
      'tierUp': 'Campaign tier {n}!'
    },
    'leagues': {
      'bronze': 'Bronze',
      'silver': 'Silver',
      'gold': 'Gold',
      'platinum': 'Platinum',
      'diamond': 'Diamond',
      'master': 'Master',
      'grandmaster': 'Grandmaster',
      'singularity': 'Singularity'
    },
    // HUD league badge tooltip. {league} = league name, {n} = trophies.
    'leagueBadge': {
      'aria': '{league} league, {n} trophies',
      'trophies': '{n} trophies',
      'toNext': '{n} to {league}',
      'top': 'Top league reached'
    },
    'codex': {
      'found': '{n} / {total} forms',
      'unlockRunsOrTrophies': 'Joins after {runs} runs or {n} trophies',
      'unlockTrophies': 'Joins at {n} trophies',
      'rank': 'Form {n}',
      'mergeHint': 'Merge two {name} to discover',
      'buyHint': 'Found in the shop',
      'tapHint': 'Tap a form to see its name',
      'unknown': 'Undiscovered form'
    },
    // Fallback display names (the battle namespace `legionData` wins when present).
    'families': {
      'ember': 'Ember',
      'frost': 'Frost',
      'stone': 'Stone',
      'sky': 'Sky',
      'void': 'Void',
      'curio': 'Curio',
      'tide': 'Tide',
      'wild': 'Wild'
    },
    'relics': {
      'meteor': 'Meteor',
      'heal': 'Heal',
      'reviveGuard': 'Revive Guard',
      'shieldCrest': 'Shield Crest',
      'warcry': 'Warcry',
      'legionCall': 'Legion Call',
      'executionersMark': "Executioner's Mark",
      'soulPact': 'Soul Pact'
    },
    // Progressive-reveal features, named on the run-end unlock cards.
    'features': {
      'codex': 'Codex',
      'league': 'Leagues',
      'relics': 'Relics',
      'reroll': 'Reroll',
      'sell': 'Selling',
      'freeze': 'Freeze',
      'speed': '2× Speed',
      'garrison': 'The Garrison',
      'armory': 'Armory',
      'battlePass': 'War Campaign',
      'leaderboard': 'Leaderboard',
      'achievements': 'Achievements',
      'dailyRewards': 'Daily Rewards'
    },
    'secondChance': {
      'cta': '+1 Heart'
    },
    'adReroll': {
      'cta': 'Free',
      'aria': 'Watch an ad for a free reroll'
    },
    // Run-end screen. {wins} / {rounds} / {n} / {total} are integers; {name} a family or relic.
    'runEnd': {
      'crowned': 'Crowned!',
      'defeat': 'The Legion Falls',
      'winsAria': '{n} of {total} wins',
      'summary': '{wins} wins · {rounds} rounds',
      'promoted': 'Promoted!',
      'warChest': 'War chest',
      'double': '2× Gold',
      'newFamily': 'New family',
      'newRelic': 'New relic',
      'newFeature': 'Unlocked',
      'unlocked': '{name} unlocked!',
      'unlockNow': 'Unlock {name} now',
      'nextUnlock': 'Next: {name}',
      'next': 'Next run'
    },
    // The Armory — where war-chest gold is spent (ArmoryModal). {n} = an
    // amount (trophies, gold), {runs} = a run number, {name} = a family / relic.
    'armory': {
      'title': 'Armory',
      'lead': 'Spend war-chest gold to unlock families and relics early — or earn them for free.',
      'families': 'Families',
      'freeTrophies': 'or free at {n} trophies',
      'freeRunsOrTrophies': 'or free at {n} trophies or after run {runs}',
      'missing': '{n} more',
      'buyAria': 'Unlock {name} for {n} war-chest gold',
      'allUnlocked': 'Every family and relic is unlocked!',
      'balanceAria': 'War chest: {n} gold',
      'freeSoon': 'Free when this run ends',
      'guide': { 'unlock': 'The Armory unlocks new families and relics early.', 'pay': 'Pay with the treasure from your war chest.', 'free': 'Or keep playing: every card also unlocks for free.', 'earn': 'Achievements, daily rewards, the war campaign, run ends and the treasure chest fill your war chest.', 'next': 'Next', 'done': 'Got it', 'aria': 'Armory guide' },
      'chestTitle': 'Treasure Chest',
      'chestReady': 'Treasure chest ready: +{n}',
      'chestWait': 'Treasure chest: ready in {time}'
    },
    // Garrison report. {time} = a formatted absence ("3 h 20 min"); {defended} / {won} integers.
    'garrison': {
      'title': 'The Garrison',
      'lead': 'While you were away for {time}…',
      'result': 'Your Legion defended {defended} times and won {won}',
      'awayHours': '{h} h {m} min',
      'awayMinutes': '{m} min',
      'double': '2× Gold'
    }
  },
  // Lessons are WORDLESS on screen; these are the screen-reader live-region
  // sentences that mirror each one. Owner: lessons.
  'legionLessons': {
    'buy': 'Tap a card in the shop to recruit that unit onto your bench.',
    'merge': 'Two identical units are glowing. Drag one onto the other to merge them into a stronger form.',
    'deploy': 'Drag a unit from your bench into the glowing slot of your battle line.',
    'fight': 'Your line is ready. Tap Fight to start the battle.',
    'arrange': 'A ranged unit stands in front of a melee unit. Swap them so the melee unit takes the hits.',
    'traitHint': 'The shop offers another unit of a family in your line. Place it in the line beside the first one to switch on their family trait.',
    'traitHint4': 'The shop offers a fourth unit of a family in your line. Four of one family in the line power up their trait.',
    'traitOn': 'The {name} trait is on: {effect}.',
    'traitFx': 'The {name} trait at work: {effect}.',
    'rank': 'Merging two identical units adds a diamond. More diamonds mean a stronger form.',
    'rankOffer': 'This card already has more diamonds: it is a stronger form of its family.',
    'rankBattle': 'The unit with the most diamonds is your strongest.',
    'armory': 'You have war-chest gold. Spend it in the Armory to unlock families and relics early.',
    'speed': 'Tap the speed button to watch the battle at double speed.',
    'meteor': 'Your meteor is charged. Tap it to strike at the moment you choose.',
    'relic': 'Relics power up your whole line in battle. Tap one to add it to your relic strip.',
    'soulPact': 'Drag the Soul Pact onto your best unit. Your weakest other unit becomes a copy of it.',
    'reroll': 'Tap reroll to swap the shop offers for new ones.',
    'sell': 'Your bench is full. Drag a unit onto the shop to sell it for gold.',
    'freeze': 'Tap the snowflake on a card to keep it for the next round.',
    'hearts': 'You lost this battle and a heart. When all your hearts are gone, the run ends.',
    'heartsForgiven': 'Your first loss is forgiven. The cracked heart heals this time.',
    'crownPath': 'Every win fills a pip on the crown path. {n} wins earn the crown.',
    'boss': 'A boss waits beyond the portal. Beat it for a free relic. Losing to a boss costs no heart.',
    'benchFull': 'There is no room left. Merge two identical units or sell one to make space.'
  }
}
