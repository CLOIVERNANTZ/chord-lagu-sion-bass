<script setup>
import { ref, computed } from 'vue'
import { X, Plus, Eye, Sparkles, Wand2, ClipboardPaste, ListPlus, Trash2 } from 'lucide-vue-next'
import {
  KEYS,
  TIME_SIGNATURES,
  autoAlignChordsToLyric,
  parseQuickPasteSong,
  parseSongContent,
  serializeSongBlocks,
} from '../utils/chordConverter'
import ChordSheetViewer from './ChordSheetViewer.vue'

const props = defineProps({
  isStageMode: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'create'])

const activeTab = ref('rows') // 'rows' | 'paste' | 'preview'
const number = ref('')
const title = ref('')
const keySignature = ref('D')
const timeSignature = ref('4/4')
const bpm = ref('')
const notes = ref('')
const addToRundown = ref(true)
const errorMsg = ref('')
const pasteFeedback = ref('')
const quickPasteText = ref('')

// Guided vertical line-by-line builder (default 2 clean starter lines)
const rows = ref([
  { id: 'r1', type: 'pair', chords: '1   4   5   1', lyrics: '' },
  { id: 'r2', type: 'pair', chords: '', lyrics: '' },
])
const activeRowIdx = ref(0)

const QUICK_SYMS = ['1', '2', '3', '4', '#4', '5', '6', '7', '/']

const compiledContent = computed(() => {
  const blocks = rows.value
    .filter((r) => r.type === 'section' || r.chords.trim() || r.lyrics.trim())
    .map((r) => {
      if (r.type === 'section') {
        return { id: r.id, type: 'section', text: r.lyrics.trim() || 'Reff:' }
      }
      return {
        id: r.id,
        type: 'pair',
        chords: autoAlignChordsToLyric(r.chords, r.lyrics),
        lyrics: r.lyrics.trimEnd(),
      }
    })
  return serializeSongBlocks(blocks)
})

function appendChordToActiveRow(sym) {
  const idx = activeRowIdx.value
  const row = rows.value[idx]
  if (!row || row.type !== 'pair') return

  const cur = row.chords || ''
  if (sym === '.') {
    // Toggle trailing dot on last chord token (e.g. 7 -> 7.)
    const trimmed = cur.trimEnd()
    if (!trimmed) return
    row.chords = trimmed.endsWith('.') ? trimmed.slice(0, -1) : trimmed + '.'
  } else if (sym === '/') {
    const trimmed = cur.trimEnd()
    if (!trimmed || trimmed.endsWith('/')) return
    row.chords = trimmed + '/'
  } else if (sym === 'm') {
    const trimmed = cur.trimEnd()
    if (!trimmed) return
    row.chords = trimmed.endsWith('m') ? trimmed.slice(0, -1) : trimmed + 'm'
  } else if (cur.trimEnd().endsWith('/')) {
    row.chords = cur.trimEnd() + sym + ' '
  } else {
    const needsSpace = cur.length > 0 && !cur.endsWith(' ')
    row.chords = cur + (needsSpace ? ' ' : '') + sym
  }
}

function backspaceActiveChord() {
  const row = rows.value[activeRowIdx.value]
  if (!row || row.type !== 'pair') return
  const parts = row.chords.trim().split(/\s+/).filter(Boolean)
  parts.pop()
  row.chords = parts.join(' ')
}

function addRow(type = 'pair') {
  const id = `r-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
  if (type === 'section') {
    rows.value.push({ id: `${id}-sec`, type: 'section', chords: '', lyrics: 'Reff:' })
    rows.value.push({ id: `${id}-pair`, type: 'pair', chords: '', lyrics: '' })
    activeRowIdx.value = rows.value.length - 1
  } else {
    rows.value.push({ id, type: 'pair', chords: '', lyrics: '' })
    activeRowIdx.value = rows.value.length - 1
  }
}

function removeRow(idx) {
  if (rows.value.length <= 1) return
  rows.value.splice(idx, 1)
  if (activeRowIdx.value >= rows.value.length) {
    activeRowIdx.value = rows.value.length - 1
  }
}

function autoAlignAllRows() {
  rows.value = rows.value.map((r) => {
    if (r.type === 'pair' && r.chords.trim()) {
      return { ...r, chords: autoAlignChordsToLyric(r.chords, r.lyrics) }
    }
    return r
  })
}

function handleSmartPaste() {
  if (!quickPasteText.value.trim()) {
    errorMsg.value = 'Tempel teks lagu terlebih dahulu di kotak di bawah.'
    return
  }
  errorMsg.value = ''
  const parsed = parseQuickPasteSong(quickPasteText.value)
  if (parsed.number) number.value = parsed.number
  if (parsed.title) title.value = parsed.title
  if (parsed.key) keySignature.value = parsed.key
  if (parsed.timeSignature) timeSignature.value = parsed.timeSignature

  const blocks = parseSongContent(parsed.content)
  const builtRows = blocks
    .filter((b) => b.type !== 'spacer')
    .map((b, i) => {
      if (b.type === 'section') {
        return { id: `p-sec-${i}`, type: 'section', chords: '', lyrics: b.text }
      }
      if (b.type === 'chordOnly') {
        return { id: `p-co-${i}`, type: 'pair', chords: b.chords, lyrics: '' }
      }
      return { id: `p-pr-${i}`, type: 'pair', chords: b.chords || '', lyrics: b.lyrics || '' }
    })

  if (builtRows.length > 0) {
    rows.value = builtRows
    activeRowIdx.value = 0
  }
  pasteFeedback.value = `Terdeteksi: No. ${number.value || '?'} · Do=${keySignature.value} · ${builtRows.length} baris dirapikan!`
  activeTab.value = 'rows'
}

function submitSong() {
  if (!number.value.trim()) {
    errorMsg.value = 'Mohon isi Nomor Lagu Sion terlebih dahulu.'
    return
  }
  if (!title.value.trim()) {
    errorMsg.value = 'Mohon isi Judul Lagu terlebih dahulu.'
    return
  }
  const finalContent = compiledContent.value.trim()
  if (!finalContent) {
    errorMsg.value = 'Mohon isi minimal 1 baris lirik atau angka bass.'
    return
  }

  const parsedBpm = Number(bpm.value)
  emit('create', {
    song: {
      id: `ls-${number.value.trim()}-${Date.now()}`,
      number: number.value.trim(),
      title: title.value.trim(),
      key: keySignature.value,
      timeSignature: timeSignature.value,
      bpm: parsedBpm >= 40 && parsedBpm <= 220 ? parsedBpm : '',
      notes: notes.value.trim(),
      content: finalContent,
      updatedAt: new Date().toISOString(),
    },
    addToRundown: addToRundown.value,
  })
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
    @click.self="emit('close')"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tambah Lagu Sion Baru"
      class="w-full sm:max-w-2xl max-h-[94dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden shadow-2xl"
      :class="
        isStageMode
          ? 'bg-slate-900 border-slate-800 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      "
    >
      <!-- Header -->
      <div
        class="flex items-center justify-between px-4 py-3 border-b shrink-0"
        :class="isStageMode ? 'border-slate-800' : 'border-slate-200'"
      >
        <div class="flex items-center gap-2">
          <div
            class="w-8 h-8 rounded-xl flex items-center justify-center"
            :class="isStageMode ? 'bg-sky-500/20 text-sky-400' : 'bg-sky-50 text-sky-700'"
          >
            <Plus class="w-4 h-4" />
          </div>
          <div>
            <h2 class="text-sm font-bold leading-tight">Buat / Tambah Lagu Baru</h2>
            <p class="text-[11px] opacity-65">Pilih mode Baris (mudah di HP) atau Tempel dari WA</p>
          </div>
        </div>
        <button
          type="button"
          @click="emit('close')"
          class="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
          aria-label="Tutup"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Mode Tabs (Baris | Tempel WA | Pratinjau) -->
      <div
        class="px-4 py-2 border-b flex items-center gap-1.5 shrink-0"
        :class="isStageMode ? 'border-slate-800 bg-slate-950/50' : 'border-slate-100 bg-slate-50'"
      >
        <button
          id="btn-create-tab-rows"
          type="button"
          @click="activeTab = 'rows'"
          class="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
          :class="
            activeTab === 'rows'
              ? isStageMode
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#1e3a5f] text-white'
              : isStageMode
                ? 'text-slate-400 hover:bg-slate-800'
                : 'text-slate-600 hover:bg-slate-200/70'
          "
        >
          <ListPlus class="w-3.5 h-3.5" />
          <span>Mode Baris</span>
        </button>
        <button
          id="btn-create-tab-paste"
          type="button"
          @click="activeTab = 'paste'"
          class="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
          :class="
            activeTab === 'paste'
              ? isStageMode
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#1e3a5f] text-white'
              : isStageMode
                ? 'text-slate-400 hover:bg-slate-800'
                : 'text-slate-600 hover:bg-slate-200/70'
          "
        >
          <ClipboardPaste class="w-3.5 h-3.5" />
          <span>Tempel WA</span>
        </button>
        <button
          id="btn-create-tab-preview"
          type="button"
          @click="activeTab = 'preview'"
          class="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
          :class="
            activeTab === 'preview'
              ? isStageMode
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#1e3a5f] text-white'
              : isStageMode
                ? 'text-slate-400 hover:bg-slate-800'
                : 'text-slate-600 hover:bg-slate-200/70'
          "
        >
          <Eye class="w-3.5 h-3.5" />
          <span>Pratinjau</span>
        </button>
      </div>

      <!-- Modal Body -->
      <div class="flex-1 overflow-y-auto thin-scroll p-4 space-y-3.5">
        <div
          v-if="errorMsg"
          class="px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 text-rose-500 border border-rose-500/30"
        >
          {{ errorMsg }}
        </div>
        <div
          v-if="pasteFeedback"
          class="px-3 py-2 rounded-xl text-xs font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30"
        >
          {{ pasteFeedback }}
        </div>

        <!-- TAB 2: SMART QUICK PASTE (Tempel dari WA / Catatan) -->
        <div v-if="activeTab === 'paste'" class="space-y-3">
          <div
            class="px-3 py-2.5 rounded-xl text-xs border leading-relaxed"
            :class="
              isStageMode
                ? 'bg-sky-950/40 border-sky-800/60 text-sky-200'
                : 'bg-sky-50 border-sky-200 text-sky-900'
            "
          >
            <strong>Tempel teks mentah dari WhatsApp / Catatan</strong> (misal <code>LS NO 517</code>,
            <code>DO=D</code>, baris angka di atas lirik). Sistem otomatis mendeteksi Nomor, Nada Dasar,
            dan merapikan jarak angkanya!
          </div>

          <textarea
            id="input-quick-paste"
            v-model="quickPasteText"
            rows="10"
            spellcheck="false"
            placeholder="Contoh:&#10;LS NO 517&#10;DO=D&#10;1 7. 1. 4. 3. 2. 5. 1&#10;Dengar ya Tuhan kami berdo. a&#10;6. 7. 3. 2. 5&#10;Penuhi kami dengan rahmat-Mu"
            class="w-full rounded-xl border p-3 font-chord text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-600'
                : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
            "
          ></textarea>

          <button
            id="btn-smart-parse"
            type="button"
            @click="handleSmartPaste"
            class="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs cursor-pointer"
          >
            <Wand2 class="w-4 h-4" />
            <span>Deteksi &amp; Rapikan Otomatis</span>
          </button>
        </div>

        <!-- TAB 1: GUIDED LINE-BY-LINE BUILDER (Vertikal, super mudah di HP!) -->
        <template v-else-if="activeTab === 'rows'">
          <!-- Compact Metadata -->
          <div class="grid grid-cols-12 gap-2">
            <div class="col-span-4 sm:col-span-2">
              <label class="block text-[11px] font-semibold uppercase opacity-65 mb-1">No. *</label>
              <input
                id="input-new-number"
                v-model="number"
                type="text"
                inputmode="numeric"
                placeholder="517"
                class="w-full rounded-xl border px-2.5 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                :class="
                  isStageMode
                    ? 'bg-slate-950 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                "
              />
            </div>
            <div class="col-span-4 sm:col-span-2">
              <label class="block text-[11px] font-semibold uppercase opacity-65 mb-1">Do =</label>
              <select
                id="input-new-key"
                v-model="keySignature"
                class="w-full rounded-xl border px-2 py-2 text-sm font-bold focus:outline-none"
                :class="
                  isStageMode
                    ? 'bg-slate-950 border-slate-700 text-amber-300'
                    : 'bg-slate-50 border-slate-300 text-sky-800'
                "
              >
                <option v-for="k in KEYS" :key="k" :value="k">{{ k }}</option>
              </select>
            </div>
            <div class="col-span-4 sm:col-span-2">
              <label class="block text-[11px] font-semibold uppercase opacity-65 mb-1">Birama</label>
              <select
                id="input-new-time"
                v-model="timeSignature"
                class="w-full rounded-xl border px-2 py-2 text-sm font-bold focus:outline-none"
                :class="
                  isStageMode
                    ? 'bg-slate-950 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                "
              >
                <option v-for="ts in TIME_SIGNATURES" :key="ts" :value="ts">{{ ts }}</option>
              </select>
            </div>
            <div class="col-span-12 sm:col-span-6">
              <label class="block text-[11px] font-semibold uppercase opacity-65 mb-1"
                >Judul Lagu *</label
              >
              <input
                id="input-new-title"
                v-model="title"
                type="text"
                placeholder="Mis. Dengar Ya Tuhan"
                class="w-full rounded-xl border px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                :class="
                  isStageMode
                    ? 'bg-slate-950 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                "
              />
            </div>
            <div class="col-span-4 sm:col-span-3">
              <label class="block text-[11px] font-semibold uppercase opacity-65 mb-1">BPM</label>
              <input
                v-model="bpm"
                type="number"
                min="40"
                max="220"
                inputmode="numeric"
                placeholder="84"
                class="w-full rounded-xl border px-2.5 py-1.5 font-chord text-xs font-bold focus:outline-none"
                :class="
                  isStageMode
                    ? 'bg-slate-950 border-slate-700 text-amber-300'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                "
              />
            </div>
            <div class="col-span-8 sm:col-span-9">
              <label class="block text-[11px] font-semibold uppercase opacity-65 mb-1"
                >Catatan Cue Bass (Opsional)</label
              >
              <input
                v-model="notes"
                type="text"
                placeholder="Mis. Intro 1-4-5-1 · Masuk setelah bait 1 · Ending rit."
                class="w-full rounded-xl border px-2.5 py-1.5 text-xs font-medium focus:outline-none"
                :class="
                  isStageMode
                    ? 'bg-slate-950 border-slate-700 text-slate-200 placeholder:text-slate-600'
                    : 'bg-slate-50 border-slate-300 text-slate-800 placeholder:text-slate-400'
                "
              />
            </div>
          </div>

          <!-- Quick Bass Keypad for active row -->
          <div
            class="rounded-xl border p-2 space-y-1.5 sticky top-0 z-10"
            :class="
              isStageMode
                ? 'bg-slate-950/95 border-slate-800'
                : 'bg-slate-50/95 border-slate-200'
            "
          >
            <div class="flex items-center justify-between text-[11px] px-0.5">
              <span class="font-semibold opacity-70">
                Tombol Cepat Angka Bass (Baris {{ activeRowIdx + 1 }})
              </span>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  @click="appendChordToActiveRow('.')"
                  class="px-2 py-0.5 rounded-md font-chord font-bold border cursor-pointer"
                  :class="
                    isStageMode
                      ? 'bg-slate-800 border-slate-700 text-amber-300'
                      : 'bg-white border-slate-300 text-slate-800'
                  "
                  title="Tambah/hapus titik oktaf (mis. 7.)"
                >
                  . (titik)
                </button>
                <button
                  type="button"
                  @click="appendChordToActiveRow('m')"
                  class="px-2 py-0.5 rounded-md font-chord font-bold border cursor-pointer"
                  :class="
                    isStageMode
                      ? 'bg-slate-800 border-slate-700 text-sky-300'
                      : 'bg-white border-slate-300 text-slate-800'
                  "
                >
                  m
                </button>
                <button
                  type="button"
                  @click="backspaceActiveChord"
                  class="px-2 py-0.5 rounded-md font-bold text-rose-500 border border-rose-500/30 cursor-pointer"
                >
                  ⌫
                </button>
              </div>
            </div>
            <div class="grid grid-cols-9 gap-1">
              <button
                v-for="sym in QUICK_SYMS"
                :key="sym"
                type="button"
                @click="appendChordToActiveRow(sym)"
                class="h-9 w-full rounded-lg font-chord text-xs font-extrabold border cursor-pointer active:scale-95 flex items-center justify-center"
                :class="
                  isStageMode
                    ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                    : 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                "
              >
                {{ sym }}
              </button>
            </div>
          </div>

          <!-- Vertical Stacked Line Cards -->
          <div class="space-y-2">
            <div
              v-for="(row, rIdx) in rows"
              :key="row.id"
              @click="activeRowIdx = rIdx"
              class="rounded-xl border p-2.5 space-y-2 transition-colors"
              :class="
                activeRowIdx === rIdx
                  ? isStageMode
                    ? 'bg-slate-950 border-sky-500/60 ring-1 ring-sky-500/30'
                    : 'bg-sky-50/40 border-sky-400 ring-1 ring-sky-400/20'
                  : isStageMode
                    ? 'bg-slate-950/50 border-slate-800'
                    : 'bg-white border-slate-200'
              "
            >
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold opacity-65">
                  {{ row.type === 'section' ? 'Bagian / Reff' : `Baris ${rIdx + 1}` }}
                </span>
                <button
                  v-if="rows.length > 1"
                  type="button"
                  @click.stop="removeRow(rIdx)"
                  class="p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                  title="Hapus baris"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>

              <template v-if="row.type === 'section'">
                <input
                  v-model="row.lyrics"
                  type="text"
                  placeholder="Reff:"
                  class="w-full rounded-lg border px-2.5 py-1.5 text-xs font-bold"
                  :class="
                    isStageMode
                      ? 'bg-slate-900 border-slate-700 text-sky-300'
                      : 'bg-slate-50 border-slate-300 text-slate-800'
                  "
                />
              </template>
              <template v-else>
                <input
                  v-model="row.chords"
                  @focus="activeRowIdx = rIdx"
                  type="text"
                  placeholder="Angka Bass (mis. 1  7.  1.  4.  5  1)"
                  class="w-full rounded-lg border px-2.5 py-1.5 font-chord text-xs font-extrabold focus:outline-none"
                  :class="
                    isStageMode
                      ? 'bg-slate-900 border-slate-700 text-amber-300 placeholder:text-slate-600'
                      : 'bg-white border-slate-300 text-sky-700 placeholder:text-slate-400'
                  "
                />
                <input
                  v-model="row.lyrics"
                  @focus="activeRowIdx = rIdx"
                  type="text"
                  placeholder="Tulis lirik baris ini..."
                  class="w-full rounded-lg border px-2.5 py-1.5 font-chord text-sm focus:outline-none"
                  :class="
                    isStageMode
                      ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-600'
                      : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                  "
                />
              </template>
            </div>
          </div>

          <!-- Row Helpers -->
          <div class="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              @click="addRow('pair')"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              "
            >
              <Plus class="w-3.5 h-3.5 text-sky-500" />
              Tambah Baris
            </button>
            <button
              type="button"
              @click="addRow('section')"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-700 text-sky-300 hover:bg-slate-800'
                  : 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
              "
            >
              <Plus class="w-3.5 h-3.5" />
              Tambah Reff
            </button>
            <button
              type="button"
              @click="autoAlignAllRows"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 ml-auto cursor-pointer"
            >
              <Sparkles class="w-3.5 h-3.5" />
              Auto-Rapikan
            </button>
          </div>
        </template>

        <!-- TAB 3: LIVE PREVIEW -->
        <div v-else>
          <ChordSheetViewer
            :song="{ content: compiledContent || '1   4   5   1\n(Belum ada lirik)' }"
            :active-key="keySignature"
            notation-mode="angka"
            :font-size="14"
            :smart-wrap="true"
            :is-stage-mode="isStageMode"
          />
        </div>
      </div>

      <!-- Footer -->
      <div
        class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t shrink-0"
        :class="isStageMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'"
      >
        <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input
            v-model="addToRundown"
            type="checkbox"
            class="w-4 h-4 rounded accent-sky-600 cursor-pointer"
          />
          <span>Langsung masuk Rundown</span>
        </label>

        <div class="flex items-center gap-2 ml-auto">
          <button
            type="button"
            @click="emit('close')"
            class="px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            :class="
              isStageMode
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-slate-300 text-slate-600 hover:bg-white'
            "
          >
            Batal
          </button>
          <button
            id="btn-submit-new-song"
            type="button"
            @click="submitSong"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs cursor-pointer"
          >
            <Plus class="w-4 h-4" />
            Simpan Lagu
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
