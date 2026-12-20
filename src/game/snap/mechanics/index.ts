// Built-in mechanics register themselves on import. Bomb and heavy are unit
// types (stages/units.ts) on the core explosion system (sim/explosion.ts).
import './walls'
import './bumpers'
// World 2 "Workshop" (#worlds-2..6).
import './crates'
import './holes'
import './conveyor'
import './arm'
// World 3 "Frozen Pond" (#worlds-8..12).
import './ice'
import './thinIce'
import './iceWall'
export {}
