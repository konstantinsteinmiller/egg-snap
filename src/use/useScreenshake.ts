import { ref, type CSSProperties } from 'vue'

export type ShakeIntensity = 'small' | 'strong' | 'big'

// Global state to ensure all components/composables see the same values
const shakeStyle = ref<CSSProperties>({
  transform: 'translate(0px, 0px)',
  transition: 'none' // We don't want transitions during the shake, it makes it "mushy"
})

/** Whole device pixels only: a fractional offset makes the browser resample
 *  the board canvas, which blurs it for the whole shake (measured: a 3× phone
 *  frame mid-shake read SOFT on blur-probe, the same frame at rest SHARP). */
const snapPx = (v: number): number => {
  const d = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  return Math.round(v * d) / d
}

export const useScreenshake = () => {
  const triggerShake = (intensity: ShakeIntensity = 'small') => {
    // Adjusted these: 200px is too much! 20px is already a very strong shake.
    const duration = intensity === 'big' ? 700 : intensity === 'strong' ? 500 : 300
    const force = intensity === 'big' ? 22 : intensity === 'strong' ? 14 : 5
    const startTime = performance.now()

    const shake = (currentTime: number) => {
      const elapsed = currentTime - startTime

      if (elapsed < duration) {
        // Calculate a "decay" so the shake gets weaker at the end
        const progress = elapsed / duration
        const currentForce = (force * (1 - progress)) + 4

        const x = snapPx((Math.random() - 0.5) * currentForce)
        const y = snapPx((Math.random() - 0.5) * currentForce)

        shakeStyle.value = {
          transform: `translate(${x}px, ${y}px)`,
          transition: 'none'
        }

        requestAnimationFrame(shake)
      } else {
        // Back to rest at once: the last offsets are only ~2 px, and an
        // eased return would pass through fractional (blurry) positions.
        shakeStyle.value = {
          transform: 'translate(0px, 0px)',
          transition: 'none'
        }
      }
    }

    requestAnimationFrame(shake)
  }

  return {
    shakeStyle,
    triggerShake
  }
}

export default useScreenshake