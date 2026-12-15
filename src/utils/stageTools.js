import { ref, watch, onMounted, onBeforeUnmount } from 'vue'

/**
 * Screen Wake Lock composable: keeps mobile/tablet screen awake automatically
 * while Stage Mode or Full Vertical mode is active.
 */
export function useWakeLock(shouldKeepAwake) {
  const wakeLockActive = ref(false)
  const wakeLockSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator && typeof navigator.wakeLock?.request === 'function'

  let sentinel = null

  async function acquire() {
    if (!wakeLockSupported || !shouldKeepAwake.value) return
    if (document.visibilityState !== 'visible') return
    try {
      if (sentinel) return
      sentinel = await navigator.wakeLock.request('screen')
      wakeLockActive.value = true
      sentinel.addEventListener('release', () => {
        sentinel = null
        wakeLockActive.value = false
      })
    } catch {
      wakeLockActive.value = false
    }
  }

  async function release() {
    if (sentinel) {
      try {
        await sentinel.release()
      } catch {
        // ignore
      }
      sentinel = null
    }
    wakeLockActive.value = false
  }

  function handleVisibilityChange() {
    if (document.visibilityState === 'visible' && shouldKeepAwake.value) {
      acquire()
    }
  }

  watch(shouldKeepAwake, (active) => {
    if (active) acquire()
    else release()
  })

  onMounted(() => {
    if (shouldKeepAwake.value) acquire()
    document.addEventListener('visibilitychange', handleVisibilityChange)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    release()
  })

  return { wakeLockActive, wakeLockSupported }
}

/**
 * Smooth hands-free Auto-Scroll composable for long worship songs.
 */
export function useAutoScroll() {
  const isScrolling = ref(false)
  const speedKey = ref('pelan') // 'pelan' | 'sedang' | 'cepat'

  const SPEED_MAP = {
    pelan: { pxPerSec: 16, label: 'Pelan' },
    sedang: { pxPerSec: 30, label: 'Sedang' },
    cepat: { pxPerSec: 48, label: 'Cepat' },
  }

  let rafId = null
  let lastTime = 0
  let carryPx = 0

  function step(now) {
    if (!isScrolling.value) return
    if (!lastTime) lastTime = now
    const dtSec = Math.min(0.1, (now - lastTime) / 1000)
    lastTime = now

    const rate = (SPEED_MAP[speedKey.value] || SPEED_MAP.pelan).pxPerSec
    carryPx += rate * dtSec
    if (carryPx >= 1) {
      const whole = Math.floor(carryPx)
      carryPx -= whole
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      if (window.scrollY >= maxScroll - 2) {
        stop()
        return
      }
      window.scrollBy(0, whole)
    }
    rafId = window.requestAnimationFrame(step)
  }

  function start() {
    if (isScrolling.value) return
    isScrolling.value = true
    lastTime = 0
    carryPx = 0
    rafId = window.requestAnimationFrame(step)
  }

  function stop() {
    isScrolling.value = false
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  function toggle() {
    if (isScrolling.value) stop()
    else start()
  }

  function cycleSpeed() {
    const order = ['pelan', 'sedang', 'cepat']
    const nextIdx = (order.indexOf(speedKey.value) + 1) % order.length
    speedKey.value = order[nextIdx]
  }

  onBeforeUnmount(() => {
    stop()
  })

  return {
    isScrolling,
    speedKey,
    speedLabel: () => (SPEED_MAP[speedKey.value] || SPEED_MAP.pelan).label,
    toggle,
    stop,
    cycleSpeed,
  }
}
