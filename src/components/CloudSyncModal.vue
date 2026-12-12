<script setup>
import { ref, computed } from 'vue'
import {
  X,
  Cloud,
  CloudOff,
  Check,
  Copy,
  RefreshCw,
  UploadCloud,
  Link2,
  Code2,
  ChevronDown,
  ChevronUp,
} from 'lucide-vue-next'
import {
  SUPABASE_SETUP_SQL,
  isSupabaseConfigured,
  testSupabaseConnection,
} from '../utils/supabaseClient'

const props = defineProps({
  config: { type: Object, required: true }, // { url, anonKey, source }
  isStageMode: { type: Boolean, default: false },
  lastSyncText: { type: String, default: '' },
  songCount: { type: Number, default: 0 },
  rundownCount: { type: Number, default: 0 },
})

const emit = defineEmits(['close', 'save-config', 'pull-rundown', 'publish-all', 'disconnect'])

const urlInput = ref(props.config.url || '')
const keyInput = ref(props.config.anonKey || '')
const busy = ref(false)
const statusMsg = ref('')
const errorMsg = ref('')
const showSql = ref(!isSupabaseConfigured(props.config))
const copiedSql = ref(false)
const copiedLink = ref(false)

const connected = computed(() => isSupabaseConfigured(props.config))
const canShareLink = computed(() => {
  return (
    connected.value &&
    typeof window !== 'undefined' &&
    /^https?:\/\//i.test(window.location?.origin || '')
  )
})

async function handleTestAndSave() {
  const candidate = {
    url: urlInput.value.trim().replace(/\/+$/, ''),
    anonKey: keyInput.value.trim(),
  }
  if (!candidate.url || !candidate.anonKey) {
    errorMsg.value = 'Isi Project URL dan Anon Key Supabase terlebih dahulu.'
    statusMsg.value = ''
    return
  }

  busy.value = true
  errorMsg.value = ''
  statusMsg.value = ''
  try {
    await testSupabaseConnection(candidate)
    emit('save-config', candidate)
    statusMsg.value = 'Terhubung ke Supabase! Rundown siap disinkronkan.'
  } catch (err) {
    errorMsg.value = `Gagal terhubung: ${err.message}. Pastikan SQL tabel sudah dijalankan di Supabase.`
  } finally {
    busy.value = false
  }
}

async function copySql() {
  try {
    await navigator.clipboard.writeText(SUPABASE_SETUP_SQL)
    copiedSql.value = true
    setTimeout(() => {
      copiedSql.value = false
    }, 2000)
  } catch {
    errorMsg.value = 'Tidak dapat menyalin SQL otomatis. Silakan blok & salin manual.'
  }
}

async function copyTeamLink() {
  if (!canShareLink.value) return
  try {
    const shareUrl = `${window.location.origin}${window.location.pathname}?sb_url=${encodeURIComponent(
      props.config.url
    )}&sb_key=${encodeURIComponent(props.config.anonKey)}`
    await navigator.clipboard.writeText(shareUrl)
    copiedLink.value = true
    statusMsg.value = 'Link koneksi tim disalin! Kirim ke grup WA agar HP lain otomatis terhubung.'
    setTimeout(() => {
      copiedLink.value = false
    }, 2200)
  } catch {
    errorMsg.value = 'Gagal menyalin link koneksi.'
  }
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
      aria-label="Pengaturan Sinkronisasi Cloud Supabase"
      class="w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden shadow-2xl"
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
        <div class="flex items-center gap-2.5">
          <div
            class="w-8 h-8 rounded-xl flex items-center justify-center"
            :class="
              connected
                ? 'bg-emerald-500/20 text-emerald-500'
                : isStageMode
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-slate-100 text-slate-500'
            "
          >
            <Cloud v-if="connected" class="w-4 h-4" />
            <CloudOff v-else class="w-4 h-4" />
          </div>
          <div>
            <h2 class="text-sm font-bold leading-tight">Cloud Sync — Supabase</h2>
            <p class="text-[11px] opacity-65">
              {{
                connected
                  ? `Terhubung (${lastSyncText || 'Mode Rundown-First aktif'})`
                  : 'Belum terhubung · Mode Lokal (Offline)'
              }}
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

      <!-- Body -->
      <div class="flex-1 overflow-y-auto thin-scroll p-4 space-y-4">
        <!-- Architecture highlight -->
        <div
          class="px-3 py-2.5 rounded-xl text-xs border leading-relaxed"
          :class="
            isStageMode
              ? 'bg-sky-950/40 border-sky-800/60 text-sky-200'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          "
        >
          <strong>Hemat Beban Server (Rundown-First):</strong> Saat HP lain dibuka, aplikasi
          <strong>hanya memuat 1 baris Rundown aktif (~6 lagu)</strong> dan mencocokkan versi cache.
          Katalog lagu penuh baru diambil saat dicari.
        </div>

        <div
          v-if="statusMsg"
          class="px-3 py-2 rounded-xl text-xs font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30"
        >
          {{ statusMsg }}
        </div>
        <div
          v-if="errorMsg"
          class="px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 text-rose-500 border border-rose-500/30"
        >
          {{ errorMsg }}
        </div>

        <!-- Quick Sync Actions (when connected) -->
        <div
          v-if="connected"
          class="rounded-xl border p-3.5 space-y-2.5"
          :class="isStageMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'"
        >
          <div class="text-xs font-bold uppercase tracking-wide opacity-75">Aksi Cepat Cloud</div>
          <div class="flex flex-wrap gap-2">
            <button
              id="btn-cloud-pull"
              type="button"
              @click="emit('pull-rundown')"
              class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
            >
              <RefreshCw class="w-3.5 h-3.5" />
              Tarik Rundown Terbaru
            </button>
            <button
              id="btn-cloud-publish-all"
              type="button"
              @click="emit('publish-all')"
              class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer"
              :class="
                isStageMode
                  ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                  : 'bg-white border-sky-300 text-sky-800 hover:bg-sky-50'
              "
            >
              <UploadCloud class="w-3.5 h-3.5" />
              Terbitkan {{ songCount }} Lagu &amp; {{ rundownCount }} Rundown
            </button>
            <button
              v-if="canShareLink"
              type="button"
              @click="copyTeamLink"
              class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
              :class="
                isStageMode
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              "
            >
              <Check v-if="copiedLink" class="w-3.5 h-3.5 text-emerald-500" />
              <Link2 v-else class="w-3.5 h-3.5" />
              {{ copiedLink ? 'Link Disalin!' : 'Salin Link Koneksi Tim' }}
            </button>
          </div>
        </div>

        <!-- Connection Form -->
        <div
          class="rounded-xl border p-3.5 space-y-3"
          :class="isStageMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'"
        >
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-bold uppercase tracking-wide opacity-80">
              Koneksi Proyek Supabase
            </h3>
            <span
              v-if="config.source === 'env' || config.source === 'default'"
              class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-500"
            >
              {{ config.source === 'env' ? 'Otomatis (.env)' : 'Bawaan Proyek' }}
            </span>
          </div>

          <div class="space-y-2.5">
            <div>
              <label class="block text-[11px] font-semibold uppercase opacity-70 mb-1"
                >Supabase Project URL</label
              >
              <input
                id="input-sb-url"
                v-model="urlInput"
                type="url"
                placeholder="https://xxxxx.supabase.co"
                class="w-full rounded-xl border px-3 py-2 font-chord text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                :class="
                  isStageMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                "
              />
            </div>

            <div>
              <label class="block text-[11px] font-semibold uppercase opacity-70 mb-1"
                >Anon / Publishable Key</label
              >
              <input
                id="input-sb-key"
                v-model="keyInput"
                type="password"
                autocomplete="off"
                placeholder="eyJhbGciOi... atau sb_publishable_..."
                class="w-full rounded-xl border px-3 py-2 font-chord text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                :class="
                  isStageMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                "
              />
              <p class="text-[11px] opacity-60 mt-1">
                Ambil dari <strong>Supabase Dashboard → Project Settings → API</strong>. Gunakan
                <em>anon / publishable key</em> (jangan <code>service_role</code>).
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              id="btn-sb-save"
              type="button"
              :disabled="busy"
              @click="handleTestAndSave"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#1e3a5f] hover:bg-[#162d4b] text-white disabled:opacity-50 cursor-pointer"
            >
              <Cloud class="w-3.5 h-3.5" />
              {{ busy ? 'Menghubungkan...' : 'Simpan & Tes Koneksi' }}
            </button>

            <button
              v-if="connected && config.source !== 'env'"
              type="button"
              @click="emit('disconnect')"
              class="px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              Putuskan Koneksi
            </button>
          </div>
        </div>

        <!-- Collapsible SQL Setup Guide -->
        <div
          class="rounded-xl border overflow-hidden"
          :class="isStageMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-white'"
        >
          <button
            type="button"
            @click="showSql = !showSql"
            class="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-bold cursor-pointer"
            :class="isStageMode ? 'hover:bg-slate-800/60' : 'hover:bg-slate-50'"
          >
            <span class="inline-flex items-center gap-1.5">
              <Code2 class="w-4 h-4 text-sky-500" />
              Panduan SQL Tabel Supabase (Jalankan 1x)
            </span>
            <ChevronUp v-if="showSql" class="w-4 h-4 opacity-60" />
            <ChevronDown v-else class="w-4 h-4 opacity-60" />
          </button>

          <div
            v-if="showSql"
            class="px-3.5 pb-3.5 space-y-2 border-t pt-2.5"
            :class="isStageMode ? 'border-slate-800' : 'border-slate-100'"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="text-[11px] opacity-70">
                Salin SQL ini lalu tempel di <strong>Supabase → SQL Editor → Run</strong>:
              </p>
              <button
                type="button"
                @click="copySql"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-600 hover:bg-sky-700 text-white shrink-0 cursor-pointer"
              >
                <Check v-if="copiedSql" class="w-3 h-3" />
                <Copy v-else class="w-3 h-3" />
                {{ copiedSql ? 'Tersalin!' : 'Salin SQL' }}
              </button>
            </div>
            <pre
              class="p-2.5 rounded-xl font-chord text-[11px] leading-relaxed overflow-x-auto max-h-48 thin-scroll border"
              :class="
                isStageMode
                  ? 'bg-slate-950 border-slate-800 text-slate-300'
                  : 'bg-slate-900 border-slate-800 text-slate-100'
              "
            >{{ SUPABASE_SETUP_SQL }}</pre>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
