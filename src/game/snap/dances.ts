// Three seconds of victory for every skin (owner 27 Dec 2026, hook 10), all moves our own: a step, how the turn goes with
// it, and what flies about. What hatches out of a beaten rival (`hatch-NN`) dances too. Poses only, for the pieces that are drawn anyway, so it costs no device anything.
export type Step = 'bounce' | 'sway' | 'stomp' | 'spin' | 'wave' | 'march' | 'jitter' | 'glide' | 'flip' | 'bow' | 'vanish' | 'reboot' | 'sneeze' | 'peck' | 'swim' | 'strut'
export type Turn = 'none' | 'beat' | 'slow' | 'half'
export type Flair = 'none' | 'notes' | 'sparks' | 'dust' | 'puff'
export interface Dance { step: Step; turn: Turn; flair: Flair; /** Beats per second. */ tempo: number }
export interface DancePose { x: number; y: number; z: number; yaw: number; roll: number; pitch: number; tall: number; size: number; blink: number; mouth: 'happy' | 'oh' | 'flat' | 'smile' }
export const DANCE_S = 3
const d = (step: Step, turn: Turn, flair: Flair, tempo = 2): Dance => ({ step, turn, flair, tempo })
export const DANCES: Readonly<Record<string, Dance>> = Object.freeze({
  'egg-knight': d('march', 'beat', 'dust', 2.2), 'egg-ninja': d('vanish', 'none', 'puff', 2), 'egg-robot': d('reboot', 'beat', 'sparks', 2), 'egg-dragon': d('sneeze', 'none', 'sparks', 1.6),
  'egg-frog': d('bounce', 'half', 'dust', 2.6), 'egg-bunny': d('bounce', 'beat', 'notes', 3), 'egg-chick': d('peck', 'none', 'dust', 3), 'egg-boiled': d('sway', 'none', 'notes', 1.6), 'egg-cracked': d('jitter', 'none', 'dust', 2.4),
  'egg-bee': d('glide', 'beat', 'notes', 3), 'egg-candy': d('spin', 'slow', 'sparks', 2), 'egg-chef': d('flip', 'none', 'puff', 1.4), 'egg-detective': d('strut', 'half', 'none', 1.6), 'egg-dino': d('stomp', 'none', 'dust', 1.6),
  'egg-diver': d('swim', 'slow', 'puff', 1.4), 'egg-easter': d('wave', 'none', 'sparks', 2.2), 'egg-eggtastic': d('flip', 'beat', 'sparks', 1.6), 'egg-elf': d('spin', 'none', 'notes', 2.6), 'egg-galactic': d('glide', 'slow', 'sparks', 1.2),
  'egg-halloween': d('sway', 'half', 'puff', 1.8), 'egg-king': d('bow', 'none', 'sparks', 1.2), 'egg-kitten': d('peck', 'beat', 'notes', 2), 'egg-mummy': d('jitter', 'half', 'puff', 1.6), 'egg-panda': d('flip', 'none', 'dust', 1.2),
  'egg-penguin': d('march', 'none', 'none', 3), 'egg-pirate': d('strut', 'beat', 'notes', 2), 'egg-princess': d('bow', 'slow', 'notes', 1.4), 'egg-rockstar': d('stomp', 'beat', 'notes', 2.8), 'egg-santa': d('bounce', 'none', 'puff', 1.6),
  'egg-snowman': d('wave', 'slow', 'puff', 1.4), 'egg-strawberry': d('spin', 'beat', 'none', 3), 'egg-surprise': d('jitter', 'beat', 'sparks', 3), 'egg-unicorn': d('march', 'slow', 'sparks', 2), 'egg-vampire': d('glide', 'half', 'none', 1.4),
  'egg-viking': d('stomp', 'half', 'sparks', 2), 'egg-wizard': d('vanish', 'slow', 'sparks', 1.6), 'egg-yolk': d('sway', 'slow', 'sparks', 2.4),
  'hatch-01': d('bounce', 'beat', 'dust', 3), 'hatch-02': d('peck', 'none', 'notes', 3.4), 'hatch-03': d('strut', 'half', 'notes', 2.6), 'hatch-04': d('stomp', 'none', 'puff', 2.6), 'hatch-05': d('spin', 'none', 'sparks', 2),
  'hatch-06': d('flip', 'none', 'none', 1.6), 'hatch-07': d('march', 'beat', 'sparks', 3), 'hatch-08': d('jitter', 'beat', 'notes', 3), 'hatch-09': d('bounce', 'none', 'puff', 2.6), 'hatch-10': d('stomp', 'half', 'dust', 2.2),
  'hatch-11': d('sway', 'none', 'notes', 2.4), 'hatch-12': d('jitter', 'none', 'none', 3), 'hatch-13': d('stomp', 'beat', 'dust', 2.2), 'hatch-14': d('sway', 'half', 'notes', 2.2), 'hatch-15': d('bow', 'beat', 'sparks', 2),
  'hatch-16': d('glide', 'slow', 'none', 1.8), 'hatch-17': d('spin', 'beat', 'sparks', 2.4), 'hatch-18': d('jitter', 'half', 'none', 2.4), 'hatch-19': d('bounce', 'half', 'dust', 2.8), 'hatch-20': d('glide', 'beat', 'sparks', 2),
  'hatch-21': d('swim', 'none', 'none', 2), 'hatch-22': d('strut', 'beat', 'sparks', 2.6), 'hatch-23': d('swim', 'half', 'notes', 2.2), 'hatch-24': d('sway', 'beat', 'none', 2.6), 'hatch-25': d('march', 'half', 'dust', 2.8),
  'hatch-26': d('strut', 'none', 'notes', 2.2), 'hatch-27': d('glide', 'slow', 'puff', 1.8), 'hatch-28': d('march', 'none', 'dust', 3.2), 'hatch-29': d('bow', 'slow', 'sparks', 1.8), 'hatch-30': d('stomp', 'beat', 'notes', 3)
})
export const danceOf = (skin: string): Dance => DANCES[skin] ?? d('bounce', 'none', 'none', 2)

/** Piece number `i` of the group, `t` s into the dance (offsets in egg radii); null when it is over. */
export const dancePose = (dance: Dance, t: number, i = 0, calm = false, lasts = DANCE_S): DancePose | null => {
  if (t < 0 || t >= lasts) return null
  const o: DancePose = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, pitch: 0, tall: 1, size: 1, blink: 0, mouth: 'happy' }; if (calm) return o
  const b = t * dance.tempo + i * 0.13, u = b % 1, side = Math.floor(b) % 2 ? 1 : -1, hop = 4 * u * (1 - u), S = Math.sin(b * Math.PI), ease = Math.min(1, t / 0.2, (lasts - t) / 0.25)
  switch (dance.step) {
    case 'bounce': o.y = hop * 1.1; o.tall = 1 + 0.16 * Math.sin(u * 6.28 + 1.2); break
    case 'sway': o.roll = S * 0.42; o.x = S * 0.25; break
    case 'stomp': o.roll = side * 0.28 * (1 - u); o.y = hop * 0.35; o.tall = 1 - 0.2 * Math.exp(-u * 9); break
    case 'spin': o.yaw = b * Math.PI * 2; o.y = 0.12 * hop; break
    case 'wave': { const k = Math.max(0, Math.sin((t * 1.4 - i * 0.16) * Math.PI)); o.y = k * 1.5; o.tall = 1 + 0.22 * k; break }
    case 'march': o.z = side * u * 0.18; o.roll = side * 0.2; o.y = hop * 0.3; break
    case 'jitter': o.x = Math.sin(t * 47 + i) * 0.07; o.tall = 1 + 0.12 * Math.sin(t * 31 + i); o.roll = S * 0.16; o.y = u < 0.3 ? 0 : hop * 0.4; break
    case 'glide': o.y = 0.45 + 0.2 * S; o.x = Math.cos(b * 1.57) * 0.4; o.z = Math.sin(b * 1.57) * 0.3; o.roll = -Math.sin(b * 1.57) * 0.22; break
    case 'flip': { const k = u * u * (3 - 2 * u); o.y = hop * 2; o.pitch = -k * Math.PI * 2; o.tall = 1 - 0.22 * Math.exp(-u * 12); break }
    case 'bow': o.pitch = 0.75 * Math.max(0, S); o.blink = S > 0.5 ? 1 : 0; o.mouth = 'smile'; break
    case 'vanish': if (t < 0.7) { o.y = hop * 0.4 } else if (t < 1.35) { o.size = Math.max(0, 1 - (t - 0.7) / 0.08) } else { o.size = Math.min(1, (t - 1.35) / 0.08); o.yaw = t < 2.2 ? Math.PI : Math.PI * (1 - Math.min(1, (t - 2.2) / 0.15)); o.mouth = t < 2.3 ? 'happy' : 'oh' } break // it comes back the wrong way round, and finds out
    case 'reboot': if (t < 1) { o.yaw = Math.round(S * 2) * 0.4; o.roll = side * 0.12 } else if (t < 1.7) { o.pitch = 0.45; o.blink = 1; o.mouth = 'flat'; o.tall = 0.9 } else { o.y = hop * 0.7; o.yaw = Math.round(b) * 1.5708 } break
    case 'sneeze': if (t < 1.1) { o.pitch = -0.35 * Math.min(1, t); o.tall = 1 + 0.2 * t; o.mouth = 'oh'; o.blink = t > 0.7 ? 1 : 0 } else if (t < 1.35) { o.pitch = 0.6; o.z = -0.7 * (t - 1.1) * 4; o.tall = 0.8; o.mouth = 'oh' } else { o.z = -0.7 * Math.max(0, 1 - (t - 1.35) * 1.4); o.y = hop * 0.5 } break
    case 'peck': o.pitch = 0.5 * Math.abs(S); o.y = Math.floor(b) % 4 === 3 ? hop * 0.9 : 0; o.yaw = side * 0.3; break
    case 'swim': o.y = 0.6 + 0.25 * S; o.pitch = 0.5; o.roll = Math.sin(b * 3.14) * 0.5; break
    case 'strut': o.x = Math.sin(b * 0.9) * 0.45; o.yaw = Math.cos(b * 0.9) * 0.9; o.y = hop * 0.18; o.roll = side * 0.14; break
  }
  if (dance.turn === 'beat') o.yaw += Math.floor(b / 2) * Math.PI * 2 + (Math.floor(b) % 2 ? Math.min(1, u * 2.4) * Math.PI * 2 : 0)
  else if (dance.turn === 'slow') o.yaw += t * 2.1 * ease; else if (dance.turn === 'half') o.yaw += Math.sin(t * 2.1) * 1.1
  for (const k of ['x', 'y', 'z', 'roll', 'pitch'] as const) o[k] *= ease
  return o
}
