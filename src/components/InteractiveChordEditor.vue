<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Trash2,
  Plus,
  Check,
  X,
  Type,
  SlidersHorizontal,
  CornerDownLeft,
  Sparkles,
  Pencil,
} from 'lucide-vue-next'
import {
  KEYS,
  TIME_SIGNATURES,
  parseSongContent,
  serializeSongBlocks,
  parseChordTokens,
  buildChordLineFromTokens,
  convertNumberChordToken,
  autoAlignChordsToLyric,
} from '../utils/chordConverter'

const props = defineProps({
  song: { type: Object, required: true },
  isStageMode: { type: Boolean, default: false },
  notationMode: { type: String, default: 'angka' },
})

const emit = defineEmits(['save', 'cancel', 'delete'])

const editMode = ref('visual') // 'visual' | 'text'
const number = ref(props.song.number || '')
const title = ref(props.song.title || '')
const keySignature = ref(props.song.key || 'C')
const timeSignature = ref(props.song.timeSignature || '4/4')
const bpm = ref(props.song.bpm || '')
const notes = ref(props.song.notes || '')
const rawContent = ref(props.song.content || '')
const blocks = ref(parseSongContent(props.song.content || ''))

// Visual editor selection state
const selectedBlockIdx = ref(-1)
const selectedCol = ref(0)
const selectedTokenUid = ref(null)
const editingLyricBlockIdx = ref(-1)
const customTokenInput = ref('')
const showConfirmDelete = ref(false)

// Raw text editor ref
const textareaRef = ref(null)

// Quick bass buttons requested by user + essential modifiers including octave dot (.)
const PRIMARY_QUICK_CHORDS = ['1', '2', '3', '4', '#4', '5', '6', '7', '/']
const MODIFIER_CHORDS = ['.', 'm', 'b', 'dim', '7']

// Cell width in pixels for visual alignment grid (wide enough for crisp monospace + thumb tap)
const CELL_PX = 14

// Keep initial selection ready on the first pair block so user can edit immediately
function selectDefaultBlock() {
  const firstPair = blocks.value.findIndex((b) => b.type === 'pair')
  if (firstPair !== -1) {
    selectedBlockIdx.value = firstPair
    const tokens = parseChordTokens(blocks.value[firstPair].chords)
    if (tokens.length > 0) {
      selectedTokenUid.value = tokens[0].uid
      selectedCol.value = tokens[0].col
      customTokenInput.value = tokens[0].text
    } else {
      selectedTokenUid.value = null
      selectedCol.value = 0
      customTokenInput.value = ''
    }
  }
}

selectDefaultBlock()

// Sync blocks -> rawContent whenever visual blocks change
function syncBlocksToRaw() {
  rawContent.value = serializeSongBlocks(blocks.value)
}

// Sync rawContent -> blocks when switching from text mode to visual mode
function switchTab(mode) {
  if (mode === editMode.value) return
  if (mode === 'visual') {
    blocks.value = parseSongContent(rawContent.value)
    selectDefaultBlock()
  } else {
    syncBlocksToRaw()
  }
  editMode.value = mode
}

watch(
  () => props.song.id,
  () => {
    number.value = props.song.number || ''
    title.value = props.song.title || ''
    keySignature.value = props.song.key || 'C'
    timeSignature.value = props.song.timeSignature || '4/4'
    bpm.value = props.song.bpm || ''
    notes.value = props.song.notes || ''
    rawContent.value = props.song.content || ''
    blocks.value = parseSongContent(props.song.content || '')
    selectDefaultBlock()
  }
)

function getBlockTokens(block) {
  return parseChordTokens(block.chords || '')
}

function getBlockColumns(block) {
  const chordLen = (block.chords || '').length
  const lyricLen = (block.lyrics || '').length
  return Math.max(24, chordLen + 4, lyricLen + 4)
}

function getSelectedBlock() {
  if (selectedBlockIdx.value < 0 || selectedBlockIdx.value >= blocks.value.length) return null
  return blocks.value[selectedBlockIdx.value]
}

const activeToken = computed(() => {
  const blk = getSelectedBlock()
  if (!blk || !selectedTokenUid.value) return null
  const tokens = parseChordTokens(blk.chords)
  return tokens.find((t) => t.uid === selectedTokenUid.value) || null
})

function selectToken(bIdx, tok) {
  selectedBlockIdx.value = bIdx
  selectedTokenUid.value = tok.uid
  selectedCol.value = tok.col
  customTokenInput.value = tok.text
}

function selectSlot(bIdx, col) {
  selectedBlockIdx.value = bIdx
  selectedCol.value = col
  // Check if a token already sits at or spans this column
  const blk = blocks.value[bIdx]
  const tokens = parseChordTokens(blk.chords)
  const hit = tokens.find((t) => col >= t.col && col < t.col + Math.max(1, t.text.length))
  if (hit) {
    selectedTokenUid.value = hit.uid
    selectedCol.value = hit.col
    customTokenInput.value = hit.text
  } else {
    selectedTokenUid.value = null
    customTokenInput.value = ''
  }
}

function updateBlockTokens(bIdx, updatedTokens, keepFocusCol = null, keepFocusText = null) {
  const blk = blocks.value[bIdx]
  if (!blk) return
  blk.chords = buildChordLineFromTokens(updatedTokens)
  syncBlocksToRaw()

  // Re-acquire token UID after rebuild so selection stays sticky
  if (keepFocusCol !== null && keepFocusText !== null) {
    const freshTokens = parseChordTokens(blk.chords)
    const found =
      freshTokens.find((t) => t.col === keepFocusCol && t.text === keepFocusText) ||
      freshTokens.find((t) => Math.abs(t.col - keepFocusCol) <= 1 && t.text === keepFocusText)
    if (found) {
      selectedTokenUid.value = found.uid
      selectedCol.value = found.col
      customTokenInput.value = found.text
      return
    }
  }
  selectedTokenUid.value = null
  customTokenInput.value = ''
}

function nudgeSelected(delta) {
  const blk = getSelectedBlock()
  if (!blk) return

  if (!selectedTokenUid.value) {
    // Move empty cursor slot left/right
    selectedCol.value = Math.max(0, selectedCol.value + delta)
    return
  }

  const tokens = parseChordTokens(blk.chords)
  const targetIdx = tokens.findIndex((t) => t.uid === selectedTokenUid.value)
  if (targetIdx === -1) return

  const target = tokens[targetIdx]
  const nextCol = Math.max(0, target.col + delta)
  target.col = nextCol
  updateBlockTokens(selectedBlockIdx.value, tokens, nextCol, target.text)
}

function applyQuickSymbolVisual(sym) {
  const blk = getSelectedBlock()
  if (!blk) return

  const tokens = parseChordTokens(blk.chords)

  if (selectedTokenUid.value) {
    const idx = tokens.findIndex((t) => t.uid === selectedTokenUid.value)
    if (idx !== -1) {
      const current = tokens[idx]
      let nextText = current.text

      if (sym === '/') {
        if (!nextText.includes('/')) {
          nextText = nextText + '/'
        }
      } else if (sym === 'm') {
        // Toggle minor quality before any slash
        const [rootPart, bassPart] = nextText.split('/')
        const nextRoot = rootPart.endsWith('m') ? rootPart.slice(0, -1) : rootPart + 'm'
        nextText = bassPart !== undefined ? `${nextRoot}/${bassPart}` : nextRoot
      } else if (sym === 'dim') {
        const [rootPart, bassPart] = nextText.split('/')
        const nextRoot = rootPart.endsWith('dim') ? rootPart.slice(0, -3) : rootPart + 'dim'
        nextText = bassPart !== undefined ? `${nextRoot}/${bassPart}` : nextRoot
      } else if (sym === 'b') {
        // Prefix 'b' to bass if after slash, or toggle 'b' on root
        if (nextText.endsWith('/')) {
          nextText = nextText + 'b'
        } else if (nextText.startsWith('b')) {
          nextText = nextText.slice(1)
        } else {
          nextText = 'b' + nextText
        }
      } else if (nextText.endsWith('/') || nextText.endsWith('/b')) {
        // Complete slash bass note (e.g., 5/ + 7 -> 5/7)
        nextText = nextText + sym
      } else if (sym === '7' && nextText.length >= 1 && !nextText.includes('/')) {
        // Allow tapping 7 when editing root vs replacing: if tapping primary 7, replace; if modifier 7, append
        nextText = sym
      } else {
        // Direct 1-tap replacement of the bass number (e.g., 4 -> #4 or 1 -> 5)
        nextText = sym
      }

      tokens[idx].text = nextText
      updateBlockTokens(selectedBlockIdx.value, tokens, current.col, nextText)
      return
    }
  }

  // Empty slot selected: insert new bass chord at selectedCol
  if (sym === '/' || sym === 'm' || sym === 'dim') return
  const newToken = { uid: 'new', text: sym, col: selectedCol.value }
  tokens.push(newToken)
  updateBlockTokens(selectedBlockIdx.value, tokens, selectedCol.value, sym)
}

function applyModifierVisual(mod) {
  const blk = getSelectedBlock()
  if (!blk || !selectedTokenUid.value) return
  const tokens = parseChordTokens(blk.chords)
  const idx = tokens.findIndex((t) => t.uid === selectedTokenUid.value)
  if (idx === -1) return

  const current = tokens[idx]
  const [rootPart, bassPart] = current.text.split('/')
  let nextText = current.text

  if (mod === '.') {
    // Toggle trailing octave dot on bass part if slash chord, else on root part
    if (bassPart !== undefined && bassPart.length > 0) {
      const nextBass = bassPart.endsWith('.') ? bassPart.slice(0, -1) : bassPart + '.'
      nextText = `${rootPart}/${nextBass}`
    } else {
      const nextRoot = rootPart.endsWith('.') ? rootPart.slice(0, -1) : rootPart + '.'
      nextText = bassPart !== undefined ? `${nextRoot}/${bassPart}` : nextRoot
    }
  } else if (mod === '7') {
    const nextRoot = rootPart.endsWith('7') && rootPart.length > 1 ? rootPart.slice(0, -1) : rootPart + '7'
    nextText = bassPart !== undefined ? `${nextRoot}/${bassPart}` : nextRoot
  } else {
    applyQuickSymbolVisual(mod)
    return
  }

  tokens[idx].text = nextText
  updateBlockTokens(selectedBlockIdx.value, tokens, current.col, nextText)
}

function autoAlignVisualBlocks() {
  blocks.value = blocks.value.map((b) => {
    if (b.type === 'pair' && b.chords && b.chords.trim()) {
      return { ...b, chords: autoAlignChordsToLyric(b.chords, b.lyrics) }
    }
    return b
  })
  selectedTokenUid.value = null
  syncBlocksToRaw()
}

function applyCustomToken() {
  const blk = getSelectedBlock()
  if (!blk) return
  const clean = customTokenInput.value.trim()
  const tokens = parseChordTokens(blk.chords)

  if (selectedTokenUid.value) {
    const idx = tokens.findIndex((t) => t.uid === selectedTokenUid.value)
    if (idx !== -1) {
      if (!clean) {
        tokens.splice(idx, 1)
        updateBlockTokens(selectedBlockIdx.value, tokens)
      } else {
        tokens[idx].text = clean
        updateBlockTokens(selectedBlockIdx.value, tokens, tokens[idx].col, clean)
      }
      return
    }
  }

  if (clean) {
    tokens.push({ uid: 'new', text: clean, col: selectedCol.value })
    updateBlockTokens(selectedBlockIdx.value, tokens, selectedCol.value, clean)
  }
}

function deleteSelectedToken() {
  const blk = getSelectedBlock()
  if (!blk || !selectedTokenUid.value) return
  const tokens = parseChordTokens(blk.chords)
  const idx = tokens.findIndex((t) => t.uid === selectedTokenUid.value)
  if (idx === -1) return
  const col = tokens[idx].col
  tokens.splice(idx, 1)
  updateBlockTokens(selectedBlockIdx.value, tokens)
  selectedCol.value = col
}

// Raw text editor quick insertion at caret
function insertInTextarea(text) {
  const el = textareaRef.value
  if (!el) {
    rawContent.value += text
    return
  }
  const start = el.selectionStart ?? rawContent.value.length
  const end = el.selectionEnd ?? rawContent.value.length
  rawContent.value = rawContent.value.slice(0, start) + text + rawContent.value.slice(end)
  nextTick(() => {
    el.focus()
    const pos = start + text.length
    el.setSelectionRange(pos, pos)
  })
}

function backspaceInTextarea() {
  const el = textareaRef.value
  if (!el) return
  const start = el.selectionStart ?? rawContent.value.length
  const end = el.selectionEnd ?? rawContent.value.length
  if (start !== end) {
    rawContent.value = rawContent.value.slice(0, start) + rawContent.value.slice(end)
    nextTick(() => {
      el.focus()
      el.setSelectionRange(start, start)
    })
  } else if (start > 0) {
    rawContent.value = rawContent.value.slice(0, start - 1) + rawContent.value.slice(start)
    nextTick(() => {
      el.focus()
      el.setSelectionRange(start - 1, start - 1)
    })
  }
}

function addVisualLine(type = 'pair') {
  const uid = `blk-new-${Date.now()}`
  if (type === 'section') {
    blocks.value.push({ id: `${uid}-sp`, type: 'spacer' })
    blocks.value.push({ id: uid, type: 'section', text: 'Reff:' })
    blocks.value.push({ id: `${uid}-p`, type: 'pair', chords: '1', lyrics: 'Lirik reff baru...' })
    selectedBlockIdx.value = blocks.value.length - 1
    editingLyricBlockIdx.value = blocks.value.length - 1
  } else {
    blocks.value.push({ id: uid, type: 'pair', chords: '', lyrics: 'Baris lirik baru...' })
    selectedBlockIdx.value = blocks.value.length - 1
    editingLyricBlockIdx.value = blocks.value.length - 1
  }
  selectedTokenUid.value = null
  selectedCol.value = 0
  syncBlocksToRaw()
}

function removeBlock(bIdx) {
  blocks.value.splice(bIdx, 1)
  if (selectedBlockIdx.value >= blocks.value.length) {
    selectedBlockIdx.value = blocks.value.length - 1
  }
  selectedTokenUid.value = null
  editingLyricBlockIdx.value = -1
  syncBlocksToRaw()
}

function handleSave() {
  const finalContent = editMode.value === 'visual' ? serializeSongBlocks(blocks.value) : rawContent.value
  const parsedBpm = Number(bpm.value)
  emit('save', {
    ...props.song,
    number: number.value.trim() || '0',
    title: title.value.trim() || 'Tanpa Judul',
    key: keySignature.value,
    timeSignature: timeSignature.value,
    bpm: parsedBpm >= 40 && parsedBpm <= 220 ? parsedBpm : '',
    notes: notes.value.trim(),
    content: finalContent,
    updatedAt: new Date().toISOString(),
  })
}
</script>

<template>
  <div class="space-y-4 pb-36 sm:pb-28">
    <!-- Top Editor Action Bar -->
    <div
      class="rounded-2xl border p-3.5 sm:p-4 space-y-3.5 transition-colors"
      :class="
        isStageMode
          ? 'bg-slate-900 border-slate-800'
          : 'bg-white border-slate-200 shadow-sm'
      "
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold"
            :class="
              isStageMode
                ? 'bg-amber-400/15 text-amber-300 border border-amber-400/25'
                : 'bg-sky-50 text-sky-700 border border-sky-200'
            "
          >
            <Pencil class="w-3.5 h-3.5" />
            Mode Edit
          </span>
          <!-- Visual vs Raw Text Switcher -->
          <div
            class="inline-flex p-0.5 rounded-lg border text-xs font-semibold"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-800'
                : 'bg-slate-100 border-slate-200'
            "
          >
            <button
              type="button"
              id="btn-editor-visual"
              @click="switchTab('visual')"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-all cursor-pointer"
              :class="
                editMode === 'visual'
                  ? isStageMode
                    ? 'bg-slate-800 text-sky-300 shadow-xs'
                    : 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-300'
              "
            >
              <SlidersHorizontal class="w-3.5 h-3.5" />
              Visual
            </button>
            <button
              type="button"
              id="btn-editor-text"
              @click="switchTab('text')"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-all cursor-pointer"
              :class="
                editMode === 'text'
                  ? isStageMode
                    ? 'bg-slate-800 text-sky-300 shadow-xs'
                    : 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-300'
              "
            >
              <Type class="w-3.5 h-3.5" />
              Teks
            </button>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            id="btn-editor-cancel"
            @click="emit('cancel')"
            class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer"
            :class="
              isStageMode
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-slate-300 text-slate-600 hover:bg-slate-50'
            "
          >
            <X class="w-3.5 h-3.5" />
            Batal
          </button>
          <button
            type="button"
            id="btn-editor-save"
            @click="handleSave"
            class="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Check class="w-3.5 h-3.5" />
            Simpan
          </button>
        </div>
      </div>

      <!-- Compact Metadata Fields -->
      <div class="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
        <div class="col-span-1 sm:col-span-2">
          <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-65 mb-1"
            >No. Lagu</label
          >
          <input
            v-model="number"
            type="text"
            inputmode="numeric"
            placeholder="520"
            class="w-full rounded-lg border px-2.5 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-700 text-white'
                : 'bg-slate-50 border-slate-300 text-slate-900'
            "
          />
        </div>
        <div class="col-span-1 sm:col-span-2">
          <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-65 mb-1"
            >Do =</label
          >
          <select
            v-model="keySignature"
            class="w-full rounded-lg border px-2 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-700 text-white'
                : 'bg-slate-50 border-slate-300 text-slate-900'
            "
          >
            <option v-for="k in KEYS" :key="k" :value="k">{{ k }}</option>
          </select>
        </div>
        <div class="col-span-2 sm:col-span-6">
          <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-65 mb-1"
            >Judul Lagu</label
          >
          <input
            v-model="title"
            type="text"
            placeholder="Judul Lagu Sion"
            class="w-full rounded-lg border px-2.5 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-700 text-white'
                : 'bg-slate-50 border-slate-300 text-slate-900'
            "
          />
        </div>
        <div class="col-span-2 sm:col-span-2">
          <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-65 mb-1"
            >Birama</label
          >
          <select
            v-model="timeSignature"
            class="w-full rounded-lg border px-2 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-700 text-white'
                : 'bg-slate-50 border-slate-300 text-slate-900'
            "
          >
            <option v-for="ts in TIME_SIGNATURES" :key="ts" :value="ts">{{ ts }}</option>
          </select>
        </div>
        <div class="col-span-1 sm:col-span-3">
          <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-65 mb-1"
            >BPM</label
          >
          <input
            v-model="bpm"
            type="number"
            min="40"
            max="220"
            inputmode="numeric"
            placeholder="84"
            class="w-full rounded-lg border px-2.5 py-1.5 font-chord text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-700 text-amber-300'
                : 'bg-slate-50 border-slate-300 text-slate-900'
            "
          />
        </div>
        <div class="col-span-1 sm:col-span-9">
          <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-65 mb-1"
            >Catatan Cue Bass</label
          >
          <input
            v-model="notes"
            type="text"
            placeholder="Mis. Intro 1-4-5-1 · Masuk setelah bait 1 · Ending rit."
            class="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-700 text-slate-200 placeholder:text-slate-600'
                : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
            "
          />
        </div>
      </div>
    </div>

    <!-- VISUAL INTERACTIVE MOBILE EDITOR -->
    <div v-if="editMode === 'visual'" class="space-y-3">
      <!-- Hint banner -->
      <div
        class="flex items-start gap-2 px-3 py-2 rounded-xl text-xs border"
        :class="
          isStageMode
            ? 'bg-sky-950/40 border-sky-800/60 text-sky-200'
            : 'bg-sky-50/90 border-sky-200/80 text-sky-900'
        "
      >
        <Sparkles class="w-4 h-4 shrink-0 mt-0.5 text-sky-500" />
        <p>
          <strong>Ketuk angka bass</strong> untuk menggeser (<span class="font-chord">← →</span>) atau mengganti chord, atau
          <strong>ketuk area kosong tepat di atas suku kata</strong> untuk menyisipkan angka bass baru.
        </p>
      </div>

      <!-- Editable Blocks -->
      <div class="space-y-2.5">
        <template v-for="(block, bIdx) in blocks" :key="block.id">
          <!-- Spacer indicator -->
          <div
            v-if="block.type === 'spacer'"
            class="flex items-center justify-between px-2 py-0.5 text-[11px] opacity-50"
          >
            <span class="border-t border-dashed border-current flex-1 mr-2"></span>
            <span>Jarak Bait</span>
            <button
              type="button"
              @click="removeBlock(bIdx)"
              class="ml-2 hover:text-rose-500 cursor-pointer"
              title="Hapus jarak"
            >
              <X class="w-3 h-3" />
            </button>
          </div>

          <!-- Section Header Block -->
          <div
            v-else-if="block.type === 'section'"
            class="flex items-center gap-2 rounded-xl border px-3 py-2"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-800'
                : 'bg-white border-slate-200'
            "
          >
            <span class="text-[11px] font-bold uppercase opacity-60 shrink-0">Bagian:</span>
            <input
              v-model="block.text"
              @input="syncBlocksToRaw"
              type="text"
              class="flex-1 min-w-0 bg-transparent text-sm font-bold focus:outline-none"
              :class="isStageMode ? 'text-sky-300' : 'text-slate-800'"
            />
            <button
              type="button"
              @click="removeBlock(bIdx)"
              class="p-1 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
              title="Hapus bagian"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>

          <!-- Interactive Paired Chord + Lyric Block -->
          <div
            v-else-if="block.type === 'pair' || block.type === 'chordOnly'"
            class="rounded-xl border transition-all overflow-hidden"
            :class="[
              selectedBlockIdx === bIdx
                ? isStageMode
                  ? 'bg-slate-900 border-sky-500/70 ring-1 ring-sky-500/30'
                  : 'bg-white border-sky-500 ring-1 ring-sky-500/20 shadow-sm'
                : isStageMode
                  ? 'bg-slate-900/75 border-slate-800'
                  : 'bg-white border-slate-200/90',
            ]"
          >
            <!-- Line toolbar -->
            <div
              class="flex items-center justify-between px-3 py-1.5 border-b text-[11px]"
              :class="
                isStageMode
                  ? 'border-slate-800/90 bg-slate-950/40 text-slate-400'
                  : 'border-slate-100 bg-slate-50/70 text-slate-500'
              "
            >
              <span class="font-medium">
                Baris {{ bIdx + 1 }}
                <span v-if="selectedBlockIdx === bIdx" class="text-sky-500 font-bold ml-1">
                  · Aktif (Kol {{ selectedCol + 1 }})
                </span>
              </span>
              <div class="flex items-center gap-1.5">
                <button
                  v-if="block.type === 'pair'"
                  type="button"
                  @click="editingLyricBlockIdx = editingLyricBlockIdx === bIdx ? -1 : bIdx"
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold transition-colors cursor-pointer"
                  :class="
                    editingLyricBlockIdx === bIdx
                      ? 'bg-sky-600 text-white'
                      : isStageMode
                        ? 'hover:bg-slate-800 text-slate-300'
                        : 'hover:bg-slate-200/70 text-slate-600'
                  "
                >
                  <Pencil class="w-3 h-3" />
                  Lirik
                </button>
                <button
                  type="button"
                  @click="removeBlock(bIdx)"
                  class="p-1 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                  title="Hapus baris"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <!-- Inline Lyric Input (toggled when editing lyrics of this line) -->
            <div
              v-if="editingLyricBlockIdx === bIdx && block.type === 'pair'"
              class="px-3 py-2 border-b"
              :class="isStageMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-100 bg-sky-50/40'"
            >
              <input
                v-model="block.lyrics"
                @input="syncBlocksToRaw"
                type="text"
                placeholder="Ketik lirik baris ini..."
                class="w-full rounded-lg border px-2.5 py-1.5 text-sm font-chord focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                :class="
                  isStageMode
                    ? 'bg-slate-900 border-slate-700 text-slate-100'
                    : 'bg-white border-slate-300 text-slate-900'
                "
              />
            </div>

            <!-- Interactive Aligned Chord + Lyric Grid Track -->
            <div class="overflow-x-auto thin-scroll px-3 py-3">
              <div
                class="relative select-none"
                :style="{ width: `${getBlockColumns(block) * CELL_PX}px` }"
              >
                <!-- TOP ROW: Clickable Chord Placement Slots + Chord Chips -->
                <div class="relative h-9 flex items-center">
                  <!-- Background clickable column slots -->
                  <button
                    v-for="colIdx in getBlockColumns(block)"
                    :key="`slot-${bIdx}-${colIdx - 1}`"
                    type="button"
                    @click="selectSlot(bIdx, colIdx - 1)"
                    class="h-8 shrink-0 flex items-center justify-center rounded-sm transition-colors cursor-pointer"
                    :style="{ width: `${CELL_PX}px` }"
                    :class="
                      selectedBlockIdx === bIdx && selectedCol === colIdx - 1 && !selectedTokenUid
                        ? isStageMode
                          ? 'bg-sky-500/30 ring-1 ring-sky-400'
                          : 'bg-sky-100 ring-1 ring-sky-500'
                        : isStageMode
                          ? 'hover:bg-slate-800/80'
                          : 'hover:bg-slate-100'
                    "
                    :title="`Kolom ${colIdx}`"
                  >
                    <span
                      v-if="
                        selectedBlockIdx === bIdx &&
                        selectedCol === colIdx - 1 &&
                        !selectedTokenUid
                      "
                      class="text-[11px] font-bold text-sky-500"
                      >+</span
                    >
                    <span
                      v-else-if="(colIdx - 1) % 4 === 0"
                      class="w-0.5 h-1 rounded-full opacity-20 bg-current"
                    ></span>
                  </button>

                  <!-- Positioned Interactive Chord Chips -->
                  <button
                    v-for="tok in getBlockTokens(block)"
                    :key="tok.uid"
                    type="button"
                    @click.stop="selectToken(bIdx, tok)"
                    class="absolute top-0.5 h-8 px-1.5 min-w-[22px] rounded-md font-chord text-xs font-extrabold flex items-center justify-center shadow-xs transition-transform cursor-pointer z-10 whitespace-nowrap"
                    :style="{ left: `${tok.col * CELL_PX}px` }"
                    :class="
                      selectedBlockIdx === bIdx && selectedTokenUid === tok.uid
                        ? isStageMode
                          ? 'bg-amber-400 text-slate-950 ring-2 ring-white scale-105 z-20'
                          : 'bg-sky-600 text-white ring-2 ring-sky-300 scale-105 z-20'
                        : isStageMode
                          ? 'bg-slate-800 text-amber-300 border border-amber-400/40 hover:bg-slate-700'
                          : 'bg-sky-50 text-sky-800 border border-sky-300 hover:bg-sky-100'
                    "
                  >
                    <span>{{ tok.text }}</span>
                    <span
                      v-if="notationMode === 'huruf'"
                      class="ml-1 text-[10px] font-semibold opacity-75"
                    >
                      ({{ convertNumberChordToken(tok.text, keySignature) }})
                    </span>
                  </button>
                </div>

                <!-- BOTTOM ROW: Monospace Lyric Characters (Exact CELL_PX alignment) -->
                <div v-if="block.type === 'pair'" class="flex items-center mt-0.5">
                  <span
                    v-for="(ch, charIdx) in (block.lyrics || '').split('')"
                    :key="`ch-${bIdx}-${charIdx}`"
                    @click="selectSlot(bIdx, charIdx)"
                    class="inline-flex items-center justify-center font-chord text-[14px] leading-6 shrink-0 cursor-pointer rounded-xs"
                    :style="{ width: `${CELL_PX}px` }"
                    :class="[
                      selectedBlockIdx === bIdx && selectedCol === charIdx
                        ? isStageMode
                          ? 'bg-sky-500/20 text-sky-200 font-semibold'
                          : 'bg-sky-100/90 text-sky-900 font-semibold'
                        : isStageMode
                          ? 'text-slate-200'
                          : 'text-slate-800',
                    ]"
                  >{{ ch === ' ' ? '\u00A0' : ch }}</span>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- Add Line / Reff Controls -->
      <div class="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          @click="addVisualLine('pair')"
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
          :class="
            isStageMode
              ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
          "
        >
          <Plus class="w-3.5 h-3.5 text-sky-500" />
          Tambah Baris
        </button>
        <button
          type="button"
          @click="addVisualLine('section')"
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
          :class="
            isStageMode
              ? 'bg-slate-900 border-slate-700 text-sky-300 hover:bg-slate-800'
              : 'bg-white border-slate-300 text-sky-700 hover:bg-sky-50'
          "
        >
          <Plus class="w-3.5 h-3.5" />
          Tambah Reff
        </button>
        <button
          type="button"
          @click="autoAlignVisualBlocks"
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 transition-colors cursor-pointer"
          title="Sebar spasi angka bass secara otomatis di atas lirik"
        >
          <Sparkles class="w-3.5 h-3.5" />
          Auto-Rapikan
        </button>

        <div class="ml-auto">
          <button
            v-if="!showConfirmDelete"
            type="button"
            @click="showConfirmDelete = true"
            class="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <Trash2 class="w-3.5 h-3.5" />
            Hapus Lagu
          </button>
          <div v-else class="flex items-center gap-1.5">
            <button
              type="button"
              @click="emit('delete', song.id)"
              class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
            >
              Ya, Hapus
            </button>
            <button
              type="button"
              @click="showConfirmDelete = false"
              class="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-400/40 cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- RAW MONOSPACE TEXT EDITOR -->
    <div v-else class="space-y-3">
      <div
        class="rounded-2xl border overflow-hidden"
        :class="
          isStageMode
            ? 'bg-slate-900 border-slate-800'
            : 'bg-white border-slate-200 shadow-sm'
        "
      >
        <div
          class="px-3.5 py-2 border-b text-xs flex items-center justify-between"
          :class="
            isStageMode
              ? 'border-slate-800 text-slate-400 bg-slate-950/50'
              : 'border-slate-100 text-slate-500 bg-slate-50'
          "
        >
          <span>Editor Teks Monospace (baris angka di atas baris lirik)</span>
          <span class="font-chord text-[11px] opacity-75">Do = {{ keySignature }}</span>
        </div>
        <textarea
          ref="textareaRef"
          v-model="rawContent"
          rows="14"
          wrap="off"
          spellcheck="false"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          placeholder="1        4        5        1&#10;Tulis lirik di bawah baris angka bass..."
          class="w-full p-3.5 font-chord text-sm leading-relaxed focus:outline-none overflow-x-auto thin-scroll resize-y"
          :class="
            isStageMode
              ? 'bg-slate-950 text-slate-100 placeholder:text-slate-600'
              : 'bg-white text-slate-900 placeholder:text-slate-400'
          "
        ></textarea>
      </div>
    </div>

    <!-- STICKY QUICK BASS TOOLBAR (Always thumb-reachable on mobile!) -->
    <div
      class="fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md transition-colors"
      :class="
        isStageMode
          ? 'bg-slate-950/95 border-slate-800 shadow-[0_-8px_24px_rgba(0,0,0,0.45)]'
          : 'bg-white/95 border-slate-200 shadow-[0_-8px_24px_rgba(15,23,42,0.08)]'
      "
    >
      <div class="max-w-4xl mx-auto px-3 py-2.5 space-y-2">
        <!-- Row 1 (Visual Mode): Selected Chord Nudge + Custom Input + Delete -->
        <div v-if="editMode === 'visual'" class="flex items-center gap-1.5 flex-wrap">
          <div class="flex items-center gap-1">
            <button
              type="button"
              id="btn-nudge-left"
              @click="nudgeSelected(-1)"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer active:scale-95"
              :class="
                isStageMode
                  ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
              "
              title="Geser 1 karakter ke kiri"
            >
              <ArrowLeft class="w-3.5 h-3.5" />
              <span class="hidden xs:inline">Kiri</span>
            </button>
            <button
              type="button"
              id="btn-nudge-right"
              @click="nudgeSelected(1)"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer active:scale-95"
              :class="
                isStageMode
                  ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
              "
              title="Geser 1 karakter ke kanan"
            >
              <span class="hidden xs:inline">Kanan</span>
              <ArrowRight class="w-3.5 h-3.5" />
            </button>
          </div>

          <!-- Active chord badge / custom input -->
          <form @submit.prevent="applyCustomToken" class="flex items-center gap-1 flex-1 min-w-[120px]">
            <input
              v-model="customTokenInput"
              type="text"
              placeholder="Ketik chord (mis. 5/7)"
              class="w-full min-w-0 rounded-lg border px-2 py-1.5 font-chord text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700 text-amber-300 placeholder:text-slate-500'
                  : 'bg-slate-50 border-slate-300 text-sky-800 placeholder:text-slate-400'
              "
            />
            <button
              type="submit"
              class="px-2 py-1.5 rounded-lg text-xs font-bold bg-sky-600 text-white hover:bg-sky-700 shrink-0 cursor-pointer"
              title="Terapkan chord"
            >
              OK
            </button>
          </form>

          <!-- Modifiers + Delete -->
          <div class="flex items-center gap-1">
            <button
              v-for="mod in MODIFIER_CHORDS"
              :key="mod"
              type="button"
              @click="applyModifierVisual(mod)"
              class="px-2 py-1.5 rounded-lg font-chord text-xs font-bold border transition-colors cursor-pointer active:scale-95"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700 text-sky-300 hover:bg-slate-800'
                  : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
              "
            >
              {{ mod }}
            </button>
            <button
              v-if="activeToken"
              type="button"
              id="btn-delete-token"
              @click="deleteSelectedToken"
              class="p-1.5 rounded-lg text-rose-500 border border-rose-500/30 hover:bg-rose-500/10 cursor-pointer"
              title="Hapus chord terpilih"
            >
              <Trash2 class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- Row 1 (Text Mode): Extra text-mode helpers -->
        <div v-else class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              @click="insertInTextarea('m')"
              class="h-8 px-2.5 rounded-lg font-chord text-xs font-bold border cursor-pointer active:scale-95"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700 text-sky-300 hover:bg-slate-800'
                  : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
              "
            >
              m
            </button>
            <button
              type="button"
              @click="insertInTextarea('   ')"
              class="h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer active:scale-95"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
              "
            >
              Spasi
            </button>
            <button
              type="button"
              @click="insertInTextarea('\n')"
              class="h-8 px-2.5 rounded-lg border inline-flex items-center gap-1 text-xs font-semibold cursor-pointer active:scale-95"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
              "
              title="Baris Baru"
            >
              <CornerDownLeft class="w-3.5 h-3.5" />
              <span>Enter</span>
            </button>
          </div>
          <button
            type="button"
            @click="backspaceInTextarea"
            class="h-8 px-3 rounded-lg text-xs font-bold border text-rose-500 cursor-pointer active:scale-95"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                : 'bg-rose-50 border-rose-200 hover:bg-rose-100'
            "
          >
            ⌫ Hapus
          </button>
        </div>

        <!-- Row 2: Quick Bass Number Buttons (1, 2, 3, 4, #4, 5, 6, 7, /) — fits 100% on 360px mobile -->
        <div class="grid grid-cols-9 gap-1">
          <button
            v-for="sym in PRIMARY_QUICK_CHORDS"
            :key="sym"
            type="button"
            @click="editMode === 'visual' ? applyQuickSymbolVisual(sym) : insertInTextarea(sym)"
            class="h-10 w-full rounded-xl font-chord text-xs sm:text-sm font-extrabold border transition-all cursor-pointer active:scale-95 flex items-center justify-center"
            :class="
              sym === '/' || sym === '#4'
                ? isStageMode
                  ? 'bg-sky-950/80 border-sky-700/70 text-sky-300 hover:bg-sky-900'
                  : 'bg-sky-50 border-sky-300 text-sky-800 hover:bg-sky-100'
                : isStageMode
                  ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                  : 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
            "
          >
            {{ sym }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
