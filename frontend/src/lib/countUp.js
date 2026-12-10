import { onScopeDispose, ref, watch } from 'vue'

// Número que vai até ao valor novo em 600 ms, em vez de mudar de repente (saldo de Coroas)
export function useCountUp(source, ms = 600) {
  const shown = ref(source())
  let frame = null

  watch(source, (to, from) => {
    cancelAnimationFrame(frame)
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (typeof to !== 'number' || typeof from !== 'number' || still) {
      shown.value = to
      return
    }
    const begin = shown.value
    const start = performance.now()
    const step = (now) => {
      const t = Math.min(1, (now - start) / ms)
      shown.value = Math.round(begin + (to - begin) * (1 - (1 - t) ** 3))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  })

  onScopeDispose(() => cancelAnimationFrame(frame))
  return shown
}
