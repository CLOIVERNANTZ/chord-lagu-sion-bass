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
  WrapText,
  ArrowUp,
  ArrowDown,
  Lock,
  Unlock,
  Music2,
  Cloud,
  RefreshCw,
  UploadCloud,
} from 'lucide-vue-next'
import { KEYS, transposeKey, getSemitoneDiff } from '../utils/chordConverter'
import ChordSheetViewer from './ChordSheetViewer.vue'

const props = defineProps({
  songs: { type: Array, required: true },
  rundown: { type: Array, required: true }, // [{ id, order, label, songId, pinned }]
  isStageMode: { type: Boolean, default: false },
  fontSize: { type: Number, default: 15 },
  notationMode: { type: String, default: 'angka' },
  smartWrap: { type: Boolean, default: true },
  transposedKeys: { type: Object, default: () => ({}) },
  cloudConnected: { type: Boolean, default: false },
  cloudBusy: { type: Boolean, default: false },
  lastSyncText: { type: String, default: '' },
})

const emit = defineEmits([
  'update:rundown',
  'update:notationMode',
  'update:smartWrap',
  'set-transpose',
  'edit-song',
  'open-add-song',
  'cloud-pull',
  'cloud-publish',
  'open-cloud',
])

const subMode = ref('play') // 'play' | 'manage'
const currentIndex = ref(0)

// Sort rundown items strictly by numeric `order` (ascending), preserving creation order on ties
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
  for (const s of props.songs) {
    map.set(s.id, s)
  }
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
    if (len === 0) {
      currentIndex.value = 0
    } else if (currentIndex.value >= len) {
      currentIndex.value = len - 1
    }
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

function jumpToSlot(idx) {
  currentIndex.value = idx
  subMode.value = 'play'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// Rundown CRUD & Ordering helpers
function updateSlot(slotId, patch) {
  const next = props.rundown.map((item) =>
    item.id === slotId ? { ...item, ...patch } : item
  )
  emit('update:rundown', next)
}

function addSlot() {
  const maxOrder = props.rundown.reduce((acc, item) => {
    const n = Number(item.order)
    return !Number.isNaN(n) && n > acc ? n : acc
  }, 0)
  const nextOrder = maxOrder + 1
  const newItem = {
    id: `rd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    order: nextOrder,
    label: `Lagu ${nextOrder}`,
    songId: '',
    pinned: false,
  }
  emit('update:rundown', [...props.rundown, newItem])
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
  if (added.length > 0) {
    emit('update:rundown', [...existing, ...added])
  }
}

function removeSlot(slotId) {
  const next = props.rundown.filter((item) => item.id !== slotId)
  emit('update:rundown', next)
}

function swapOrder(sortedIdx, delta) {
  const list = sortedRundown.value
  const targetIdx = sortedIdx + delta
  if (targetIdx < 0 || targetIdx >= list.length) return
  const a = list[sortedIdx]
  const b = list[targetIdx]
  const orderA = Number(a.order)
  const orderB = Number(b.order)
  // If same number, separate them cleanly
  const newOrderForA = orderA === orderB ? orderB + delta : orderB
  const newOrderForB = orderA === orderB ? orderA : orderA
  const next = props.rundown.map((item) => {
    if (item.id === a.id) return { ...item, order: newOrderForA }
    if (item.id === b.id) return { ...item, order: newOrderForB }
    return item
  })
  emit('update:rundown', next)
}

function normalizeOrders() {
  const orderedIds = sortedRundown.value.map((x) => x.id)
  const next = props.rundown.map((item) => ({
    ...item,
    order: orderedIds.indexOf(item.id) + 1,
  }))
  emit('update:rundown', next)
}
</script>

<template>
  <div class="space-y-4 pb-24 sm:pb-8">
    <!-- Top Rundown Mode Switcher & Quick Slot Strip -->
    <div
      class="rounded-2xl border p-3.5 sm:p-4 space-y-3 transition-colors"
      :class="
        isStageMode
          ? 'bg-slate-900/95 border-slate-800'
          : 'bg-white border-slate-200/90 shadow-sm'
      "
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold"
            :class="
              isStageMode
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                : 'bg-[#1e3a5f] text-white'
            "
          >
            <ListOrdered class="w-3.5 h-3.5" />
            Rundown Ibadah ({{ sortedRundown.length }})
          </span>
        </div>

        <!-- Mode Play vs Atur Urutan -->
        <div
          class="inline-flex p-0.5 rounded-xl border text-xs font-bold"
          :class="
            isStageMode
              ? 'bg-slate-950 border-slate-800'
              : 'bg-slate-100 border-slate-200'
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
            Main (Prev/Next)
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
            Atur Urutan
          </button>
        </div>
      </div>

      <!-- Rundown-First Cloud Sync Bar -->
      <div
        class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t text-xs"
        :class="isStageMode ? 'border-slate-800' : 'border-slate-100'"
      >
        <div v-if="cloudConnected" class="flex items-center gap-1.5 min-w-0">
          <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
          <span class="font-semibold truncate opacity-80">
            {{ lastSyncText || 'Supabase aktif · Hanya muat lagu Rundown' }}
          </span>
        </div>
        <div v-else class="flex items-center gap-1.5 opacity-65">
          <Cloud class="w-3.5 h-3.5 shrink-0" />
          <span>Mode Lokal · Hubungkan Supabase untuk sinkron antar HP</span>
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
                  ? 'bg-slate-950 border-slate-700 text-sky-300 hover:bg-slate-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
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
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer disabled:opacity-50"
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
                ? 'bg-sky-950/60 border-sky-700/70 text-sky-300 hover:bg-sky-900/60'
                : 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
            "
          >
            <Cloud class="w-3.5 h-3.5" />
            <span>Hubungkan Supabase</span>
          </button>
        </div>
      </div>

      <!-- Numbered Quick-Jump Slot Strip (visible in Play mode when slots exist) -->
      <div
        v-if="subMode === 'play' && sortedRundown.length > 0"
        class="flex items-center gap-1.5 overflow-x-auto thin-scroll pt-1 pb-0.5"
      >
        <button
          v-for="(slot, idx) in sortedRundown"
          :key="slot.id"
          type="button"
          @click="jumpToSlot(idx)"
          class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border shrink-0 transition-all cursor-pointer"
          :class="
            currentIndex === idx
              ? isStageMode
                ? 'bg-amber-400/20 border-amber-400/60 text-amber-200 ring-1 ring-amber-400/40'
                : 'bg-sky-600 border-sky-600 text-white shadow-xs'
              : isStageMode
                ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
          "
        >
          <span
            class="inline-flex items-center justify-center w-5 h-5 rounded-md font-chord text-[11px] font-extrabold"
            :class="
              currentIndex === idx
                ? isStageMode
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/20 text-white'
                : isStageMode
                  ? 'bg-slate-800 text-sky-300'
                  : 'bg-slate-200/80 text-slate-800'
            "
          >
            {{ slot.order }}
          </span>
          <span class="max-w-[130px] truncate">
            {{
              getSlotSong(slot)
                ? `${getSlotSong(slot).number} · ${getSlotSong(slot).title}`
                : slot.label || '(Kosong)'
            }}
          </span>
        </button>
      </div>
    </div>

    <!-- ==================== SUB-MODE 1: PLAY (PREV / NEXT) ==================== -->
    <template v-if="subMode === 'play'">
      <!-- Empty Rundown State -->
      <div
        v-if="sortedRundown.length === 0"
        class="rounded-2xl border p-8 text-center space-y-3"
        :class="
          isStageMode
            ? 'bg-slate-900 border-slate-800'
            : 'bg-white border-slate-200'
        "
      >
        <ListOrdered class="w-10 h-10 mx-auto opacity-40" />
        <p class="text-sm font-bold">Belum ada lagu di Rundown.</p>
        <p class="text-xs opacity-65 max-w-sm mx-auto">
          Tambahkan urutan lagu (No. 1, 2, 3, dst.) supaya saat pelayanan tinggal tekan Next &amp; Prev.
        </p>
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
        <!-- Prev / Next Navigation Header Card -->
        <div
          class="rounded-2xl border p-3.5 sm:p-5 space-y-4 transition-colors"
          :class="
            isStageMode
              ? 'bg-slate-900/95 border-slate-800'
              : 'bg-white border-slate-200/90 shadow-sm'
          "
        >
          <!-- Top Prev / Position / Next Row -->
          <div class="flex items-center justify-between gap-2">
            <button
              id="btn-rundown-prev"
              type="button"
              @click="goPrev"
              :disabled="!prevSlot"
              class="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              :class="
                isStageMode
                  ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
              "
            >
              <ChevronLeft class="w-4 h-4" />
              <span>Prev</span>
            </button>

            <div class="text-center min-w-0 px-1">
              <div
                class="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider"
                :class="isStageMode ? 'text-amber-300' : 'text-sky-700'"
              >
                <span>No. {{ currentSlot.order }}</span>
                <span class="opacity-45">·</span>
                <span>{{ currentIndex + 1 }} / {{ sortedRundown.length }}</span>
              </div>
              <div
                v-if="currentSlot.label"
                class="text-[11px] font-semibold opacity-70 truncate"
              >
                {{ currentSlot.label }}
              </div>
            </div>

            <button
              id="btn-rundown-next"
              type="button"
              @click="goNext"
              :disabled="!nextSlot"
              class="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              :class="
                isStageMode
                  ? 'bg-sky-600 hover:bg-sky-500 text-white'
                  : 'bg-[#1e3a5f] hover:bg-[#162d4b] text-white'
              "
            >
              <span>Next</span>
              <ChevronRight class="w-4 h-4" />
            </button>
          </div>

          <!-- Active Song Details inside this Rundown Slot -->
          <template v-if="currentSong">
            <div
              class="pt-3 border-t flex items-start justify-between gap-3"
              :class="isStageMode ? 'border-slate-800' : 'border-slate-100'"
            >
              <div class="min-w-0 space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="inline-flex items-center px-2.5 py-0.5 rounded-lg font-chord text-xs font-extrabold"
                    :class="
                      isStageMode
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                        : 'bg-[#1e3a5f] text-white'
                    "
                  >
                    Lagu Sion No. {{ currentSong.number }}
                  </span>
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-lg font-chord text-xs font-semibold border"
                    :class="
                      isStageMode
                        ? 'bg-slate-950 border-slate-800 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    "
                  >
                    Birama {{ currentSong.timeSignature || '4/4' }}
                  </span>
                  <span
                    v-if="semitoneOffset !== 0"
                    class="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold"
                    :class="
                      isStageMode
                        ? 'bg-amber-400/15 text-amber-300'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    "
                  >
                    Asli: {{ currentSong.key }} ({{ semitoneOffset > 0 ? '+' : '' }}{{ semitoneOffset }})
                  </span>
                </div>
                <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                  {{ currentSong.title }}
                </h2>
              </div>

              <button
                type="button"
                @click="emit('edit-song', currentSong.id)"
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shrink-0 cursor-pointer"
                :class="
                  isStageMode
                    ? 'bg-slate-800 border-slate-700 text-sky-300 hover:bg-slate-700'
                    : 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
                "
              >
                <Pencil class="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>

            <!-- Transpose + Notation Controls -->
            <div
              class="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t"
              :class="isStageMode ? 'border-slate-800' : 'border-slate-100'"
            >
              <div class="flex items-center gap-1.5 flex-wrap">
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
                    class="p-1.5 rounded-lg cursor-pointer"
                    :class="
                      isStageMode
                        ? 'hover:bg-slate-800 text-slate-300'
                        : 'hover:bg-slate-200/70 text-slate-700'
                    "
                    title="Turunkan ½ nada"
                  >
                    <ChevronLeft class="w-4 h-4" />
                  </button>
                  <label class="inline-flex items-center px-1.5 gap-1 text-xs font-bold">
                    <span class="opacity-65">Do =</span>
                    <select
                      v-model="activeKey"
                      class="bg-transparent font-chord font-extrabold text-sm focus:outline-none cursor-pointer pr-1"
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
                    class="p-1.5 rounded-lg cursor-pointer"
                    :class="
                      isStageMode
                        ? 'hover:bg-slate-800 text-slate-300'
                        : 'hover:bg-slate-200/70 text-slate-700'
                    "
                    title="Naikkan ½ nada"
                  >
                    <ChevronRight class="w-4 h-4" />
                  </button>
                </div>

                <button
                  v-if="semitoneOffset !== 0"
                  type="button"
                  @click="resetTranspose"
                  class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                  :class="
                    isStageMode
                      ? 'text-sky-400 hover:bg-slate-800'
                      : 'text-sky-700 hover:bg-sky-50'
                  "
                >
                  <RotateCcw class="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>

              <div class="flex items-center gap-2 flex-wrap">
                <div
                  class="inline-flex p-0.5 rounded-xl border text-xs font-bold"
                  :class="
                    isStageMode
                      ? 'bg-slate-950 border-slate-800'
                      : 'bg-slate-100 border-slate-200'
                  "
                >
                  <button
                    type="button"
                    @click="emit('update:notationMode', 'angka')"
                    class="px-3 py-1.5 rounded-lg cursor-pointer"
                    :class="
                      notationMode === 'angka'
                        ? isStageMode
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#1e3a5f] text-white'
                        : isStageMode
                          ? 'text-slate-400'
                          : 'text-slate-600'
                    "
                  >
                    Notasi Angka
                  </button>
                  <button
                    type="button"
                    @click="emit('update:notationMode', 'huruf')"
                    class="px-3 py-1.5 rounded-lg cursor-pointer"
                    :class="
                      notationMode === 'huruf'
                        ? isStageMode
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#1e3a5f] text-white'
                        : isStageMode
                          ? 'text-slate-400'
                          : 'text-slate-600'
                    "
                  >
                    Chord Huruf
                  </button>
                </div>

                <button
                  type="button"
                  @click="emit('update:smartWrap', !smartWrap)"
                  class="p-2 rounded-xl border cursor-pointer"
                  :class="
                    smartWrap
                      ? isStageMode
                        ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                        : 'bg-sky-50 border-sky-200 text-sky-700'
                      : isStageMode
                        ? 'bg-slate-950 border-slate-800 text-slate-500'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                  "
                  title="Auto-wrap rapi di layar HP"
                >
                  <WrapText class="w-4 h-4" />
                </button>
              </div>
            </div>
          </template>

          <!-- Empty Slot Picker (if this rundown slot hasn't been assigned a song yet) -->
          <div
            v-else
            class="pt-4 border-t text-center space-y-3"
            :class="isStageMode ? 'border-slate-800' : 'border-slate-100'"
          >
            <Music2 class="w-8 h-8 mx-auto opacity-40" />
            <p class="text-sm font-bold">
              Slot No. {{ currentSlot.order }}
              <span v-if="currentSlot.label">({{ currentSlot.label }})</span> belum diisi lagu
            </p>
            <div class="max-w-sm mx-auto flex items-center gap-2">
              <select
                :value="currentSlot.songId"
                @change="updateSlot(currentSlot.id, { songId: $event.target.value })"
                class="flex-1 rounded-xl border px-3 py-2 text-sm font-semibold"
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
        </div>

        <!-- Active Song Chord Sheet -->
        <ChordSheetViewer
          v-if="currentSong"
          :song="currentSong"
          :active-key="activeKey"
          :notation-mode="notationMode"
          :font-size="fontSize"
          :smart-wrap="smartWrap"
          :is-stage-mode="isStageMode"
        />

        <!-- Bottom Prev / Next Bar with Next Song Preview (Thumb-friendly on Stage!) -->
        <div
          class="rounded-2xl border p-3 grid grid-cols-2 gap-2.5 transition-colors"
          :class="
            isStageMode
              ? 'bg-slate-900/95 border-slate-800'
              : 'bg-white border-slate-200/90 shadow-sm'
          "
        >
          <button
            type="button"
            @click="goPrev"
            :disabled="!prevSlot"
            class="flex items-center gap-2 p-2.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-800 hover:bg-slate-800 text-slate-200'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-800'
            "
          >
            <ChevronLeft class="w-5 h-5 shrink-0" />
            <div class="min-w-0">
              <div class="text-[10px] font-bold uppercase tracking-wider opacity-60">
                Sebelumnya
              </div>
              <div class="text-xs font-bold truncate">
                <template v-if="prevSlot">
                  #{{ prevSlot.order }}
                  {{
                    getSlotSong(prevSlot)
                      ? `${getSlotSong(prevSlot).number} · ${getSlotSong(prevSlot).title}`
                      : prevSlot.label || '(Kosong)'
                  }}
                </template>
                <template v-else>Awal Rundown</template>
              </div>
            </div>
          </button>

          <button
            type="button"
            @click="goNext"
            :disabled="!nextSlot"
            class="flex items-center justify-end gap-2 p-2.5 rounded-xl border text-right transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            :class="
              isStageMode
                ? 'bg-sky-950/60 border-sky-700/60 hover:bg-sky-900/70 text-sky-100'
                : 'bg-[#1e3a5f] border-[#1e3a5f] hover:bg-[#162d4b] text-white'
            "
          >
            <div class="min-w-0">
              <div class="text-[10px] font-bold uppercase tracking-wider opacity-70">
                Berikutnya
              </div>
              <div class="text-xs font-bold truncate">
                <template v-if="nextSlot">
                  #{{ nextSlot.order }}
                  {{
                    getSlotSong(nextSlot)
                      ? `${getSlotSong(nextSlot).number} · ${getSlotSong(nextSlot).title}`
                      : nextSlot.label || '(Kosong)'
                  }}
                </template>
                <template v-else>Akhir Rundown</template>
              </div>
            </div>
            <ChevronRight class="w-5 h-5 shrink-0" />
          </button>
        </div>
      </template>
    </template>

    <!-- ==================== SUB-MODE 2: ATUR URUTAN RUNDOWN ==================== -->
    <template v-else>
      <div
        class="rounded-2xl border p-4 space-y-4 transition-colors"
        :class="
          isStageMode
            ? 'bg-slate-900/95 border-slate-800'
            : 'bg-white border-slate-200/90 shadow-sm'
        "
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 class="text-sm sm:text-base font-extrabold">Atur Urutan Lagu Rundown</h2>
            <p class="text-xs opacity-70 mt-0.5">
              Isi angka urutan (1, 2, 3, dst.) dan ganti lagu langsung per baris. Kunci slot tetap agar tidak terganti saat update mingguan.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              id="btn-add-slot"
              type="button"
              @click="addSlot"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
            >
              <Plus class="w-3.5 h-3.5" />
              Tambah Slot
            </button>
            <button
              v-if="sortedRundown.length < 6"
              id="btn-template-6"
              type="button"
              @click="createSixSlotTemplate"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
              :class="
                isStageMode
                  ? 'border-sky-700/70 bg-sky-950/50 text-sky-300 hover:bg-sky-900/60'
                  : 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
              "
            >
              Lengkapi 6 Slot
            </button>
            <button
              v-if="sortedRundown.length > 1"
              type="button"
              @click="normalizeOrders"
              class="px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
              :class="
                isStageMode
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-50'
              "
              title="Rapikan nomor urutan menjadi 1, 2, 3, ..."
            >
              Rapikan 1..{{ sortedRundown.length }}
            </button>
          </div>
        </div>

        <!-- Editable Rundown Rows -->
        <div class="space-y-2.5">
          <div
            v-if="sortedRundown.length === 0"
            class="py-8 text-center text-xs opacity-65 border border-dashed rounded-xl"
            :class="isStageMode ? 'border-slate-700' : 'border-slate-300'"
          >
            Belum ada slot rundown. Tekan <strong>+ Tambah Slot</strong> atau <strong>Lengkapi 6 Slot</strong>.
          </div>

          <div
            v-for="(slot, idx) in sortedRundown"
            :key="slot.id"
            class="rounded-xl border p-3 space-y-2.5 transition-colors"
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
            <!-- Row Top: Order Number Input + Label + Pin/Move/Delete -->
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex items-center gap-1.5">
                <label class="text-[11px] font-bold uppercase opacity-65">No.</label>
                <input
                  :id="`input-order-${idx}`"
                  type="number"
                  min="1"
                  max="99"
                  :value="slot.order"
                  @change="updateSlot(slot.id, { order: Math.max(1, Number($event.target.value) || 1) })"
                  class="w-14 rounded-lg border px-2 py-1 font-chord text-sm font-extrabold text-center focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                  :class="
                    isStageMode
                      ? 'bg-slate-900 border-slate-700 text-amber-300'
                      : 'bg-white border-slate-300 text-sky-800'
                  "
                />
              </div>

              <input
                type="text"
                :value="slot.label"
                @input="updateSlot(slot.id, { label: $event.target.value })"
                placeholder="Keterangan (mis. Pembukaan / Pujian)"
                class="flex-1 min-w-[140px] rounded-lg border px-2.5 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                :class="
                  isStageMode
                    ? 'bg-slate-900 border-slate-700 text-slate-200 placeholder:text-slate-500'
                    : 'bg-white border-slate-300 text-slate-800 placeholder:text-slate-400'
                "
              />

              <div class="flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  @click="updateSlot(slot.id, { pinned: !slot.pinned })"
                  class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors"
                  :class="
                    slot.pinned
                      ? isStageMode
                        ? 'bg-slate-800 border-slate-600 text-slate-200'
                        : 'bg-slate-200 border-slate-300 text-slate-800'
                      : isStageMode
                        ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                        : 'bg-sky-100 border-sky-300 text-sky-800'
                  "
                  :title="slot.pinned ? 'Slot tetap (dikunci). Klik untuk buka agar mudah diganti.' : 'Slot fleksibel (bisa diganti tiap minggu). Klik untuk kunci.'"
                >
                  <Lock v-if="slot.pinned" class="w-3 h-3" />
                  <Unlock v-else class="w-3 h-3" />
                  <span>{{ slot.pinned ? 'Tetap' : 'Ubah' }}</span>
                </button>

                <button
                  type="button"
                  @click="swapOrder(idx, -1)"
                  :disabled="idx === 0"
                  class="p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer"
                  :class="
                    isStageMode
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                  "
                  title="Naikkan urutan"
                >
                  <ArrowUp class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  @click="swapOrder(idx, 1)"
                  :disabled="idx === sortedRundown.length - 1"
                  class="p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer"
                  :class="
                    isStageMode
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                  "
                  title="Turunkan urutan"
                >
                  <ArrowDown class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  @click="removeSlot(slot.id)"
                  class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  title="Hapus slot"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <!-- Row Bottom: Quick Song Picker Dropdown + Jump Play -->
            <div class="flex items-center gap-2">
              <select
                :id="`select-slot-song-${idx}`"
                :value="slot.songId"
                :disabled="slot.pinned"
                @change="updateSlot(slot.id, { songId: $event.target.value })"
                class="flex-1 min-w-0 rounded-xl border px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/40 disabled:opacity-65 disabled:cursor-not-allowed"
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
                class="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors"
                :class="
                  isStageMode
                    ? 'bg-amber-400/15 text-amber-300 border border-amber-400/35 hover:bg-amber-400/25'
                    : 'bg-[#1e3a5f] text-white hover:bg-[#162d4b]'
                "
                title="Buka lagu ini di mode Main"
              >
                <Play class="w-3.5 h-3.5" />
                <span>Buka</span>
              </button>
            </div>
          </div>
        </div>

        <div
          class="pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          :class="isStageMode ? 'border-slate-800' : 'border-slate-100'"
        >
          <span class="opacity-65">Lagu belum ada di pilihan dropdown?</span>
          <button
            type="button"
            @click="emit('open-add-song')"
            class="inline-flex items-center gap-1 font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
          >
            <Plus class="w-3.5 h-3.5" />
            Tambah Lagu Sion Baru
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
