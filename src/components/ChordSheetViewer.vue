<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { Info } from 'lucide-vue-next'
import {
  parseSongContent,
  wrapPairedLine,
  convertChordLineToLetters,
  getScaleReference,
} from '../utils/chordConverter'

const props = defineProps({
  song: { type: Object, required: true },
  activeKey: { type: String, required: true },
  notationMode: { type: String, default: 'angka' }, // 'angka' | 'huruf'
  fontSize: { type: Number, default: 15 },
  smartWrap: { type: Boolean, default: true },
  isStageMode: { type: Boolean, default: false },
  fullVertical: { type: Boolean, default: false },
  showLegend: { type: Boolean, default: true },
})

const sheetContainerRef = ref(null)
const containerWidth = ref(640)
let resizeObserver = null

onMounted(() => {
  if (sheetContainerRef.value) {
    containerWidth.value = sheetContainerRef.value.clientWidth || 640
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        containerWidth.value = entry.contentRect.width
      }
    })
    resizeObserver.observe(sheetContainerRef.value)
  }
})

onBeforeUnmount(() => {
  if (resizeObserver) resizeObserver.disconnect()
})

const maxCols = computed(() => {
  if (!props.smartWrap) return 0
  const charWidth = props.fontSize * 0.62
  const usableWidth = Math.max(180, containerWidth.value - 12)
  return Math.max(18, Math.floor(usableWidth / charWidth))
})

const scaleLegend = computed(() => getScaleReference(props.activeKey))

/**
 * Splits a rendered chord line into zero-margin inline segments so slash bass notes (/7, /F#),
 * low-octave dotted notes (7., 6., 5.), and passing altered chords (#4, b7) stand out visually
 * while keeping 100% exact character-for-character monospace alignment above lyrics.
 */
function segmentChordLine(line) {
  if (!line) return []
  const parts = []
  const re = /(\s+)|(\S+)/g
  let m
  let idx = 0

  while ((m = re.exec(line)) !== null) {
    if (m[1]) {
      parts.push({ k: idx++, type: 'space', text: m[1] })
      continue
    }
    const tok = m[2]
    const slashPos = tok.indexOf('/')
    if (slashPos > 0 && slashPos < tok.length - 1) {
      // Slash chord: upper chord muted, bass note after '/' highlighted strongly!
      parts.push({
        k: idx++,
        type: 'slash',
        upper: tok.slice(0, slashPos + 1),
        bass: tok.slice(slashPos + 1),
      })
    } else if (/^\(?[#b][1-7]/.test(tok) || /^\(?[1-7]#/.test(tok)) {
      parts.push({ k: idx++, type: 'passing', text: tok })
    } else if (/^\(?[#b]?[1-7]\./.test(tok)) {
      parts.push({ k: idx++, type: 'lowOctave', text: tok })
    } else {
      parts.push({ k: idx++, type: 'normal', text: tok })
    }
  }
  return parts
}

const parsedBlocks = computed(() => {
  const blocks = parseSongContent(props.song?.content || '')
  let inChorus = false

  return blocks.map((block) => {
    if (block.type === 'section') {
      inChorus = /reff|refrein|chorus/i.test(block.text)
      return { ...block, inChorus }
    }
    if (block.type === 'spacer') {
      return { ...block, inChorus: false }
    }
    if (block.type === 'pair') {
      const chunks = wrapPairedLine(
        block.chords,
        block.lyrics,
        maxCols.value,
        props.notationMode,
        props.activeKey
      ).map((chunk) => ({
        ...chunk,
        chordSegments: segmentChordLine(chunk.chords),
      }))
      return { ...block, chunks, inChorus }
    }
    if (block.type === 'chordOnly') {
      const displayChords =
        props.notationMode === 'huruf'
          ? convertChordLineToLetters(block.chords, props.activeKey)
          : block.chords
      return {
        ...block,
        displayChords,
        chordSegments: segmentChordLine(displayChords),
        inChorus,
      }
    }
    return { ...block, inChorus }
  })
})
</script>

<template>
  <div :class="fullVertical ? 'space-y-2.5' : 'space-y-3'">
    <!-- Bass Cue Note Banner (only shown if song has notes) -->
    <div
      v-if="song?.notes && song.notes.trim().length > 0"
      class="flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-snug"
      :class="
        isStageMode
          ? 'bg-amber-400/10 border-amber-400/30 text-amber-200'
          : 'bg-amber-50/90 border-amber-200 text-amber-950'
      "
    >
      <Info
        class="w-3.5 h-3.5 shrink-0 mt-0.5"
        :class="isStageMode ? 'text-amber-300' : 'text-amber-600'"
      />
      <div class="min-w-0">
        <span class="font-bold uppercase tracking-wider text-[10px] mr-1.5 opacity-80">Cue Bass:</span>
        <span class="font-medium">{{ song.notes }}</span>
      </div>
    </div>

    <!-- Scale Reference Strip (hidden in ultra-clean Full Vertical mode) -->
    <div
      v-if="showLegend && !fullVertical"
      class="flex items-center gap-1.5 overflow-x-auto thin-scroll py-1.5 px-3 rounded-xl border text-xs transition-colors"
      :class="
        isStageMode
          ? 'bg-slate-900/80 border-slate-800 text-slate-300'
          : 'bg-slate-50 border-slate-200/90 text-slate-600'
      "
    >
      <span
        class="shrink-0 font-semibold pr-1.5 border-r"
        :class="
          isStageMode
            ? 'text-sky-400 border-slate-700'
            : 'text-slate-700 border-slate-200'
        "
      >
        Do={{ activeKey }}
      </span>
      <div class="flex items-center gap-1.5 shrink-0 font-chord">
        <span
          v-for="item in scaleLegend"
          :key="item.number"
          class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md"
          :class="
            isStageMode
              ? 'bg-slate-800/90 text-slate-200'
              : 'bg-white border border-slate-200/80 text-slate-700'
          "
        >
          <span
            class="font-bold"
            :class="isStageMode ? 'text-amber-300' : 'text-sky-700'"
            >{{ item.number }}</span
          >
          <span class="opacity-45">=</span>
          <span class="font-medium">{{ item.letter }}</span>
        </span>
      </div>
    </div>

    <!-- Main Monospace Chord + Lyric Sheet -->
    <div
      ref="sheetContainerRef"
      class="w-full transition-colors"
      :class="
        fullVertical
          ? 'px-1 py-2'
          : isStageMode
            ? 'rounded-2xl border px-3.5 py-5 sm:px-6 sm:py-6 bg-slate-900/95 border-slate-800 shadow-lg shadow-black/30'
            : 'rounded-2xl border px-3.5 py-5 sm:px-6 sm:py-6 bg-white border-slate-200/90 shadow-sm shadow-slate-900/5'
      "
    >
      <div
        class="thin-scroll"
        :class="smartWrap ? 'overflow-x-visible' : 'overflow-x-auto pb-2'"
      >
        <div class="space-y-1">
          <template v-for="block in parsedBlocks" :key="block.id">
            <!-- Stanza spacer -->
            <div v-if="block.type === 'spacer'" class="h-3.5" aria-hidden="true"></div>

            <!-- Section Header (e.g. Reff:) -->
            <div v-else-if="block.type === 'section'" class="pt-2 pb-1">
              <span
                class="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider"
                :class="
                  isStageMode
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                    : 'bg-slate-800 text-white'
                "
              >
                {{ block.text }}
              </span>
            </div>

            <!-- Chord-only line -->
            <div
              v-else-if="block.type === 'chordOnly'"
              class="py-1"
              :class="
                block.inChorus
                  ? isStageMode
                    ? 'pl-3 border-l-2 border-sky-500/60'
                    : 'pl-3 border-l-2 border-sky-600/60'
                  : ''
              "
            >
              <div
                class="font-chord font-extrabold whitespace-pre leading-snug select-text"
                :style="{ fontSize: `${fontSize}px` }"
              >
                <template v-for="seg in block.chordSegments" :key="seg.k">
                  <span v-if="seg.type === 'space'">{{ seg.text }}</span>
                  <template v-else-if="seg.type === 'slash'">
                    <span
                      class="font-semibold opacity-55"
                      :class="isStageMode ? 'text-amber-200' : 'text-sky-700'"
                      >{{ seg.upper }}</span
                    ><span
                      class="font-black underline decoration-2 underline-offset-2"
                      :class="isStageMode ? 'text-sky-300' : 'text-teal-700'"
                      >{{ seg.bass }}</span
                    >
                  </template>
                  <span
                    v-else-if="seg.type === 'passing'"
                    :class="isStageMode ? 'text-orange-300' : 'text-amber-700'"
                    >{{ seg.text }}</span
                  >
                  <span
                    v-else-if="seg.type === 'lowOctave'"
                    :class="isStageMode ? 'text-cyan-300' : 'text-teal-700'"
                    >{{ seg.text }}</span
                  >
                  <span
                    v-else
                    :class="isStageMode ? 'text-amber-300' : 'text-sky-700'"
                    >{{ seg.text }}</span
                  >
                </template>
              </div>
            </div>

            <!-- Paired Chord + Lyric Line -->
            <div
              v-else-if="block.type === 'pair'"
              class="py-1"
              :class="
                block.inChorus
                  ? isStageMode
                    ? 'pl-3 border-l-2 border-sky-500/60'
                    : 'pl-3 border-l-2 border-sky-600/60'
                  : ''
              "
            >
              <div
                v-for="(chunk, cIdx) in block.chunks"
                :key="`${block.id}-${cIdx}`"
                class="mb-2 last:mb-0"
              >
                <!-- Bass Chord Line with Slash-Bass, Passing (#4), & Low-Octave (7.) Highlights -->
                <div
                  v-if="chunk.chords && chunk.chords.trim().length > 0"
                  class="font-chord font-extrabold whitespace-pre leading-tight select-text tracking-normal"
                  :style="{ fontSize: `${fontSize}px` }"
                >
                  <template v-for="seg in chunk.chordSegments" :key="seg.k">
                    <span v-if="seg.type === 'space'">{{ seg.text }}</span>
                    <template v-else-if="seg.type === 'slash'">
                      <span
                        class="font-semibold opacity-55"
                        :class="isStageMode ? 'text-amber-200' : 'text-sky-700'"
                        >{{ seg.upper }}</span
                      ><span
                        class="font-black underline decoration-2 underline-offset-2"
                        :class="isStageMode ? 'text-sky-300' : 'text-teal-700'"
                        >{{ seg.bass }}</span
                      >
                    </template>
                    <span
                      v-else-if="seg.type === 'passing'"
                      :class="isStageMode ? 'text-orange-300' : 'text-amber-700'"
                      >{{ seg.text }}</span
                    >
                    <span
                      v-else-if="seg.type === 'lowOctave'"
                      :class="isStageMode ? 'text-cyan-300' : 'text-teal-700'"
                      >{{ seg.text }}</span
                    >
                    <span
                      v-else
                      :class="isStageMode ? 'text-amber-300' : 'text-sky-700'"
                      >{{ seg.text }}</span
                    >
                  </template>
                </div>
                <!-- Lyric Line -->
                <div
                  class="font-chord font-normal whitespace-pre leading-snug select-text"
                  :class="isStageMode ? 'text-slate-100' : 'text-slate-800'"
                  :style="{ fontSize: `${fontSize}px` }"
                >{{ chunk.lyrics || ' ' }}</div>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
