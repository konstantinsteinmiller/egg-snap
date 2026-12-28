// Built-in mechanics register themselves on import. Bomb and heavy are unit
// types (stages/units.ts) on the core explosion system (sim/explosion.ts).
import './walls'
import './bumpers'
import './pigeon'
import './goal'
// World 2 "Workshop" (#worlds-2..6).
import './crates'
import './holes'
import './conveyor'
import './arm'
// World 3 "Frozen Pond" (#worlds-8..12).
import './ice'
import './thinIce'
import './iceWall'
// World 4 "Candy Factory" (#worlds-14..18).
import './gum'
import './portals'
import './wind'
import './spawner'
// World 5 "Magnet Lab" (#worlds-20..24).
import './magnets'
import './plates'
// World 6 "The Masters' Table" (#worlds-26..30).
import './voids'
import './grandmaster'
export {}
