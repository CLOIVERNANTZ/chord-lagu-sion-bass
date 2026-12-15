<script setup>
import { ref } from 'vue'
import { X, Download, Upload, Copy, Check, RotateCcw, Database } from 'lucide-vue-next'

const props = defineProps({
  songs: { type: Array, required: true },
  rundown: { type: Array, default: () => [] },
  isStageMode: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'import', 'reset'])

const importMode = ref('merge') // 'merge' | 'replace'
const pasteJsonText = ref('')
const showPasteBox = ref(false)
const copied = ref(false)
const statusMsg = ref('')
const statusError = ref('')
const confirmReset = ref(false)
const fileInputRef = ref(null)

function buildExportPayload() {
  return JSON.stringify(
    {
      app: 'Chord Lagu Sion Bass',
      version: 2,
      exportedAt: new Date().toISOString(),
      songs: props.songs,
      rundown: props.rundown,
    },
    null,
    2
  )
}

function handleExportDownload() {
  try {
    const jsonStr = buildExportPayload()
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const dateStamp = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `chord-lagu-sion-bass-${dateStamp}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    statusError.value = ''
    statusMsg.value = `Berhasil mengekspor ${props.songs.length} lagu & ${props.rundown.length} slot rundown.`
  } catch (err) {
    statusError.value = 'Gagal mengunduh file. Gunakan tombol Salin JSON sebagai alternatif.'
  }
}

async function handleCopyJson() {
  try {
    await navigator.clipboard.writeText(buildExportPayload())
    copied.value = true
    statusError.value = ''
    statusMsg.value = 'Data JSON berhasil disalin ke clipboard.'
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    statusError.value = 'Tidak dapat menyalin otomatis di browser ini.'
  }
}

function parseAndValidatePayload(rawText) {
  let parsed
  try {
    parsed = JSON.parse(rawText)
  } catch {
    throw new Error('Format JSON tidak valid. Pastikan file atau teks JSON benar.')
  }

  const list = Array.isArray(parsed) ? parsed : parsed?.songs
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('JSON tidak berisi daftar lagu ("songs").')
  }

  const cleanedSongs = list
    .filter((item) => item && typeof item === 'object' && (item.title || item.content))
    .map((item, idx) => ({
      id: item.id || `ls-${item.number || idx}-${Date.now()}`,
      number: String(item.number ?? '').trim() || String(idx + 1),
      title: String(item.title ?? 'Tanpa Judul').trim(),
      key: String(item.key ?? 'C').trim(),
      timeSignature: String(item.timeSignature ?? '4/4').trim(),
      bpm: item.bpm ? Number(item.bpm) : '',
      notes: String(item.notes ?? '').trim(),
      content: String(item.content ?? ''),
      updatedAt: item.updatedAt || new Date().toISOString(),
    }))

  if (cleanedSongs.length === 0) {
    throw new Error('Tidak ada data lagu yang valid di dalam JSON.')
  }

  const cleanedRundown = Array.isArray(parsed?.rundown)
    ? parsed.rundown
        .filter((r) => r && typeof r === 'object')
        .map((r, i) => ({
          id: r.id || `rd-${Date.now()}-${i}`,
          order: Math.max(1, Number(r.order) || i + 1),
          label: String(r.label ?? '').trim(),
          songId: String(r.songId ?? ''),
          pinned: !!r.pinned,
        }))
    : null

  return { songs: cleanedSongs, rundown: cleanedRundown }
}

function handleFileSelect(event) {
  const file = event.target.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const payload = parseAndValidatePayload(String(reader.result || ''))
      emit('import', { ...payload, mode: importMode.value })
      statusError.value = ''
      statusMsg.value = `Berhasil mengimpor ${payload.songs.length} lagu!`
    } catch (err) {
      statusMsg.value = ''
      statusError.value = err.message
    } finally {
      if (fileInputRef.value) fileInputRef.value.value = ''
    }
  }
  reader.readAsText(file)
}

function handleImportPaste() {
  try {
    const payload = parseAndValidatePayload(pasteJsonText.value)
    emit('import', { ...payload, mode: importMode.value })
    pasteJsonText.value = ''
    showPasteBox.value = false
    statusError.value = ''
    statusMsg.value = `Berhasil mengimpor ${payload.songs.length} lagu!`
  } catch (err) {
    statusMsg.value = ''
    statusError.value = err.message
  }
}

function handleResetSeed() {
  emit('reset')
  confirmReset.value = false
  statusError.value = ''
  statusMsg.value = 'Database dikembalikan ke data awal (No. 520 & 206).'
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
      aria-label="Backup dan Restore Data Lagu"
      class="w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden shadow-2xl"
      :class="
        isStageMode
          ? 'bg-slate-900 border-slate-800 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      "
    >
      <!-- Header -->
      <div
        class="flex items-center justify-between px-4 py-3.5 border-b shrink-0"
        :class="isStageMode ? 'border-slate-800' : 'border-slate-200'"
      >
        <div class="flex items-center gap-2">
          <div
            class="w-8 h-8 rounded-xl flex items-center justify-center"
            :class="isStageMode ? 'bg-sky-500/20 text-sky-400' : 'bg-sky-50 text-sky-700'"
          >
            <Database class="w-4 h-4" />
          </div>
          <div>
            <h2 class="text-sm font-bold leading-tight">Backup & Restore Data Lagu</h2>
            <p class="text-[11px] opacity-65">
              Tersimpan otomatis di browser ({{ songs.length }} lagu)
            </p>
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

      <!-- Content -->
      <div class="flex-1 overflow-y-auto thin-scroll p-4 space-y-4">
        <div
          v-if="statusMsg"
          class="px-3 py-2 rounded-xl text-xs font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30"
        >
          {{ statusMsg }}
        </div>
        <div
          v-if="statusError"
          class="px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 text-rose-500 border border-rose-500/30"
        >
          {{ statusError }}
        </div>

        <!-- Export Section -->
        <div
          class="rounded-xl border p-3.5 space-y-2.5"
          :class="isStageMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'"
        >
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wide opacity-80">Export Backup JSON</h3>
            <p class="text-xs opacity-65 mt-0.5">
              Unduh seluruh database chord lagu untuk cadangan atau pindah ke HP/tablet lain.
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              id="btn-export-json"
              type="button"
              @click="handleExportDownload"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white transition-colors cursor-pointer"
            >
              <Download class="w-3.5 h-3.5" />
              Export JSON (.json)
            </button>
            <button
              type="button"
              @click="handleCopyJson"
              class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
              :class="
                isStageMode
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              "
            >
              <Check v-if="copied" class="w-3.5 h-3.5 text-emerald-500" />
              <Copy v-else class="w-3.5 h-3.5" />
              {{ copied ? 'Tersalin!' : 'Salin JSON' }}
            </button>
          </div>
        </div>

        <!-- Import Section -->
        <div
          class="rounded-xl border p-3.5 space-y-3"
          :class="isStageMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'"
        >
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wide opacity-80">Import Backup JSON</h3>
            <p class="text-xs opacity-65 mt-0.5">
              Pilih file backup <code class="font-chord">.json</code> atau tempel teks JSON secara langsung.
            </p>
          </div>

          <!-- Import Mode Selector -->
          <div class="flex items-center gap-3 text-xs">
            <label class="inline-flex items-center gap-1.5 cursor-pointer font-medium">
              <input v-model="importMode" type="radio" value="merge" class="accent-sky-600" />
              Gabungkan (Merge)
            </label>
            <label class="inline-flex items-center gap-1.5 cursor-pointer font-medium">
              <input v-model="importMode" type="radio" value="replace" class="accent-sky-600" />
              Timpa Semua
            </label>
          </div>

          <div class="flex flex-wrap gap-2">
            <input
              ref="fileInputRef"
              type="file"
              accept=".json,application/json"
              class="hidden"
              @change="handleFileSelect"
            />
            <button
              id="btn-import-json"
              type="button"
              @click="fileInputRef?.click()"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
              :class="
                isStageMode
                  ? 'bg-slate-800 border-slate-700 text-sky-300 hover:bg-slate-700'
                  : 'bg-white border-sky-300 text-sky-700 hover:bg-sky-50'
              "
            >
              <Upload class="w-3.5 h-3.5" />
              Pilih File JSON
            </button>
            <button
              type="button"
              @click="showPasteBox = !showPasteBox"
              class="px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
              :class="
                isStageMode
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
              "
            >
              {{ showPasteBox ? 'Tutup Kotak Tempel' : 'Tempel Teks JSON' }}
            </button>
          </div>

          <div v-if="showPasteBox" class="space-y-2 pt-1">
            <textarea
              v-model="pasteJsonText"
              rows="5"
              placeholder='{"songs": [...]}'
              class="w-full rounded-xl border p-2.5 font-chord text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700 text-slate-100'
                  : 'bg-white border-slate-300 text-slate-800'
              "
            ></textarea>
            <button
              type="button"
              @click="handleImportPaste"
              class="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
            >
              Impor dari Teks
            </button>
          </div>
        </div>

        <!-- Reset Seed Data -->
        <div class="pt-1 flex items-center justify-between gap-2">
          <span class="text-xs opacity-60">Ingin mengembalikan lagu bawaan?</span>
          <div v-if="!confirmReset">
            <button
              type="button"
              @click="confirmReset = true"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <RotateCcw class="w-3.5 h-3.5" />
              Reset Data Awal
            </button>
          </div>
          <div v-else class="flex items-center gap-1.5">
            <button
              type="button"
              @click="handleResetSeed"
              class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
            >
              Ya, Reset
            </button>
            <button
              type="button"
              @click="confirmReset = false"
              class="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-400/40 cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
