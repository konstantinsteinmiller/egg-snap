// Which match modes a build offers (owner 2026-12-20).
//
// Poki and Playgama (whose archive is also the YouTube Playables build) allow
// no external connection, so online play ("Play a Friend") is not shown there
// at all. Local "2 Players" stays: it is one device, face to face, with no
// connection. A build left with the campaign alone hides the mode button.

export interface ModeAvailability {
  /** Local hot-seat versus on one device. */
  versus: boolean
  /** Online play with a friend (shown locked while not built in). */
  friend: boolean
}

/** Builds that may not open any external connection. */
export const NO_EXTERNAL_CONNECTIONS =
  import.meta.env.VITE_APP_POKI === 'true' || import.meta.env.VITE_APP_PLAYGAMA === 'true'

export const modeAvailability = (noExternal = NO_EXTERNAL_CONNECTIONS): ModeAvailability =>
  ({ versus: true, friend: !noExternal })

/** Anything to choose besides the campaign? (else the mode button hides) */
export const hasModeChoice = (a: ModeAvailability): boolean => a.versus || a.friend
