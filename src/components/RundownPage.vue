<script setup>
import { ref, computed, watch } from 'vue'
import {
  ChevronLeft,
  ChevronRight,
  ListOrdered,
  Play,
  Plus,
  Trash2,
  RotateCcw,
  Pencil,
  ArrowUp,
  ArrowDown,
  Lock,
  Unlock,
  Cloud,
  RefreshCw,
  UploadCloud,
  Maximize2,
  Sliders,
  Activity,
} from 'lucide-vue-next'
import { KEYS, transposeKey, getSemitoneDiff } from '../utils/chordConverter'
import ChordSheetViewer from './ChordSheetViewer.vue'
import BassFretboard from './BassFretboard.vue'
import VisualPulseBar from './VisualPulseBar.vue'

const props = defineProps({
  songs: { type: Array, required: true },
  rundown: { type: Array, required: true },
  isStageMode: { type: Boolean, default: false },
  fontSize: { type: Number, default: 15 },
  notationMode: { type: String, default: 'angka' },
  smartWrap: { type: Boolean, default: true },
  transposedKeys: { type: Object, default: () => ({}) },
  cloudConnected: { type: Boolean, default: false },
  cloudBusy: { type: Boolean, default: false },
  lastSyncText: { type: String, default: '' },
  fullVertical: { type: Boolean, default: false },
  showFretboard: { type: Boolean, default: false },
  showPulse: { type: Boolean, default: false },
})

const emit = defineEmits([
  'update:rundown',
  'update:notationMode',
  'update:smartWrap',
  'update:fullVertical',
  'update:showFretboard',
  'update:showPulse',
  'set-transpose',
  'save-song-bpm',
  'edit-song',
  'open-add-song',
  'cloud-pull',
  'cloud-publish',
  'open-cloud',
])

const subMode = ref('play') // 'play' | 'manage'
const currentIndex = ref(0)
const showQuickJumpSheet = ref(false)

let touchStartX = 0
let touchStartY = 0

function onTouchStart(e) {
  if (!e.touches || e.touches.length !== 1) return
  touchStartX = e.touches[0].clientX
  touchStartY = e.touches[0].clientY
}

function onTouchEnd(e) {
  if (!e.changedTouches || e.changedTouches.length !== 1) return
  const dx = e.changedTouches[0].clientX - touchStartX
  const dy = e.changedTouches[0].clientY - touchStartY
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) {
    if (dx < 0) goNext()
    else goPrev()
  }
}

const sortedRundown = computed(() => {
  return [...props.rundown].sort((a, b) => {
    const oa = Number(a.order)
    const ob = Number(b.order)
    if (!Number.isNaN(oa) && !Number.isNaN(ob) && oa !== ob) return oa - ob
    return String(a.order).localeCompare(String(b.order))
  })
})

const songsById = computed(() => {
  const map = new Map()
  for (const s of props.songs) map.set(s.id, s)
  return map
})

const sortedSongs = computed(() => {
  return [...props.songs].sort((a, b) => {
    const na = parseInt(a.number, 10)
    const nb = parseInt(b.number, 10)
    if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb
    return String(a.number).localeCompare(String(b.number))
  })
})

watch(
  () => sortedRundown.value.length,
  (len) => {
    if (len === 0) currentIndex.value = 0
    else if (currentIndex.value >= len) currentIndex.value = len - 1
  }
)

watch(
  () => props.fullVertical,
  (isFull) => {
    if (isFull) subMode.value = 'play'
  }
)

const currentSlot = computed(() => sortedRundown.value[currentIndex.value] || null)
const prevSlot = computed(() =>
  currentIndex.value > 0 ? sortedRundown.value[currentIndex.value - 1] : null
)
const nextSlot = computed(() =>
  currentIndex.value < sortedRundown.value.length - 1
    ? sortedRundown.value[currentIndex.value + 1]
    : null
)

const currentSong = computed(() => {
  if (!currentSlot.value || !currentSlot.value.songId) return null
  return songsById.value.get(currentSlot.value.songId) || null
})

function getSlotSong(slot) {
  if (!slot || !slot.songId) return null
  return songsById.value.get(slot.songId) || null
}

const activeKey = computed({
  get() {
    if (!currentSong.value) return 'C'
    return props.transposedKeys[currentSong.value.id] || currentSong.value.key || 'C'
  },
  set(newKey) {
    if (!currentSong.value) return
    emit('set-transpose', { songId: currentSong.value.id, key: newKey })
  },
})

const semitoneOffset = computed(() => {
  if (!currentSong.value) return 0
  return getSemitoneDiff(currentSong.value.key, activeKey.value)
})

function stepTranspose(semi) {
  activeKey.value = transposeKey(activeKey.value, semi)
}

function resetTranspose() {
  if (!currentSong.value) return
  activeKey.value = currentSong.value.key
}

function goPrev() {
  if (currentIndex.value > 0) {
    currentIndex.value--
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function goNext() {
  if (currentIndex.value < sortedRundown.value.length - 1) {
    currentIndex.value++
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

defineExpose({ goPrev, goNext })

function jumpToSlot(idx) {
  currentIndex.value = idx
  subMode.value = 'play'
  showQuickJumpSheet.value = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function updateSlot(slotId, patch) {
  emit(
    'update:rundown',
    props.rundown.map((item) => (item.id === slotId ? { ...item, ...patch } : item))
  )
}

function addSlot() {
  const maxOrder = props.rundown.reduce((acc, item) => {
    const n = Number(item.order)
    return !Number.isNaN(n) && n > acc ? n : acc
  }, 0)
  const nextOrder = maxOrder + 1
  emit('update:rundown', [
    ...props.rundown,
    {
      id: `rd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      order: nextOrder,
      label: `Lagu ${nextOrder}`,
      songId: '',
      pinned: false,
    },
  ])
}

function createSixSlotTemplate() {
  const existing = [...props.rundown]
  const defaultLabels = [
    'Pembukaan',
    'Lagu Doa',
    'Lagu Pujian 1',
    'Persembahan',
    'Lagu Pujian 2',
    'Penutup / Berkat',
  ]
  const usedOrders = new Set(existing.map((x) => Number(x.order)))
  const added = []
  for (let i = 1; i <= 6; i++) {
    if (!usedOrders.has(i)) {
      added.push({
        id: `rd-${Date.now()}-${i}`,
        order: i,
        label: defaultLabels[i - 1],
        songId: '',
        pinned: i === 1 || i === 2 || i === 4 || i === 6,
      })
    }
  }
  if (added.length > 0) emit('update:rundown', [...existing, ...added])
}

function removeSlot(slotId) {
  emit(
    'update:rundown',
    props.rundown.filter((item) => item.id !== slotId)
  )
}

function swapOrder(sortedIdx, delta) {
  const list = sortedRundown.value
  const targetIdx = sortedIdx + delta
  if (targetIdx < 0 || targetIdx >= list.length) return
  const a = list[sortedIdx]
  const b = list[targetIdx]
  const orderA = Number(a.order)
  const orderB = Number(b.order)
  const newOrderForA = orderA === orderB ? orderB + delta : orderB
  emit(
    'update:rundown',
    props.rundown.map((item) => {
      if (item.id === a.id) return { ...item, order: newOrderForA }
      if (item.id === b.id) return { ...item, order: orderA }
      return item
    })
  )
}

function normalizeOrders() {
  const orderedIds = sortedRundown.value.map((x) => x.id)
  emit(
    'update:rundown',
    props.rundown.map((item) => ({
      ...item,
      order: orderedIds.indexOf(item.id) + 1,
    }))
  )
}
</script>

<template>
  <!-- ==================== MODE FULL VERTIKAL (BERSIH & FOKUS PANGGUNG) ==================== -->
  <div
    v-if="fullVertical"
    class="min-h-[calc(100dvh-48px)] flex flex-col pb-20"
    @touchstart.passive="onTouchStart"
    @touchend.passive="onTouchEnd"
  >
    <div v-if="!currentSlot" class="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
      <p class="text-sm font-bold">Belum ada lagu di Rundown.</p>
      <button
        type="button"
        @click="emit('update:fullVertical', false); subMode = 'manage'"
        class="px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 text-white cursor-pointer"
      >
        Atur Rundown
      </button>
    </div>

    <div v-else class="flex-1 px-3.5 sm:px-6 pt-3 space-y-3 max-w-2xl w-full mx-auto">
      <!-- Clean minimal vertical title header -->
      <div
        class="pb-2.5 border-b flex items-end justify-between gap-2"
        :class="isStageMode ? 'border-slate-800/90' : 'border-slate-200/90'"
      >
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider opacity-70">
            <span :class="isStageMode ? 'text-amber-300' : 'text-sky-700'">
              #{{ currentSlot.order }}
            </span>
            <span v-if="currentSlot.label">· {{ currentSlot.label }}</span>
            <span v-if="currentSong">· LS {{ currentSong.number }}</span>
            <span v-if="currentSong?.bpm" class="font-chord">· {{ currentSong.bpm }} BPM</span>
          </div>
          <h2 class="text-lg sm:text-xl font-extrabold leading-tight truncate mt-0.5">
            {{ currentSong ? currentSong.title : '(Slot Kosong)' }}
          </h2>
        </div>

        <!-- Inline compact Do= & 123/ABC -->
        <div v-if="currentSong" class="flex items-center gap-1.5 shrink-0">
          <select
            v-model="activeKey"
            aria-label="Nada Dasar"
            class="rounded-lg border px-1.5 py-1 font-chord text-xs font-extrabold cursor-pointer focus:outline-none"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-700 text-amber-300'
                : 'bg-white border-slate-300 text-sky-700'
            "
          >
            <option
              v-for="k in KEYS"
              :key="k"
              :value="k"
              :class="isStageMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'"
            >
              Do={{ k }}
            </option>
          </select>
          <button
            type="button"
            @click="emit('update:notationMode', notationMode === 'angka' ? 'huruf' : 'angka')"
            class="px-2 py-1 rounded-lg border font-chord text-xs font-extrabold cursor-pointer"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-700 text-sky-300'
                : 'bg-slate-100 border-slate-300 text-slate-800'
            "
            title="Ganti Notasi Angka / Chord Huruf"
          >
            {{ notationMode === 'angka' ? '123' : 'ABC' }}
          </button>
        </div>
      </div>

      <!-- Optional Visual Pulse / Tap Tempo & Bass Fretboard inside Full Vertical -->
      <VisualPulseBar
        v-if="currentSong && showPulse"
        :bpm="currentSong.bpm"
        :time-signature="currentSong.timeSignature || '4/4'"
        :is-stage-mode="isStageMode"
        :can-save-bpm="true"
        @save-bpm="emit('save-song-bpm', { songId: currentSong.id, bpm: $event })"
      />

      <BassFretboard
        v-if="currentSong && showFretboard"
        :active-key="activeKey"
        :notation-mode="notationMode"
        :is-stage-mode="isStageMode"
      />

      <!-- Borderless Pure Vertical Chord Sheet -->
      <ChordSheetViewer
        v-if="currentSong"
        :song="currentSong"
        :active-key="activeKey"
        :notation-mode="notationMode"
        :font-size="fontSize"
        :smart-wrap="smartWrap"
        :is-stage-mode="isStageMode"
        :full-vertical="true"
        :show-legend="false"
      />

      <!-- Empty slot quick assign -->
      <div v-else class="py-10 text-center space-y-3">
        <p class="text-sm opacity-70">Pilih lagu untuk slot #{{ currentSlot.order }}:</p>
        <select
          :value="currentSlot.songId"
          @change="updateSlot(currentSlot.id, { songId: $event.target.value })"
          class="w-full max-w-xs rounded-xl border px-3 py-2 text-sm font-semibold"
          :class="
            isStageMode
              ? 'bg-slate-900 border-slate-700 text-white'
              : 'bg-white border-slate-300 text-slate-900'
          "
        >
          <option value="">-- Pilih Lagu Sion --</option>
          <option v-for="s in sortedSongs" :key="s.id" :value="s.id">
            No. {{ s.number }} — {{ s.title }} (Do={{ s.key }})
          </option>
        </select>
      </div>
    </div>

    <!-- Ultra-clean Sticky Bottom Prev / Jump / Next Bar -->
    <div
      v-if="sortedRundown.length > 0"
      class="fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md"
      :class="
        isStageMode
          ? 'bg-[#090f1d]/95 border-slate-800'
          : 'bg-white/95 border-slate-200'
      "
    >
      <div class="max-w-2xl mx-auto px-3 py-2 flex items-center justify-between gap-2">
        <button
          id="btn-fv-prev"
          type="button"
          @click="goPrev"
          :disabled="!prevSlot"
          class="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-30"
          :class="
            isStageMode
              ? 'bg-slate-900 border-slate-700 text-slate-100'
              : 'bg-slate-100 border-slate-200 text-slate-800'
          "
        >
          <ChevronLeft class="w-4 h-4" />
          <span>Prev</span>
        </button>

        <button
          type="button"
          @click="showQuickJumpSheet = !showQuickJumpSheet"
          class="flex-1 min-w-0 px-2 py-1.5 rounded-xl text-center cursor-pointer transition-colors"
          :class="isStageMode ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'"
        >
          <div class="text-xs font-extrabold" :class="isStageMode ? 'text-amber-300' : 'text-[#1e3a5f]'">
            {{ currentIndex + 1 }} / {{ sortedRundown.length }}
          </div>
          <div class="text-[10px] opacity-65 truncate">
            {{
              nextSlot
                ? `Next: #${nextSlot.order} ${getSlotSong(nextSlot)?.title || nextSlot.label || ''}`
                : 'Akhir Rundown · Ketuk daftar'
            }}
          </div>
        </button>

        <button
          id="btn-fv-next"
          type="button"
          @click="goNext"
          :disabled="!nextSlot"
          class="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-30"
          :class="isStageMode ? 'bg-sky-600 text-white' : 'bg-[#1e3a5f] text-white'"
        >
          <span>Next</span>
          <ChevronRight class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- Quick Jump Bottom Sheet -->
    <div
      v-if="showQuickJumpSheet"
      class="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60"
      @click.self="showQuickJumpSheet = false"
    >
      <div
        class="w-full max-w-md rounded-t-2xl border p-4 space-y-2 max-h-[65dvh] overflow-y-auto thin-scroll"
        :class="
          isStageMode
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        "
      >
        <div class="flex items-center justify-between pb-1">
          <span class="text-xs font-bold uppercase tracking-wider opacity-70">Pilih Urutan Rundown</span>
          <button
            type="button"
            @click="showQuickJumpSheet = false"
            class="text-xs font-bold opacity-65 cursor-pointer"
          >
            Tutup
          </button>
        </div>
        <button
          v-for="(slot, idx) in sortedRundown"
          :key="`qj-${slot.id}`"
          type="button"
          @click="jumpToSlot(idx)"
          class="w-full flex items-center gap-2.5 p-2.5 rounded-xl border text-left cursor-pointer"
          :class="
            currentIndex === idx
              ? isStageMode
                ? 'bg-amber-400/15 border-amber-400/50 text-amber-200'
                : 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
              : isStageMode
                ? 'bg-slate-950 border-slate-800 text-slate-300'
                : 'bg-slate-50 border-slate-200 text-slate-800'
          "
        >
          <span class="font-chord text-xs font-extrabold w-6 text-center">#{{ slot.order }}</span>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-bold truncate">
              {{
                getSlotSong(slot)
                  ? `${getSlotSong(slot).number} · ${getSlotSong(slot).title}`
                  : slot.label || '(Kosong)'
              }}
            </div>
            <div v-if="slot.label" class="text-[11px] opacity-65 truncate">{{ slot.label }}</div>
          </div>
        </button>
      </div>
    </div>
  </div>

  <!-- ==================== MODE NORMAL (RINGKAS & VERTIKAL) ==================== -->
  <div v-else class="space-y-3 pb-24 sm:pb-8">
    <!-- Slim Action Strip -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div
        class="inline-flex p-0.5 rounded-xl border text-xs font-bold"
        :class="
          isStageMode
            ? 'bg-slate-900 border-slate-800'
            : 'bg-white border-slate-200 shadow-2xs'
        "
      >
        <button
          id="btn-rundown-play"
          type="button"
          @click="subMode = 'play'"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
          :class="
            subMode === 'play'
              ? isStageMode
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#1e3a5f] text-white'
              : isStageMode
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-600 hover:text-slate-900'
          "
        >
          <Play class="w-3.5 h-3.5" />
          Main
        </button>
        <button
          id="btn-rundown-manage"
          type="button"
          @click="subMode = 'manage'"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
          :class="
            subMode === 'manage'
              ? isStageMode
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#1e3a5f] text-white'
              : isStageMode
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-600 hover:text-slate-900'
          "
        >
          <ListOrdered class="w-3.5 h-3.5" />
          Atur ({{ sortedRundown.length }})
        </button>
      </div>

      <div class="flex items-center gap-1.5">
        <button
          id="btn-enter-full-vertical"
          type="button"
          @click="emit('update:fullVertical', true)"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors"
          :class="
            isStageMode
              ? 'bg-slate-900 border-slate-700 text-amber-300 hover:bg-slate-800'
              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 shadow-2xs'
          "
          title="Buka tampilan Full Vertikal bebas gangguan"
        >
          <Maximize2 class="w-3.5 h-3.5" />
          <span>Full Vertikal</span>
        </button>

        <button
          id="btn-rd-new-song"
          type="button"
          @click="emit('open-add-song')"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer shadow-2xs"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Buat Lagu</span>
        </button>
      </div>
    </div>

    <!-- ==================== SUB-MODE 1: PLAY (PREV / NEXT) ==================== -->
    <template v-if="subMode === 'play'">
      <div
        v-if="sortedRundown.length === 0"
        class="rounded-2xl border p-8 text-center space-y-3"
        :class="
          isStageMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        "
      >
        <ListOrdered class="w-10 h-10 mx-auto opacity-40" />
        <p class="text-sm font-bold">Belum ada lagu di Rundown.</p>
        <button
          type="button"
          @click="subMode = 'manage'"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 text-white cursor-pointer"
        >
          <Plus class="w-4 h-4" />
          Atur Rundown Sekarang
        </button>
      </div>

      <template v-else-if="currentSlot">
        <!-- Unified Compact Song + Prev/Next + Bass Tool Toggles -->
        <div
          class="rounded-2xl border p-3.5 sm:p-4 space-y-3 transition-colors"
          :class="
            isStageMode
              ? 'bg-slate-900/95 border-slate-800'
              : 'bg-white border-slate-200/90 shadow-sm'
          "
        >
          <div class="flex items-center justify-between gap-2">
            <button
              id="btn-rundown-prev"
              type="button"
              @click="goPrev"
              :disabled="!prevSlot"
              class="inline-flex items-center gap-0.5 px-2.5 py-2 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-30"
              :class="
                isStageMode
                  ? 'bg-slate-800 border-slate-700 text-slate-100'
                  : 'bg-slate-100 border-slate-200 text-slate-800'
              "
            >
              <ChevronLeft class="w-4 h-4" />
              <span>Prev</span>
            </button>

            <div class="text-center min-w-0 px-1 flex-1">
              <div
                class="text-[11px] font-extrabold uppercase tracking-wider"
                :class="isStageMode ? 'text-amber-300' : 'text-sky-700'"
              >
                No. {{ currentSlot.order }} · {{ currentIndex + 1 }}/{{ sortedRundown.length }}
                <span v-if="currentSlot.label" class="opacity-75">· {{ currentSlot.label }}</span>
              </div>
              <h2 class="text-base sm:text-xl font-extrabold leading-tight truncate mt-0.5">
                <template v-if="currentSong">
                  {{ currentSong.number }}. {{ currentSong.title }}
                </template>
                <template v-else>(Slot Kosong)</template>
              </h2>
            </div>

            <button
              id="btn-rundown-next"
              type="button"
              @click="goNext"
              :disabled="!nextSlot"
              class="inline-flex items-center gap-0.5 px-2.5 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-30"
              :class="isStageMode ? 'bg-sky-600 text-white' : 'bg-[#1e3a5f] text-white'"
            >
              <span>Next</span>
              <ChevronRight class="w-4 h-4" />
            </button>
          </div>

          <!-- Row 2: Transpose + Angka/Huruf + Fretboard/Pulse/Edit -->
          <div
            v-if="currentSong"
            class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t"
            :class="isStageMode ? 'border-slate-800' : 'border-slate-100'"
          >
            <div class="flex items-center gap-1">
              <div
                class="inline-flex items-center rounded-xl border p-0.5"
                :class="
                  isStageMode
                    ? 'bg-slate-950 border-slate-800'
                    : 'bg-slate-50 border-slate-200'
                "
              >
                <button
                  type="button"
                  @click="stepTranspose(-1)"
                  class="p-1 rounded-lg cursor-pointer"
                  title="Turunkan ½ nada"
                >
                  <ChevronLeft class="w-3.5 h-3.5" />
                </button>
                <label class="inline-flex items-center px-1 gap-0.5 text-xs font-bold">
                  <span class="opacity-65">Do=</span>
                  <select
                    v-model="activeKey"
                    class="bg-transparent font-chord font-extrabold text-xs focus:outline-none cursor-pointer"
                    :class="isStageMode ? 'text-amber-300' : 'text-sky-700'"
                  >
                    <option
                      v-for="k in KEYS"
                      :key="k"
                      :value="k"
                      :class="isStageMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'"
                    >
                      {{ k }}
                    </option>
                  </select>
                </label>
                <button
                  type="button"
                  @click="stepTranspose(1)"
                  class="p-1 rounded-lg cursor-pointer"
                  title="Naikkan ½ nada"
                >
                  <ChevronRight class="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                v-if="semitoneOffset !== 0"
                type="button"
                @click="resetTranspose"
                class="p-1.5 rounded-lg text-sky-500 hover:bg-sky-500/10 cursor-pointer"
                title="Reset nada asli"
              >
                <RotateCcw class="w-3.5 h-3.5" />
              </button>
            </div>

            <div class="flex items-center gap-1.5 flex-wrap">
              <div
                class="inline-flex p-0.5 rounded-xl border text-[11px] font-bold"
                :class="
                  isStageMode
                    ? 'bg-slate-950 border-slate-800'
                    : 'bg-slate-100 border-slate-200'
                "
              >
                <button
                  type="button"
                  @click="emit('update:notationMode', 'angka')"
                  class="px-2 py-1 rounded-lg cursor-pointer"
                  :class="
                    notationMode === 'angka'
                      ? isStageMode
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-[#1e3a5f] text-white'
                      : 'opacity-65'
                  "
                >
                  Angka
                </button>
                <button
                  type="button"
                  @click="emit('update:notationMode', 'huruf')"
                  class="px-2 py-1 rounded-lg cursor-pointer"
                  :class="
                    notationMode === 'huruf'
                      ? isStageMode
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-[#1e3a5f] text-white'
                      : 'opacity-65'
                  "
                >
                  Huruf
                </button>
              </div>

              <!-- Bass Tools: Fretboard & Silent Pulse -->
              <button
                id="btn-toggle-fretboard"
                type="button"
                @click="emit('update:showFretboard', !showFretboard)"
                class="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer"
                :class="
                  showFretboard
                    ? isStageMode
                      ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                      : 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
                    : isStageMode
                      ? 'bg-slate-950 border-slate-700 text-slate-300'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                "
                title="Peta Fretboard Bass 4/5 Senar"
              >
                <Sliders class="w-3 h-3" />
                <span>Fret</span>
              </button>

              <button
                id="btn-toggle-pulse"
                type="button"
                @click="emit('update:showPulse', !showPulse)"
                class="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer"
                :class="
                  showPulse
                    ? isStageMode
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                      : 'bg-sky-600 border-sky-600 text-white'
                    : isStageMode
                      ? 'bg-slate-950 border-slate-700 text-slate-300'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                "
                title="Visual Tempo & Tap BPM (Tanpa Suara)"
              >
                <Activity class="w-3 h-3" />
                <span>{{ currentSong.bpm || 'BPM' }}</span>
              </button>

              <button
                type="button"
                @click="emit('edit-song', currentSong.id)"
                class="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer"
                :class="
                  isStageMode
                    ? 'bg-slate-800 border-slate-700 text-sky-300'
                    : 'bg-sky-50 border-sky-200 text-sky-800'
                "
              >
                <Pencil class="w-3 h-3" />
                <span>Edit</span>
              </button>
            </div>
          </div>

          <!-- Empty Slot Quick Picker -->
          <div v-else class="pt-3 border-t text-center space-y-2.5" :class="isStageMode ? 'border-slate-800' : 'border-slate-100'">
            <p class="text-xs opacity-70">Pilih lagu untuk slot No. {{ currentSlot.order }}:</p>
            <select
              :value="currentSlot.songId"
              @change="updateSlot(currentSlot.id, { songId: $event.target.value })"
              class="w-full max-w-sm rounded-xl border px-3 py-2 text-sm font-semibold"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-300 text-slate-900'
              "
            >
              <option value="">-- Pilih Lagu Sion --</option>
              <option v-for="s in sortedSongs" :key="s.id" :value="s.id">
                No. {{ s.number }} — {{ s.title }} (Do={{ s.key }})
              </option>
            </select>
          </div>
        </div>

        <!-- Optional Silent Pulse Bar -->
        <VisualPulseBar
          v-if="currentSong && showPulse"
          :bpm="currentSong.bpm"
          :time-signature="currentSong.timeSignature || '4/4'"
          :is-stage-mode="isStageMode"
          :can-save-bpm="true"
          @save-bpm="emit('save-song-bpm', { songId: currentSong.id, bpm: $event })"
        />

        <!-- Optional Interactive 4/5-String Bass Fretboard -->
        <BassFretboard
          v-if="currentSong && showFretboard"
          :active-key="activeKey"
          :notation-mode="notationMode"
          :is-stage-mode="isStageMode"
        />

        <!-- Chord Sheet Viewer -->
        <ChordSheetViewer
          v-if="currentSong"
          :song="currentSong"
          :active-key="activeKey"
          :notation-mode="notationMode"
          :font-size="fontSize"
          :smart-wrap="smartWrap"
          :is-stage-mode="isStageMode"
        />

        <!-- Bottom Prev/Next Card -->
        <div
          class="rounded-2xl border p-2.5"
          :class="
            isStageMode
              ? 'bg-slate-900/95 border-slate-800'
              : 'bg-white border-slate-200/90 shadow-sm'
          "
        >
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              @click="goPrev"
              :disabled="!prevSlot"
              class="flex items-center gap-1.5 p-2 rounded-xl border text-left cursor-pointer disabled:opacity-35"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-800 text-slate-200'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              "
            >
              <ChevronLeft class="w-4 h-4 shrink-0" />
              <div class="min-w-0">
                <div class="text-[10px] font-bold uppercase opacity-60">Prev</div>
                <div class="text-xs font-bold truncate">
                  {{ prevSlot ? `#${prevSlot.order} ${getSlotSong(prevSlot)?.title || prevSlot.label || ''}` : 'Awal' }}
                </div>
              </div>
            </button>

            <button
              type="button"
              @click="goNext"
              :disabled="!nextSlot"
              class="flex items-center justify-end gap-1.5 p-2 rounded-xl border text-right cursor-pointer disabled:opacity-35"
              :class="
                isStageMode
                  ? 'bg-sky-950/60 border-sky-700/60 text-sky-100'
                  : 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
              "
            >
              <div class="min-w-0">
                <div class="text-[10px] font-bold uppercase opacity-70">Next</div>
                <div class="text-xs font-bold truncate">
                  {{ nextSlot ? `#${nextSlot.order} ${getSlotSong(nextSlot)?.title || nextSlot.label || ''}` : 'Akhir' }}
                </div>
              </div>
              <ChevronRight class="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </template>
    </template>

    <!-- ==================== SUB-MODE 2: ATUR URUTAN + SINKRON SUPABASE ==================== -->
    <template v-else>
      <div
        class="rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
        :class="
          isStageMode
            ? 'bg-slate-900/95 border-slate-800'
            : 'bg-white border-slate-200/90 shadow-sm'
        "
      >
        <div v-if="cloudConnected" class="flex items-center gap-1.5 min-w-0">
          <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
          <span class="font-semibold truncate opacity-80">
            {{ lastSyncText || 'Supabase aktif · Hanya muat lagu Rundown' }}
          </span>
        </div>
        <div v-else class="flex items-center gap-1.5 opacity-70">
          <Cloud class="w-3.5 h-3.5 shrink-0" />
          <span>Mode Lokal</span>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <template v-if="cloudConnected">
            <button
              id="btn-rd-pull"
              type="button"
              :disabled="cloudBusy"
              @click="emit('cloud-pull')"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer disabled:opacity-50"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-700 text-sky-300'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              "
            >
              <RefreshCw class="w-3.5 h-3.5" :class="cloudBusy ? 'animate-spin' : ''" />
              <span>Tarik</span>
            </button>
            <button
              id="btn-rd-publish"
              type="button"
              :disabled="cloudBusy"
              @click="emit('cloud-publish')"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer disabled:opacity-50"
            >
              <UploadCloud class="w-3.5 h-3.5" />
              <span>Terbitkan ke HP Lain</span>
            </button>
          </template>
          <button
            v-else
            id="btn-rd-connect-cloud"
            type="button"
            @click="emit('open-cloud')"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer"
            :class="
              isStageMode
                ? 'bg-sky-950/60 border-sky-700/70 text-sky-300'
                : 'bg-sky-50 border-sky-200 text-sky-800'
            "
          >
            <Cloud class="w-3.5 h-3.5" />
            <span>Hubungkan Supabase</span>
          </button>
        </div>
      </div>

      <div
        class="rounded-2xl border p-3.5 sm:p-4 space-y-3.5 transition-colors"
        :class="
          isStageMode
            ? 'bg-slate-900/95 border-slate-800'
            : 'bg-white border-slate-200/90 shadow-sm'
        "
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-extrabold">Atur Urutan Lagu Rundown</h2>
            <p class="text-[11px] opacity-65">
              Isi angka urutan &amp; kunci slot <strong>Tetap</strong> agar hanya lagu yang berubah yang diganti.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              id="btn-add-slot"
              type="button"
              @click="addSlot"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
            >
              <Plus class="w-3.5 h-3.5" />
              Slot
            </button>
            <button
              v-if="sortedRundown.length < 6"
              id="btn-template-6"
              type="button"
              @click="createSixSlotTemplate"
              class="px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
              :class="
                isStageMode
                  ? 'border-sky-700/70 bg-sky-950/50 text-sky-300'
                  : 'border-sky-300 bg-sky-50 text-sky-800'
              "
            >
              6 Slot
            </button>
            <button
              v-if="sortedRundown.length > 1"
              type="button"
              @click="normalizeOrders"
              class="px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
              :class="
                isStageMode
                  ? 'border-slate-700 text-slate-300'
                  : 'border-slate-300 text-slate-600'
              "
            >
              Rapikan
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <div
            v-if="sortedRundown.length === 0"
            class="py-8 text-center text-xs opacity-65 border border-dashed rounded-xl"
            :class="isStageMode ? 'border-slate-700' : 'border-slate-300'"
          >
            Belum ada slot rundown. Tekan <strong>+ Slot</strong> atau <strong>6 Slot</strong>.
          </div>

          <div
            v-for="(slot, idx) in sortedRundown"
            :key="slot.id"
            class="rounded-xl border p-2.5 space-y-2"
            :class="
              slot.pinned
                ? isStageMode
                  ? 'bg-slate-950/75 border-slate-700/90'
                  : 'bg-slate-50/90 border-slate-300'
                : isStageMode
                  ? 'bg-slate-950/40 border-sky-500/35'
                  : 'bg-sky-50/35 border-sky-200/90'
            "
          >
            <div class="flex flex-wrap items-center gap-1.5">
              <input
                :id="`input-order-${idx}`"
                type="number"
                min="1"
                max="99"
                :value="slot.order"
                @change="updateSlot(slot.id, { order: Math.max(1, Number($event.target.value) || 1) })"
                class="w-12 rounded-lg border px-1.5 py-1 font-chord text-xs font-extrabold text-center"
                :class="
                  isStageMode
                    ? 'bg-slate-900 border-slate-700 text-amber-300'
                    : 'bg-white border-slate-300 text-sky-800'
                "
              />
              <input
                type="text"
                :value="slot.label"
                @input="updateSlot(slot.id, { label: $event.target.value })"
                placeholder="Keterangan"
                class="flex-1 min-w-[110px] rounded-lg border px-2 py-1 text-xs font-semibold"
                :class="
                  isStageMode
                    ? 'bg-slate-900 border-slate-700 text-slate-200'
                    : 'bg-white border-slate-300 text-slate-800'
                "
              />
              <div class="flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  @click="updateSlot(slot.id, { pinned: !slot.pinned })"
                  class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
                  :class="
                    slot.pinned
                      ? isStageMode
                        ? 'bg-slate-800 border-slate-600 text-slate-200'
                        : 'bg-slate-200 border-slate-300 text-slate-800'
                      : isStageMode
                        ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                        : 'bg-sky-100 border-sky-300 text-sky-800'
                  "
                >
                  <Lock v-if="slot.pinned" class="w-3 h-3" />
                  <Unlock v-else class="w-3 h-3" />
                  <span>{{ slot.pinned ? 'Tetap' : 'Ubah' }}</span>
                </button>
                <button
                  type="button"
                  @click="swapOrder(idx, -1)"
                  :disabled="idx === 0"
                  class="p-1 rounded-lg border disabled:opacity-30 cursor-pointer"
                  :class="isStageMode ? 'border-slate-700' : 'border-slate-300 bg-white'"
                >
                  <ArrowUp class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  @click="swapOrder(idx, 1)"
                  :disabled="idx === sortedRundown.length - 1"
                  class="p-1 rounded-lg border disabled:opacity-30 cursor-pointer"
                  :class="isStageMode ? 'border-slate-700' : 'border-slate-300 bg-white'"
                >
                  <ArrowDown class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  @click="removeSlot(slot.id)"
                  class="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div class="flex items-center gap-1.5">
              <select
                :id="`select-slot-song-${idx}`"
                :value="slot.songId"
                :disabled="slot.pinned"
                @change="updateSlot(slot.id, { songId: $event.target.value })"
                class="flex-1 min-w-0 rounded-xl border px-2.5 py-2 text-xs sm:text-sm font-semibold disabled:opacity-65 disabled:cursor-not-allowed"
                :class="
                  isStageMode
                    ? 'bg-slate-900 border-slate-700 text-slate-100'
                    : 'bg-white border-slate-300 text-slate-900'
                "
              >
                <option value="">-- Pilih Lagu Sion --</option>
                <option v-for="s in sortedSongs" :key="s.id" :value="s.id">
                  No. {{ s.number }} — {{ s.title }} (Do={{ s.key }})
                </option>
              </select>

              <button
                type="button"
                @click="jumpToSlot(idx)"
                class="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                :class="
                  isStageMode
                    ? 'bg-amber-400/15 text-amber-300 border border-amber-400/35'
                    : 'bg-[#1e3a5f] text-white'
                "
              >
                <Play class="w-3.5 h-3.5" />
                <span>Buka</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
