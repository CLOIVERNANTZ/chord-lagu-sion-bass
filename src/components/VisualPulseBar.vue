<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { Play, Square, Check } from 'lucide-vue-next'

const props = defineProps({
  bpm: { type: [Number, String], default: '' },
  timeSignature: { type: String, default: '4/4' },
  isStageMode: { type: Boolean, default: false },
  canSaveBpm: { type: Boolean, default: false },
})

const emit = defineEmits(['save-bpm'])

const currentBpm = ref(Number(props.bpm) || 84)
const isRunning = ref(false)
const currentBeat = ref(0) // 1..beatsPerBar, 0 when stopped
const tapTimestamps = ref([])
const savedFlash = ref(false)

let timerId = null

const beatsPerBar = computed(() => {
  const num = parseInt(String(props.timeSignature || '4/4').split('/')[0], 10)
  if (num >= 2 && num <= 12) return num
  return 4
})

const isDirty = computed(() => {
  const saved = Number(props.bpm) || 0
  return props.canSaveBpm && currentBpm.value !== saved
})

watch(
  () => props.bpm,
  (val) => {
    const num = Number(val)
    if (num >= 40 && num <= 220) {
      currentBpm.value = num
      if (isRunning.value) restartPulse()
    }
  }
)

function startPulse() {
  stopPulse()
  isRunning.value = true
  currentBeat.value = 1
  const intervalMs = Math.round(60000 / Math.max(40, Math.min(220, currentBpm.value)))
  timerId = window.setInterval(() => {
    currentBeat.value = (currentBeat.value % beatsPerBar.value) + 1
  }, intervalMs)
}

function stopPulse() {
  if (timerId !== null) {
    window.clearInterval(timerId)
    timerId = null
  }
  isRunning.value = false
  currentBeat.value = 0
}

function restartPulse() {
  if (isRunning.value) startPulse()
}

function togglePulse() {
  if (isRunning.value) stopPulse()
  else startPulse()
}

function adjustBpm(delta) {
  currentBpm.value = Math.max(40, Math.min(220, currentBpm.value + delta))
  restartPulse()
}

function handleTapTempo() {
  const now = performance.now()
  // Reset if gap > 2.2s
  if (tapTimestamps.value.length > 0 && now - tapTimestamps.value[tapTimestamps.value.length - 1] > 2200) {
    tapTimestamps.value = []
  }
  tapTimestamps.value.push(now)
  if (tapTimestamps.value.length > 6) {
    tapTimestamps.value.shift()
  }
  if (tapTimestamps.value.length >= 2) {
    let total = 0
    for (let i = 1; i < tapTimestamps.value.length; i++) {
      total += tapTimestamps.value[i] - tapTimestamps.value[i - 1]
    }
    const avgMs = total / (tapTimestamps.value.length - 1)
    const computedBpm = Math.round(60000 / avgMs)
    if (computedBpm >= 40 && computedBpm <= 220) {
      currentBpm.value = computedBpm
      startPulse()
    }
  }
}

function saveCurrentBpm() {
  emit('save-bpm', currentBpm.value)
  savedFlash.value = true
  setTimeout(() => {
    savedFlash.value = false
  }, 1600)
}

onBeforeUnmount(() => {
  stopPulse()
})
</script>

<template>
  <div
    class="rounded-2xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors"
    :class="
      isStageMode
        ? 'bg-slate-900/95 border-slate-800 text-slate-100'
        : 'bg-white border-slate-200/90 text-slate-900 shadow-xs'
    "
  >
    <!-- Left: Play/Stop + Silent Visual Beat Dots -->
    <div class="flex items-center gap-2">
      <button
        id="btn-pulse-toggle"
        type="button"
        @click="togglePulse"
        class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold cursor-pointer transition-colors"
        :class="
          isRunning
            ? isStageMode
              ? 'bg-amber-400 text-slate-950'
              : 'bg-[#1e3a5f] text-white'
            : isStageMode
              ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
        "
        title="Mulai/Hentikan visual ketukan (tanpa suara)"
      >
        <Square v-if="isRunning" class="w-3 h-3 fill-current" />
        <Play v-else class="w-3 h-3 fill-current" />
        <span>{{ isRunning ? 'Stop' : 'Pulse' }}</span>
      </button>

      <!-- Visual Beat Lights -->
      <div class="flex items-center gap-1.5" :aria-label="`Ketukan ${timeSignature}`">
        <span
          v-for="beat in beatsPerBar"
          :key="beat"
          class="rounded-full transition-all duration-75"
          :class="[
            beat === 1 ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5',
            currentBeat === beat
              ? beat === 1
                ? isStageMode
                  ? 'bg-amber-400 scale-125 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                  : 'bg-sky-600 scale-125 shadow-[0_0_8px_rgba(2,132,199,0.55)]'
                : isStageMode
                  ? 'bg-sky-400 scale-115'
                  : 'bg-slate-700 scale-115'
              : isStageMode
                ? 'bg-slate-800 border border-slate-700'
                : 'bg-slate-200 border border-slate-300',
          ]"
        ></span>
      </div>

      <span class="font-chord text-[11px] opacity-60 hidden xs:inline">{{ timeSignature }}</span>
    </div>

    <!-- Right: BPM Stepper + Tap Tempo + Save -->
    <div class="flex items-center gap-1.5 ml-auto">
      <div
        class="inline-flex items-center rounded-xl border p-0.5 font-chord font-bold"
        :class="isStageMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'"
      >
        <button
          type="button"
          @click="adjustBpm(-2)"
          class="px-1.5 py-0.5 rounded-lg hover:bg-slate-500/15 cursor-pointer"
          title="-2 BPM"
        >
          -
        </button>
        <span class="px-1.5 tabular-nums" :class="isStageMode ? 'text-amber-300' : 'text-sky-800'">
          {{ currentBpm }} <span class="text-[10px] opacity-65">BPM</span>
        </span>
        <button
          type="button"
          @click="adjustBpm(2)"
          class="px-1.5 py-0.5 rounded-lg hover:bg-slate-500/15 cursor-pointer"
          title="+2 BPM"
        >
          +
        </button>
      </div>

      <button
        id="btn-tap-tempo"
        type="button"
        @click="handleTapTempo"
        class="px-2.5 py-1.5 rounded-xl font-bold border cursor-pointer active:scale-95 transition-transform"
        :class="
          isStageMode
            ? 'bg-sky-950/70 border-sky-700/70 text-sky-300 hover:bg-sky-900'
            : 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
        "
      >
        Tap
      </button>

      <button
        v-if="isDirty || savedFlash"
        type="button"
        @click="saveCurrentBpm"
        class="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl font-bold cursor-pointer"
        :class="
          savedFlash
            ? 'bg-emerald-600 text-white'
            : 'bg-sky-600 hover:bg-sky-700 text-white'
        "
        title="Simpan BPM ke lagu ini"
      >
        <Check class="w-3 h-3" />
        <span>{{ savedFlash ? 'OK' : 'Simpan' }}</span>
      </button>
    </div>
  </div>
</template>
