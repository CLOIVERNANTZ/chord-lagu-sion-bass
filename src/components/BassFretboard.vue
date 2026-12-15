<script setup>
import { ref, computed } from 'vue'
import { KEYS, getScaleReference } from '../utils/chordConverter'

const props = defineProps({
  activeKey: { type: String, required: true },
  notationMode: { type: String, default: 'angka' }, // 'angka' | 'huruf'
  isStageMode: { type: Boolean, default: false },
})

const STORAGE_STRINGS_KEY = 'chord-lagu-sion-bass:fretboard-strings:v1'

function loadStringCount() {
  try {
    return window.localStorage.getItem(STORAGE_STRINGS_KEY) === '5' ? 5 : 4
  } catch {
    return 4
  }
}

const stringCount = ref(loadStringCount()) // 4 | 5
const showPassingSharp4 = ref(true)
const selectedCell = ref(null)

function setStringCount(n) {
  stringCount.value = n
  try {
    window.localStorage.setItem(STORAGE_STRINGS_KEY, String(n))
  } catch {
    // ignore
  }
}

// Chromatic indices: C=0, Db=1, D=2, Eb=3, E=4, F=5, Gb=6, G=7, Ab=8, A=9, Bb=10, B=11
// Bass strings ordered top-to-bottom as viewed by a bassist looking at tablature (G on top, E/B on bottom)
const ALL_STRINGS = [
  { name: 'G', openSemitone: 7, gauge: 'h-[1.5px]' },
  { name: 'D', openSemitone: 2, gauge: 'h-[2px]' },
  { name: 'A', openSemitone: 9, gauge: 'h-[2.5px]' },
  { name: 'E', openSemitone: 4, gauge: 'h-[3px]' },
  { name: 'B', openSemitone: 11, gauge: 'h-[3.5px]' },
]

const activeStrings = computed(() =>
  stringCount.value === 5 ? ALL_STRINGS : ALL_STRINGS.slice(0, 4)
)

const FRETS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const DOT_FRETS = new Set([3, 5, 7, 9, 12])

// Semitone offset from Do (1) -> degree info
const DEGREE_OFFSETS = {
  0: { deg: '1', role: 'root' },
  2: { deg: '2', role: 'scale' },
  4: { deg: '3', role: 'scale' },
  5: { deg: '4', role: 'anchor' },
  6: { deg: '#4', role: 'passing' },
  7: { deg: '5', role: 'anchor' },
  9: { deg: '6', role: 'scale' },
  11: { deg: '7', role: 'scale' },
}

const rootSemitone = computed(() => {
  const idx = KEYS.indexOf(props.activeKey)
  return idx === -1 ? 0 : idx
})

const degreeLetterMap = computed(() => {
  const map = {}
  for (const item of getScaleReference(props.activeKey)) {
    map[item.number] = item.letter
  }
  return map
})

// Suggest comfortable Home Box fret range around Do on E or A string (frets 1..7)
const homeBox = computed(() => {
  const aStringRootFret = ((rootSemitone.value - 9) % 12 + 12) % 12
  const eStringRootFret = ((rootSemitone.value - 4) % 12 + 12) % 12
  // Prefer E-string root if fret 1..6, else A-string root
  if (eStringRootFret >= 1 && eStringRootFret <= 6) {
    return {
      string: 'E',
      rootFret: eStringRootFret,
      min: Math.max(0, eStringRootFret - 1),
      max: eStringRootFret + 3,
    }
  }
  return {
    string: 'A',
    rootFret: aStringRootFret,
    min: Math.max(0, aStringRootFret - 1),
    max: aStringRootFret + 3,
  }
})

function getFretInfo(openSemitone, fret) {
  const noteSemitone = (openSemitone + fret) % 12
  const rel = ((noteSemitone - rootSemitone.value) % 12 + 12) % 12
  const info = DEGREE_OFFSETS[rel]
  if (!info) return null
  if (info.deg === '#4' && !showPassingSharp4.value) return null
  const letter = degreeLetterMap.value[info.deg] || KEYS[noteSemitone]
  return {
    ...info,
    letter,
    label: props.notationMode === 'huruf' ? letter : info.deg,
  }
}

function handleTapFret(strName, fret, info) {
  if (!info) return
  selectedCell.value = {
    string: strName,
    fret,
    deg: info.deg,
    letter: info.letter,
  }
}
</script>

<template>
  <div
    class="rounded-2xl border p-3 space-y-2.5 transition-colors"
    :class="
      isStageMode
        ? 'bg-slate-900/95 border-slate-800 text-slate-100'
        : 'bg-white border-slate-200/90 text-slate-900 shadow-xs'
    "
  >
    <!-- Header Row -->
    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
      <div class="flex items-center gap-2 min-w-0">
        <span class="font-extrabold" :class="isStageMode ? 'text-amber-300' : 'text-[#1e3a5f]'">
          Fretboard Bass · Do={{ activeKey }}
        </span>
        <span class="text-[11px] opacity-65 hidden sm:inline">
          (Posisi nyaman: Senar {{ homeBox.string }} Fret {{ homeBox.rootFret }})
        </span>
      </div>

      <div class="flex items-center gap-1.5">
        <button
          type="button"
          @click="showPassingSharp4 = !showPassingSharp4"
          class="px-2 py-0.5 rounded-lg font-chord text-[11px] font-bold border cursor-pointer"
          :class="
            showPassingSharp4
              ? isStageMode
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-sky-50 border-sky-200 text-sky-800'
              : isStageMode
                ? 'border-slate-700 text-slate-500'
                : 'border-slate-200 text-slate-400'
          "
          title="Tampilkan/sembunyikan passing note #4"
        >
          #4
        </button>

        <div
          class="inline-flex p-0.5 rounded-lg border text-[11px] font-bold"
          :class="isStageMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'"
        >
          <button
            id="btn-bass-4str"
            type="button"
            @click="setStringCount(4)"
            class="px-2 py-0.5 rounded-md cursor-pointer"
            :class="
              stringCount === 4
                ? isStageMode
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-[#1e3a5f] text-white'
                : 'opacity-65'
            "
          >
            4 Senar
          </button>
          <button
            id="btn-bass-5str"
            type="button"
            @click="setStringCount(5)"
            class="px-2 py-0.5 rounded-md cursor-pointer"
            :class="
              stringCount === 5
                ? isStageMode
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-[#1e3a5f] text-white'
                : 'opacity-65'
            "
          >
            5 Senar
          </button>
        </div>
      </div>
    </div>

    <!-- Scrollable Fretboard Grid -->
    <div class="overflow-x-auto thin-scroll pb-1">
      <div class="min-w-[540px] select-none">
        <!-- Fret Numbers Header -->
        <div class="flex items-center mb-1">
          <div
            class="w-8 shrink-0 sticky left-0 z-20 text-[10px] font-bold text-center"
            :class="isStageMode ? 'bg-slate-900/95 text-slate-400' : 'bg-white/95 text-slate-500'"
          >
            S/F
          </div>
          <div
            v-for="fret in FRETS"
            :key="`fh-${fret}`"
            class="flex-1 text-center font-chord text-[10px] font-bold"
            :class="
              fret >= homeBox.min && fret <= homeBox.max
                ? isStageMode
                  ? 'text-amber-300'
                  : 'text-sky-700'
                : 'opacity-45'
            "
          >
            {{ fret === 0 ? 'Open' : fret }}
          </div>
        </div>

        <!-- Strings -->
        <div
          class="rounded-xl border overflow-clip"
          :class="isStageMode ? 'bg-slate-950/90 border-slate-800' : 'bg-slate-50/90 border-slate-200'"
        >
          <div
            v-for="str in activeStrings"
            :key="str.name"
            class="flex items-center h-8 border-b last:border-b-0 relative"
            :class="isStageMode ? 'border-slate-800/70' : 'border-slate-200/70'"
          >
            <!-- Open String Name (sticky while scrolling frets) -->
            <div
              class="w-8 shrink-0 sticky left-0 z-20 text-center font-chord text-xs font-extrabold border-r h-full flex items-center justify-center"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                  : 'bg-slate-100 border-slate-300 text-slate-700'
              "
            >
              {{ str.name }}
            </div>

            <!-- Frets 0..12 -->
            <div
              v-for="fret in FRETS"
              :key="`${str.name}-${fret}`"
              class="flex-1 h-full relative flex items-center justify-center border-r last:border-r-0"
              :class="[
                fret === 0
                  ? isStageMode
                    ? 'border-r-2 border-slate-500 bg-slate-900/40'
                    : 'border-r-2 border-slate-400 bg-slate-100/60'
                  : isStageMode
                    ? 'border-slate-800/90'
                    : 'border-slate-200',
                fret >= homeBox.min && fret <= homeBox.max
                  ? isStageMode
                    ? 'bg-sky-500/[0.06]'
                    : 'bg-sky-500/[0.05]'
                  : '',
              ]"
            >
              <!-- String Wire -->
              <div
                class="absolute inset-x-0 top-1/2 -translate-y-1/2 pointer-events-none"
                :class="[str.gauge, isStageMode ? 'bg-slate-700/80' : 'bg-slate-300']"
              ></div>

              <!-- Note Marker Pill -->
              <button
                v-if="getFretInfo(str.openSemitone, fret)"
                type="button"
                @click="handleTapFret(str.name, fret, getFretInfo(str.openSemitone, fret))"
                class="relative z-10 min-w-[24px] h-6 px-1 rounded-full font-chord text-[11px] font-extrabold flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                :class="[
                  getFretInfo(str.openSemitone, fret).role === 'root'
                    ? isStageMode
                      ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-300/40 shadow-xs'
                      : 'bg-[#1e3a5f] text-white ring-2 ring-sky-400/40 shadow-xs'
                    : getFretInfo(str.openSemitone, fret).role === 'anchor'
                      ? isStageMode
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/60'
                        : 'bg-sky-100 text-sky-900 border border-sky-400'
                      : getFretInfo(str.openSemitone, fret).role === 'passing'
                        ? isStageMode
                          ? 'bg-orange-500/20 text-orange-300 border border-dashed border-orange-400/60'
                          : 'bg-amber-50 text-amber-800 border border-dashed border-amber-400'
                        : isStageMode
                          ? 'bg-slate-800 text-slate-200 border border-slate-600'
                          : 'bg-white text-slate-700 border border-slate-300',
                ]"
                :title="`Senar ${str.name} Fret ${fret}: ${getFretInfo(str.openSemitone, fret).deg} (${getFretInfo(str.openSemitone, fret).letter})`"
              >
                {{ getFretInfo(str.openSemitone, fret).label }}
              </button>
            </div>
          </div>
        </div>

        <!-- Fret Inlay Dots -->
        <div class="flex items-center mt-1">
          <div class="w-8 shrink-0"></div>
          <div
            v-for="fret in FRETS"
            :key="`fd-${fret}`"
            class="flex-1 flex items-center justify-center gap-0.5 h-2"
          >
            <span
              v-if="DOT_FRETS.has(fret)"
              class="w-1.5 h-1.5 rounded-full"
              :class="isStageMode ? 'bg-slate-600' : 'bg-slate-300'"
            ></span>
            <span
              v-if="fret === 12"
              class="w-1.5 h-1.5 rounded-full"
              :class="isStageMode ? 'bg-slate-600' : 'bg-slate-300'"
            ></span>
          </div>
        </div>
      </div>
    </div>

    <!-- Legend & Tapped Note Inspector -->
    <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-0.5">
      <div class="flex items-center gap-2.5 opacity-80">
        <span class="inline-flex items-center gap-1">
          <span
            class="w-2.5 h-2.5 rounded-full"
            :class="isStageMode ? 'bg-amber-400' : 'bg-[#1e3a5f]'"
          ></span>
          <strong>1</strong> (Do)
        </span>
        <span class="inline-flex items-center gap-1">
          <span
            class="w-2.5 h-2.5 rounded-full border"
            :class="isStageMode ? 'bg-sky-500/30 border-sky-400' : 'bg-sky-100 border-sky-400'"
          ></span>
          <strong>4 / 5</strong>
        </span>
        <span class="inline-flex items-center gap-1">
          <span
            class="w-2.5 h-2.5 rounded-full border border-dashed"
            :class="isStageMode ? 'border-orange-400' : 'border-amber-500'"
          ></span>
          <strong>#4</strong>
        </span>
      </div>

      <div v-if="selectedCell" class="font-chord font-bold" :class="isStageMode ? 'text-amber-300' : 'text-sky-700'">
        Senar {{ selectedCell.string }} · Fret {{ selectedCell.fret }} = {{ selectedCell.deg }} ({{ selectedCell.letter }})
      </div>
      <div v-else class="opacity-55">
        Ketuk fret untuk lihat detail nada · Posisi: Senar {{ homeBox.string }} Fret {{ homeBox.rootFret }}
      </div>
    </div>
  </div>
</template>
