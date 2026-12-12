<script setup>
import { ref, nextTick } from 'vue'
import { X, Plus, Eye, FileText, Sparkles } from 'lucide-vue-next'
import { KEYS, TIME_SIGNATURES } from '../utils/chordConverter'
import ChordSheetViewer from './ChordSheetViewer.vue'

const props = defineProps({
  isStageMode: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'create'])

const number = ref('')
const title = ref('')
const keySignature = ref('C')
const timeSignature = ref('4/4')
const content = ref('')
const showPreview = ref(false)
const errorMsg = ref('')
const contentRef = ref(null)

const QUICK_SYMS = ['1', '2', '3', '4', '#4', '5', '6', '7', '/', 'm']

function insertSymbol(sym) {
  const el = contentRef.value
  if (!el) {
    content.value += sym
    return
  }
  const start = el.selectionStart ?? content.value.length
  const end = el.selectionEnd ?? content.value.length
  content.value = content.value.slice(0, start) + sym + content.value.slice(end)
  nextTick(() => {
    el.focus()
    const pos = start + sym.length
    el.setSelectionRange(pos, pos)
  })
}

function insertTemplate() {
  content.value = [
    '1            4          1',
    'Baris pertama lirik lagu,',
    '             5',
    'Baris kedua lirik lagu',
    '1            4          1',
    'Baris ketiga lirik lagu,',
    '        5          1',
    'Baris keempat selesai',
    '',
    'Reff:',
    '4            1',
    'Baris reff pertama,',
    '5            1',
    'Baris reff kedua',
  ].join('\n')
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
  if (!content.value.trim()) {
    errorMsg.value = 'Mohon isi lirik dan chord bass terlebih dahulu.'
    return
  }

  emit('create', {
    id: `ls-${number.value.trim()}-${Date.now()}`,
    number: number.value.trim(),
    title: title.value.trim(),
    key: keySignature.value,
    timeSignature: timeSignature.value,
    content: content.value.replace(/\r\n/g, '\n').trimEnd(),
    updatedAt: new Date().toISOString(),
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
      class="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden shadow-2xl"
      :class="
        isStageMode
          ? 'bg-slate-900 border-slate-800 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      "
    >
      <!-- Modal Header -->
      <div
        class="flex items-center justify-between px-4 py-3.5 border-b shrink-0"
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
            <h2 class="text-sm font-bold leading-tight">Tambah Lagu Sion Baru</h2>
            <p class="text-[11px] opacity-65">Tulis baris angka bass tepat di atas lirik</p>
          </div>
        </div>
        <button
          type="button"
          @click="emit('close')"
          class="p-1.5 rounded-lg opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
          aria-label="Tutup"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Modal Body -->
      <div class="flex-1 overflow-y-auto thin-scroll p-4 space-y-4">
        <div
          v-if="errorMsg"
          class="px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 text-rose-500 border border-rose-500/30"
        >
          {{ errorMsg }}
        </div>

        <!-- Metadata Grid -->
        <div class="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
          <div class="col-span-1 sm:col-span-3">
            <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-70 mb-1"
              >Nomor Lagu *</label
            >
            <input
              id="input-new-number"
              v-model="number"
              type="text"
              inputmode="numeric"
              placeholder="Mis. 101"
              class="w-full rounded-xl border px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-300 text-slate-900'
              "
            />
          </div>
          <div class="col-span-1 sm:col-span-3">
            <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-70 mb-1"
              >Nada Dasar</label
            >
            <select
              id="input-new-key"
              v-model="keySignature"
              class="w-full rounded-xl border px-2.5 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-300 text-slate-900'
              "
            >
              <option v-for="k in KEYS" :key="k" :value="k">Do = {{ k }}</option>
            </select>
          </div>
          <div class="col-span-2 sm:col-span-4">
            <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-70 mb-1"
              >Judul Lagu *</label
            >
            <input
              id="input-new-title"
              v-model="title"
              type="text"
              placeholder="Mis. Hai Bangkit Bagi Yesus"
              class="w-full rounded-xl border px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-300 text-slate-900'
              "
            />
          </div>
          <div class="col-span-2 sm:col-span-2">
            <label class="block text-[11px] font-semibold uppercase tracking-wide opacity-70 mb-1"
              >Birama</label
            >
            <select
              id="input-new-time"
              v-model="timeSignature"
              class="w-full rounded-xl border px-2.5 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-300 text-slate-900'
              "
            >
              <option v-for="ts in TIME_SIGNATURES" :key="ts" :value="ts">{{ ts }}</option>
            </select>
          </div>
        </div>

        <!-- Editor / Preview Switcher + Template Helper -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              @click="showPreview = false"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
              :class="
                !showPreview
                  ? 'bg-sky-600 text-white border-sky-600'
                  : isStageMode
                    ? 'border-slate-700 text-slate-300'
                    : 'border-slate-300 text-slate-600'
              "
            >
              <FileText class="w-3.5 h-3.5" />
              Tulis Chord & Lirik
            </button>
            <button
              type="button"
              @click="showPreview = true"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
              :class="
                showPreview
                  ? 'bg-sky-600 text-white border-sky-600'
                  : isStageMode
                    ? 'border-slate-700 text-slate-300'
                    : 'border-slate-300 text-slate-600'
              "
            >
              <Eye class="w-3.5 h-3.5" />
              Pratinjau
            </button>
          </div>

          <button
            type="button"
            @click="insertTemplate"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 transition-colors cursor-pointer"
          >
            <Sparkles class="w-3.5 h-3.5" />
            Isi Contoh Template
          </button>
        </div>

        <!-- Quick Bass Symbol Bar -->
        <div v-if="!showPreview" class="space-y-2">
          <div class="flex items-center gap-1 overflow-x-auto thin-scroll pb-1">
            <button
              v-for="sym in QUICK_SYMS"
              :key="sym"
              type="button"
              @click="insertSymbol(sym)"
              class="min-w-[34px] flex-1 h-9 rounded-lg font-chord text-xs font-extrabold border transition-colors cursor-pointer active:scale-95"
              :class="
                isStageMode
                  ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                  : 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
              "
            >
              {{ sym }}
            </button>
            <button
              type="button"
              @click="insertSymbol('   ')"
              class="h-9 px-2.5 rounded-lg text-xs font-bold border shrink-0 cursor-pointer"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-700 text-slate-300'
                  : 'bg-slate-100 border-slate-300 text-slate-700'
              "
            >
              Spasi
            </button>
            <button
              type="button"
              @click="insertSymbol('\n\nReff:\n')"
              class="h-9 px-2.5 rounded-lg text-xs font-bold border shrink-0 cursor-pointer"
              :class="
                isStageMode
                  ? 'bg-sky-950 border-sky-700 text-sky-300'
                  : 'bg-sky-50 border-sky-300 text-sky-700'
              "
            >
              +Reff
            </button>
          </div>

          <textarea
            id="input-new-content"
            ref="contentRef"
            v-model="content"
            rows="10"
            wrap="off"
            spellcheck="false"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            placeholder="1            4          1&#10;Tulis lirik tepat di bawah angka bass..."
            class="w-full rounded-xl border p-3 font-chord text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500/50 overflow-x-auto thin-scroll"
            :class="
              isStageMode
                ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-600'
                : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
            "
          ></textarea>
        </div>

        <!-- Live Preview -->
        <div v-else>
          <ChordSheetViewer
            :song="{ content: content || '1   4   5   1\n(Belum ada lirik)' }"
            :active-key="keySignature"
            notation-mode="angka"
            :font-size="14"
            :smart-wrap="true"
            :is-stage-mode="isStageMode"
          />
        </div>
      </div>

      <!-- Modal Footer -->
      <div
        class="flex items-center justify-end gap-2 px-4 py-3 border-t shrink-0"
        :class="isStageMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'"
      >
        <button
          type="button"
          @click="emit('close')"
          class="px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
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
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition-colors cursor-pointer"
        >
          <Plus class="w-4 h-4" />
          Simpan Lagu
        </button>
      </div>
    </div>
  </div>
</template>
