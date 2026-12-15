<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import {
  Search,
  Plus,
  Pencil,
  Moon,
  Sun,
  Download,
  Cloud,
  CloudOff,
  Music2,
  ListMusic,
  ListOrdered,
  X,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  WrapText,
  CheckCircle2,
  RefreshCw,
  Maximize2,
  Minimize2,
  Sliders,
  Activity,
  Pause,
  Play,
  Eye,
} from 'lucide-vue-next'
import { SEED_SONGS } from './data/seedSongs'
import { KEYS, transposeKey, getSemitoneDiff } from './utils/chordConverter'
import { useWakeLock, useAutoScroll } from './utils/stageTools'
import {
  loadSupabaseConfig,
  saveSupabaseConfig,
  isSupabaseConfigured,
  fetchActiveRundown,
  publishActiveRundown,
  upsertSongCloud,
  upsertSongsBatch,
  deleteSongCloud,
  searchSongsCloud,
} from './utils/supabaseClient'
import ChordSheetViewer from './components/ChordSheetViewer.vue'
import InteractiveChordEditor from './components/InteractiveChordEditor.vue'
import RundownPage from './components/RundownPage.vue'
import BassFretboard from './components/BassFretboard.vue'
import VisualPulseBar from './components/VisualPulseBar.vue'
import SongFormModal from './components/SongFormModal.vue'
import BackupModal from './components/BackupModal.vue'
import CloudSyncModal from './components/CloudSyncModal.vue'

const STORAGE_KEY_SONGS = 'chord-lagu-sion-bass:songs:v1'
const STORAGE_KEY_RUNDOWN = 'chord-lagu-sion-bass:rundown:v1'
const STORAGE_KEY_PREFS = 'chord-lagu-sion-bass:prefs:v1'
const STORAGE_KEY_SEED_VER = 'chord-lagu-sion-bass:seed-ver'
const CURRENT_SEED_VER = 3

const SEED_RUNDOWN = [
  { id: 'rd-1', order: 1, label: 'Lagu Doa / Pembukaan', songId: 'ls-520', pinned: true },
  { id: 'rd-2', order: 2, label: 'Lagu Pujian', songId: 'ls-206', pinned: false },
]

function safeGetStorage(key) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetStorage(key, value) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore quota/sandbox errors silently
  }
}

function loadInitialSongs() {
  const raw = safeGetStorage(STORAGE_KEY_SONGS)
  const savedSeedVer = Number(safeGetStorage(STORAGE_KEY_SEED_VER) || 0)
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (savedSeedVer < CURRENT_SEED_VER) {
          const seedMap = new Map(SEED_SONGS.map((s) => [s.id, s]))
          // Backfill missing notes/bpm on seed songs without overwriting user edits
          const enriched = parsed.map((song) => {
            const seed = seedMap.get(song.id)
            if (!seed) return song
            return {
              ...song,
              bpm: song.bpm || seed.bpm || '',
              notes: song.notes || seed.notes || '',
            }
          })
          const existingIds = new Set(enriched.map((s) => s.id))
          const missingSeeds = SEED_SONGS.filter((s) => !existingIds.has(s.id)).map((s) => ({ ...s }))
          const merged = [...enriched, ...missingSeeds]
          safeSetStorage(STORAGE_KEY_SONGS, JSON.stringify(merged))
          safeSetStorage(STORAGE_KEY_SEED_VER, String(CURRENT_SEED_VER))
          return merged
        }
        return parsed
      }
    } catch {
      // Fallback
    }
  }
  safeSetStorage(STORAGE_KEY_SEED_VER, String(CURRENT_SEED_VER))
  return SEED_SONGS.map((s) => ({ ...s }))
}

function loadInitialRundown() {
  const raw = safeGetStorage(STORAGE_KEY_RUNDOWN)
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    } catch {
      // Fallback
    }
  }
  return SEED_RUNDOWN.map((r) => ({ ...r }))
}

function loadInitialPrefs() {
  const raw = safeGetStorage(STORAGE_KEY_PREFS)
  const defaults = {
    isStageMode: false,
    fontSize: 15,
    notationMode: 'angka',
    smartWrap: true,
    isFullVertical: false,
    showFretboard: false,
    showPulse: false,
    activeSongId: 'ls-520',
    activePage: 'rundown',
  }
  if (!raw) return defaults
  try {
    return { ...defaults, ...JSON.parse(raw) }
  } catch {
    return defaults
  }
}

const songs = ref(loadInitialSongs())
const rundown = ref(loadInitialRundown())
const initialPrefs = loadInitialPrefs()

const isStageMode = ref(initialPrefs.isStageMode)
const fontSize = ref(initialPrefs.fontSize)
const notationMode = ref(initialPrefs.notationMode)
const smartWrap = ref(initialPrefs.smartWrap)
const isFullVertical = ref(Boolean(initialPrefs.isFullVertical))
const showFretboard = ref(Boolean(initialPrefs.showFretboard))
const showPulse = ref(Boolean(initialPrefs.showPulse))
const activePage = ref(initialPrefs.activePage === 'songs' ? 'songs' : 'rundown')
const activeSongId = ref(
  songs.value.some((s) => s.id === initialPrefs.activeSongId)
    ? initialPrefs.activeSongId
    : songs.value[0]?.id || ''
)

const rundownPageRef = ref(null)

// Screen Wake Lock (automatically active in Stage Mode or Full Vertical mode!)
const shouldKeepAwake = computed(() => isStageMode.value || isFullVertical.value)
const { wakeLockActive } = useWakeLock(shouldKeepAwake)

// Smooth hands-free Auto-Scroll
const {
  isScrolling: isAutoScrolling,
  speedLabel: autoScrollSpeedLabel,
  toggle: toggleAutoScroll,
  stop: stopAutoScroll,
  cycleSpeed: cycleAutoScrollSpeed,
} = useAutoScroll()

const sbConfig = ref(loadSupabaseConfig())
const cloudConnected = computed(() => isSupabaseConfigured(sbConfig.value))
const cloudBusy = ref(false)
const cloudSearchBusy = ref(false)
const lastSyncText = ref('')

const searchQuery = ref('')
const showSearchDropdown = ref(false)
const showMobileDrawer = ref(false)
const isEditing = ref(false)
const showAddModal = ref(false)
const showBackupModal = ref(false)
const showCloudModal = ref(false)
const toastMessage = ref('')
let toastTimer = null

const transposedKeys = ref({})

function showToast(msg) {
  toastMessage.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastMessage.value = ''
  }, 2800)
}

function formatTimeNow() {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

function mergeSongsIntoLocal(incomingSongs) {
  if (!Array.isArray(incomingSongs) || incomingSongs.length === 0) return 0
  const map = new Map(songs.value.map((s) => [s.id, s]))
  let updatedCount = 0
  for (const item of incomingSongs) {
    if (!item || !item.id) continue
    const prev = map.get(item.id)
    map.set(item.id, {
      ...item,
      bpm: item.bpm || prev?.bpm || '',
      notes: item.notes || prev?.notes || '',
    })
    updatedCount++
  }
  songs.value = Array.from(map.values())
  return updatedCount
}

async function pullRundownFromCloud({ force = false, silent = false } = {}) {
  if (!cloudConnected.value) return
  cloudBusy.value = true
  try {
    const res = await fetchActiveRundown(sbConfig.value, { force })
    if (res.empty) {
      lastSyncText.value = 'Cloud siap (belum ada rundown diterbitkan)'
      if (!silent) showToast('Belum ada rundown di Cloud. Tekan "Terbitkan ke HP Lain".')
      return
    }
    if (res.changed) {
      mergeSongsIntoLocal(res.songs)
      rundown.value = res.items
      lastSyncText.value = `Rundown sinkron ${formatTimeNow()} (${res.songs.length} lagu)`
      if (!silent) showToast(`Rundown terbaru dimuat (${res.songs.length} lagu)`)
    } else {
      lastSyncText.value = `Sudah terbaru · ${formatTimeNow()}`
      if (!silent) showToast('Rundown sudah versi terbaru (hemat kuota)')
    }
  } catch (err) {
    lastSyncText.value = 'Mode Offline (cache lokal)'
    if (!silent) showToast(`Gagal tarik Cloud: ${err.message}`)
  } finally {
    cloudBusy.value = false
  }
}

async function publishRundownToCloud() {
  if (!cloudConnected.value) {
    showCloudModal.value = true
    return
  }
  cloudBusy.value = true
  try {
    const res = await publishActiveRundown(sbConfig.value, rundown.value, songs.value)
    lastSyncText.value = `Diterbitkan ${formatTimeNow()} (${res.songCount} lagu)`
    showToast(`Rundown diterbitkan ke HP lain (${res.songCount} lagu)`)
  } catch (err) {
    showToast(`Gagal menerbitkan: ${err.message}`)
  } finally {
    cloudBusy.value = false
  }
}

async function publishAllLocalToCloud() {
  if (!cloudConnected.value) return
  cloudBusy.value = true
  try {
    await upsertSongsBatch(sbConfig.value, songs.value)
    const res = await publishActiveRundown(sbConfig.value, rundown.value, songs.value)
    lastSyncText.value = `Terbit ${formatTimeNow()} (${res.songCount} lagu rundown)`
    showToast(`${songs.value.length} lagu & rundown berhasil diterbitkan ke Cloud`)
  } catch (err) {
    showToast(`Gagal upload Cloud: ${err.message}`)
  } finally {
    cloudBusy.value = false
  }
}

async function handleSearchCloud() {
  if (!cloudConnected.value) return
  cloudSearchBusy.value = true
  try {
    const found = await searchSongsCloud(sbConfig.value, searchQuery.value, 40)
    if (found.length === 0) {
      showToast(
        searchQuery.value.trim()
          ? `Lagu "${searchQuery.value.trim()}" tidak ditemukan di Cloud`
          : 'Katalog Cloud masih kosong'
      )
    } else {
      mergeSongsIntoLocal(found)
      showToast(`${found.length} lagu dimuat dari katalog Cloud`)
    }
  } catch (err) {
    showToast(`Gagal cari di Cloud: ${err.message}`)
  } finally {
    cloudSearchBusy.value = false
  }
}

async function handleSaveCloudConfig(cfg) {
  saveSupabaseConfig(cfg)
  sbConfig.value = { ...cfg, source: 'local' }
  await pullRundownFromCloud({ force: true, silent: false })
}

function handleDisconnectCloud() {
  saveSupabaseConfig({ url: '', anonKey: '' })
  sbConfig.value = { url: '', anonKey: '', source: 'none' }
  lastSyncText.value = ''
  showToast('Koneksi Supabase diputus (Mode Lokal)')
}

function applyStageModeClass(dark) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', dark)
  }
}

// Keyboard & Bluetooth Page-Turner Pedal Shortcuts
function handleGlobalKeydown(e) {
  if (isEditing.value || showAddModal.value || showBackupModal.value || showCloudModal.value) return
  const tag = e.target?.tagName?.toUpperCase()
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return

  if (e.key === 'Escape' && isFullVertical.value) {
    isFullVertical.value = false
    stopAutoScroll()
    return
  }

  if (activePage.value === 'rundown') {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault()
      stopAutoScroll()
      rundownPageRef.value?.goNext?.()
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault()
      stopAutoScroll()
      rundownPageRef.value?.goPrev?.()
    }
  }

  if (e.code === 'Space' && isFullVertical.value && tag !== 'BUTTON') {
    e.preventDefault()
    toggleAutoScroll()
  }
}

onMounted(() => {
  applyStageModeClass(isStageMode.value)
  window.addEventListener('keydown', handleGlobalKeydown)
  if (cloudConnected.value) {
    pullRundownFromCloud({ force: false, silent: true })
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
})

watch(isStageMode, (val) => {
  applyStageModeClass(val)
  persistPrefs()
})

watch(isFullVertical, (val) => {
  if (!val) stopAutoScroll()
})

watch([fontSize, notationMode, smartWrap, isFullVertical, showFretboard, showPulse, activeSongId, activePage], () => {
  persistPrefs()
})

watch(
  songs,
  (val) => {
    safeSetStorage(STORAGE_KEY_SONGS, JSON.stringify(val))
  },
  { deep: true }
)

watch(
  rundown,
  (val) => {
    safeSetStorage(STORAGE_KEY_RUNDOWN, JSON.stringify(val))
  },
  { deep: true }
)

function persistPrefs() {
  safeSetStorage(
    STORAGE_KEY_PREFS,
    JSON.stringify({
      isStageMode: isStageMode.value,
      fontSize: fontSize.value,
      notationMode: notationMode.value,
      smartWrap: smartWrap.value,
      isFullVertical: isFullVertical.value,
      showFretboard: showFretboard.value,
      showPulse: showPulse.value,
      activeSongId: activeSongId.value,
      activePage: activePage.value,
    })
  )
}

const sortedSongs = computed(() => {
  return [...songs.value].sort((a, b) => {
    const numA = parseInt(a.number, 10)
    const numB = parseInt(b.number, 10)
    if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
      return numA - numB
    }
    return String(a.number).localeCompare(String(b.number))
  })
})

const filteredSongs = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return sortedSongs.value
  return sortedSongs.value.filter((song) => {
    return (
      String(song.number).toLowerCase().includes(q) ||
      song.title.toLowerCase().includes(q) ||
      (song.content || '').toLowerCase().includes(q)
    )
  })
})

const activeSong = computed(() => {
  return songs.value.find((s) => s.id === activeSongId.value) || sortedSongs.value[0] || null
})

const activeKey = computed({
  get() {
    if (!activeSong.value) return 'C'
    return transposedKeys.value[activeSong.value.id] || activeSong.value.key || 'C'
  },
  set(newKey) {
    if (!activeSong.value) return
    transposedKeys.value = {
      ...transposedKeys.value,
      [activeSong.value.id]: newKey,
    }
  },
})

const semitoneOffset = computed(() => {
  if (!activeSong.value) return 0
  return getSemitoneDiff(activeSong.value.key, activeKey.value)
})

function stepTranspose(semitones) {
  activeKey.value = transposeKey(activeKey.value, semitones)
}

function resetTranspose() {
  if (!activeSong.value) return
  activeKey.value = activeSong.value.key
}

function handleSetTranspose({ songId, key }) {
  transposedKeys.value = {
    ...transposedKeys.value,
    [songId]: key,
  }
}

async function handleSaveSongBpm({ songId, bpm }) {
  const idx = songs.value.findIndex((s) => s.id === songId)
  if (idx === -1) return
  const updated = {
    ...songs.value[idx],
    bpm,
    updatedAt: new Date().toISOString(),
  }
  songs.value[idx] = updated
  showToast(`BPM disimpan (${bpm} BPM)`)
  if (cloudConnected.value) {
    try {
      await upsertSongCloud(sbConfig.value, updated)
    } catch {
      // keep local silently
    }
  }
}

function selectSong(songId) {
  activeSongId.value = songId
  activePage.value = 'songs'
  isEditing.value = false
  showMobileDrawer.value = false
  showSearchDropdown.value = false
}

function addActiveSongToRundown() {
  if (!activeSong.value) return
  const maxOrder = rundown.value.reduce((acc, item) => {
    const n = Number(item.order)
    return !Number.isNaN(n) && n > acc ? n : acc
  }, 0)
  const nextOrder = maxOrder + 1
  rundown.value.push({
    id: `rd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    order: nextOrder,
    label: `Lagu ${nextOrder}`,
    songId: activeSong.value.id,
    pinned: false,
  })
  showToast(`No. ${activeSong.value.number} ditambahkan ke Rundown (#${nextOrder})`)
}

function editSongFromRundown(songId) {
  activeSongId.value = songId
  activePage.value = 'songs'
  isFullVertical.value = false
  stopAutoScroll()
  isEditing.value = true
}

function adjustFontSize(delta) {
  fontSize.value = Math.min(24, Math.max(11, fontSize.value + delta))
}

async function handleSaveEdit(updatedSong) {
  const idx = songs.value.findIndex((s) => s.id === updatedSong.id)
  if (idx !== -1) {
    const prevKey = songs.value[idx].key
    songs.value[idx] = updatedSong
    if (prevKey !== updatedSong.key) {
      transposedKeys.value = {
        ...transposedKeys.value,
        [updatedSong.id]: updatedSong.key,
      }
    }
  }
  isEditing.value = false

  if (cloudConnected.value) {
    try {
      await upsertSongCloud(sbConfig.value, updatedSong)
      const inRundown = rundown.value.some((r) => r.songId === updatedSong.id)
      if (inRundown) {
        await publishActiveRundown(sbConfig.value, rundown.value, songs.value)
        lastSyncText.value = `Update terbit ${formatTimeNow()}`
        showToast(`No. ${updatedSong.number} tersimpan & Rundown Cloud diperbarui`)
      } else {
        showToast(`No. ${updatedSong.number} tersimpan ke Cloud`)
      }
    } catch {
      showToast(`No. ${updatedSong.number} tersimpan lokal (Cloud offline)`)
    }
  } else {
    showToast(`Lagu No. ${updatedSong.number} tersimpan`)
  }
}

async function handleDeleteSong(songId) {
  const target = songs.value.find((s) => s.id === songId)
  songs.value = songs.value.filter((s) => s.id !== songId)
  rundown.value = rundown.value.map((r) => (r.songId === songId ? { ...r, songId: '' } : r))
  isEditing.value = false
  activeSongId.value = sortedSongs.value[0]?.id || ''

  if (cloudConnected.value) {
    try {
      await deleteSongCloud(sbConfig.value, songId)
    } catch {
      // Ignore offline delete error
    }
  }
  showToast(target ? `Lagu No. ${target.number} dihapus` : 'Lagu dihapus')
}

async function handleCreateSong(payload) {
  const newSong = payload?.song || payload
  const shouldAddToRundown = Boolean(payload?.addToRundown)

  songs.value.push(newSong)
  activeSongId.value = newSong.id
  showAddModal.value = false
  isEditing.value = false

  if (shouldAddToRundown) {
    const maxOrder = rundown.value.reduce((acc, item) => {
      const n = Number(item.order)
      return !Number.isNaN(n) && n > acc ? n : acc
    }, 0)
    rundown.value.push({
      id: `rd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      order: maxOrder + 1,
      label: `Lagu ${maxOrder + 1}`,
      songId: newSong.id,
      pinned: false,
    })
  }

  if (cloudConnected.value) {
    try {
      await upsertSongCloud(sbConfig.value, newSong)
      if (shouldAddToRundown) {
        await publishActiveRundown(sbConfig.value, rundown.value, songs.value)
        lastSyncText.value = `Terbit ${formatTimeNow()}`
        showToast(`No. ${newSong.number} tersimpan & masuk Rundown Cloud`)
      } else {
        showToast(`No. ${newSong.number} ditambahkan & tersimpan di Cloud`)
      }
    } catch {
      showToast(`No. ${newSong.number} tersimpan lokal (Cloud offline)`)
    }
  } else {
    showToast(
      shouldAddToRundown
        ? `No. ${newSong.number} ditambahkan & masuk Rundown`
        : `Lagu No. ${newSong.number} — ${newSong.title} ditambahkan`
    )
  }
}

function handleImportSongs({ songs: importedSongs, rundown: importedRundown, mode }) {
  if (mode === 'replace') {
    songs.value = importedSongs
    if (Array.isArray(importedRundown)) rundown.value = importedRundown
  } else {
    const map = new Map(songs.value.map((s) => [String(s.number).trim().toLowerCase(), s]))
    for (const item of importedSongs) {
      const k = String(item.number).trim().toLowerCase()
      const existing = map.get(k)
      map.set(k, existing ? { ...existing, ...item, id: existing.id } : item)
    }
    songs.value = Array.from(map.values())
    if (Array.isArray(importedRundown) && importedRundown.length > 0 && rundown.value.length === 0) {
      rundown.value = importedRundown
    }
  }
  if (!songs.value.some((s) => s.id === activeSongId.value)) {
    activeSongId.value = sortedSongs.value[0]?.id || ''
  }
  showToast(`${importedSongs.length} lagu berhasil diimpor`)
}

function handleResetSeed() {
  songs.value = SEED_SONGS.map((s) => ({ ...s }))
  rundown.value = SEED_RUNDOWN.map((r) => ({ ...r }))
  transposedKeys.value = {}
  activeSongId.value = songs.value[0].id
  isEditing.value = false
  showToast('Data & Rundown dikembalikan ke data awal')
}
</script>

<template>
  <div
    class="min-h-dvh flex flex-col transition-colors duration-200"
    :class="
      isStageMode
        ? 'bg-[#070d19] text-slate-100'
        : isFullVertical && !isEditing
          ? 'bg-white text-slate-900'
          : 'bg-slate-100 text-slate-900'
    "
  >
    <!-- ULTRA-SLIM TOP BAR (MODE FULL VERTIKAL) -->
    <header
      v-if="isFullVertical && !isEditing"
      class="sticky top-0 z-30 border-b backdrop-blur-md transition-colors"
      :class="
        isStageMode
          ? 'bg-[#090f1d]/95 border-slate-800/90 text-slate-100'
          : 'bg-white/95 border-slate-200/90 text-slate-900'
      "
    >
      <div class="max-w-2xl mx-auto px-2.5 h-11 flex items-center justify-between gap-1.5">
        <div class="flex items-center gap-1.5">
          <button
            id="btn-exit-full-vertical"
            type="button"
            @click="isFullVertical = false"
            class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold border cursor-pointer"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
            "
          >
            <Minimize2 class="w-3.5 h-3.5" />
            <span class="hidden xs:inline">Keluar</span>
          </button>

          <!-- Wake Lock active indicator -->
          <span
            v-if="wakeLockActive"
            class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold"
            :class="
              isStageMode
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-emerald-50 text-emerald-700'
            "
            title="Layar tetap menyala (Wake Lock aktif)"
          >
            <Eye class="w-3 h-3" />
            <span class="hidden sm:inline">Nyala</span>
          </span>
        </div>

        <div class="flex items-center gap-1">
          <!-- Auto-Scroll Play/Pause + Speed -->
          <div
            class="inline-flex items-center rounded-lg border p-0.5 text-[11px] font-bold"
            :class="
              isAutoScrolling
                ? isStageMode
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-sky-600 border-sky-600 text-white'
                : isStageMode
                  ? 'bg-slate-900 border-slate-700 text-slate-200'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
            "
          >
            <button
              id="btn-fv-autoscroll"
              type="button"
              @click="toggleAutoScroll"
              class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md cursor-pointer"
              title="Auto-Scroll pelan (Spasi)"
            >
              <Pause v-if="isAutoScrolling" class="w-3 h-3" />
              <Play v-else class="w-3 h-3" />
              <span class="hidden sm:inline">Scroll</span>
            </button>
            <button
              type="button"
              @click="cycleAutoScrollSpeed"
              class="px-1.5 py-0.5 rounded-md text-[10px] opacity-85 hover:opacity-100 cursor-pointer border-l"
              :class="isAutoScrolling ? 'border-white/25' : 'border-slate-500/25'"
              title="Ubah kecepatan Auto-Scroll"
            >
              {{ autoScrollSpeedLabel() }}
            </button>
          </div>

          <!-- Fretboard Toggle -->
          <button
            id="btn-fv-fretboard"
            type="button"
            @click="showFretboard = !showFretboard"
            class="p-1.5 rounded-lg border cursor-pointer"
            :class="
              showFretboard
                ? isStageMode
                  ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                  : 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
                : isStageMode
                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
            "
            title="Peta Fretboard Bass 4/5 Senar"
          >
            <Sliders class="w-3.5 h-3.5" />
          </button>

          <!-- Silent Pulse Toggle -->
          <button
            id="btn-fv-pulse"
            type="button"
            @click="showPulse = !showPulse"
            class="p-1.5 rounded-lg border cursor-pointer"
            :class="
              showPulse
                ? isStageMode
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-sky-600 border-sky-600 text-white'
                : isStageMode
                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
            "
            title="Visual Tempo & Tap BPM"
          >
            <Activity class="w-3.5 h-3.5" />
          </button>

          <!-- Font Size -->
          <div
            class="inline-flex items-center rounded-lg border p-0.5 text-[11px] font-bold"
            :class="isStageMode ? 'bg-slate-900 border-slate-700' : 'bg-slate-100 border-slate-200'"
          >
            <button
              type="button"
              @click="adjustFontSize(-1)"
              :disabled="fontSize <= 11"
              class="px-1.5 py-0.5 rounded-md disabled:opacity-35 cursor-pointer"
            >
              A-
            </button>
            <button
              type="button"
              @click="adjustFontSize(1)"
              :disabled="fontSize >= 24"
              class="px-1.5 py-0.5 rounded-md disabled:opacity-35 cursor-pointer"
            >
              A+
            </button>
          </div>

          <!-- Stage Mode -->
          <button
            type="button"
            @click="isStageMode = !isStageMode"
            class="p-1.5 rounded-lg border cursor-pointer"
            :class="
              isStageMode
                ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                : 'bg-slate-100 border-slate-200 text-slate-700'
            "
            title="Toggle Stage Mode"
          >
            <Sun v-if="isStageMode" class="w-3.5 h-3.5" />
            <Moon v-else class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>

    <!-- NORMAL TOP APP BAR -->
    <header
      v-else
      class="sticky top-0 z-30 border-b backdrop-blur-md transition-colors"
      :class="
        isStageMode
          ? 'bg-[#0b1324]/95 border-slate-800/90 text-slate-100'
          : 'bg-[#1e3a5f] border-[#162d4b] text-white shadow-sm'
      "
    >
      <div class="max-w-6xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <button
            v-if="activePage === 'songs'"
            id="btn-open-drawer"
            type="button"
            @click="showMobileDrawer = true"
            class="lg:hidden p-2 -ml-1 rounded-xl hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Buka Daftar Lagu"
          >
            <ListMusic class="w-5 h-5" />
          </button>

          <div class="flex items-center gap-2 min-w-0">
            <div
              class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 font-chord font-black text-xs tracking-tighter"
              :class="
                isStageMode
                  ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                  : 'bg-sky-400/20 text-sky-200 border border-sky-300/30'
              "
            >
              1·5
            </div>
            <div class="min-w-0">
              <h1 class="text-sm sm:text-base font-bold leading-tight truncate">
                Chord Lagu Sion Bass
              </h1>
              <p class="text-[11px] leading-tight truncate opacity-75 hidden sm:block">
                Notasi Angka Bass · Fretboard 4/5 Senar · Rundown Sync
              </p>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <div
            class="inline-flex items-center rounded-xl border p-0.5 text-xs font-bold"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-700/80'
                : 'bg-white/10 border-white/15'
            "
          >
            <button
              id="btn-font-dec"
              type="button"
              @click="adjustFontSize(-1)"
              :disabled="fontSize <= 11"
              class="px-2 py-1 rounded-lg hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
              title="Perkecil ukuran teks"
            >
              A-
            </button>
            <span class="px-1 text-[11px] font-chord opacity-80 hidden sm:inline tabular-nums">
              {{ fontSize }}
            </span>
            <button
              id="btn-font-inc"
              type="button"
              @click="adjustFontSize(1)"
              :disabled="fontSize >= 24"
              class="px-2 py-1 rounded-lg hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
              title="Perbesar ukuran teks"
            >
              A+
            </button>
          </div>

          <button
            id="btn-stage-mode"
            type="button"
            @click="isStageMode = !isStageMode"
            class="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
            :class="
              isStageMode
                ? 'bg-amber-400/15 border-amber-400/40 text-amber-300 hover:bg-amber-400/25'
                : 'bg-white/10 border-white/15 text-white hover:bg-white/20'
            "
            :title="isStageMode ? 'Matikan Stage Mode' : 'Aktifkan Stage Mode (Dark + Layar Nyala)'"
          >
            <Sun v-if="isStageMode" class="w-3.5 h-3.5" />
            <Moon v-else class="w-3.5 h-3.5" />
            <span class="hidden md:inline">{{ isStageMode ? 'Terang' : 'Stage' }}</span>
          </button>

          <button
            id="btn-open-cloud"
            type="button"
            @click="showCloudModal = true"
            class="relative inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
            :class="
              cloudConnected
                ? isStageMode
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100 hover:bg-emerald-500/30'
                : isStageMode
                  ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'bg-white/10 border-white/15 text-white hover:bg-white/20'
            "
            title="Sinkronisasi Cloud Supabase"
          >
            <Cloud v-if="cloudConnected" class="w-3.5 h-3.5" />
            <CloudOff v-else class="w-3.5 h-3.5 opacity-80" />
            <span class="hidden sm:inline">Cloud</span>
            <span
              v-if="cloudConnected"
              class="w-1.5 h-1.5 rounded-full bg-emerald-400"
              aria-hidden="true"
            ></span>
          </button>

          <button
            id="btn-open-backup"
            type="button"
            @click="showBackupModal = true"
            class="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white/10 border-white/15 text-white hover:bg-white/20'
            "
            title="Backup & Restore JSON"
          >
            <Download class="w-3.5 h-3.5" />
            <span class="hidden lg:inline">Backup</span>
          </button>
        </div>
      </div>

      <!-- PRIMARY PAGE NAVIGATION TABS -->
      <div
        class="border-t"
        :class="isStageMode ? 'border-slate-800/80 bg-[#09101f]' : 'border-white/10 bg-[#183152]'"
      >
        <div class="max-w-6xl mx-auto px-3 sm:px-5 flex items-center gap-1.5 py-1.5">
          <button
            id="nav-page-rundown"
            type="button"
            @click="activePage = 'rundown'; isEditing = false"
            class="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
            :class="
              activePage === 'rundown'
                ? isStageMode
                  ? 'bg-amber-400 text-slate-950 shadow-xs'
                  : 'bg-white text-[#1e3a5f] shadow-xs'
                : 'text-white/75 hover:text-white hover:bg-white/10'
            "
          >
            <ListOrdered class="w-3.5 h-3.5" />
            <span>Rundown</span>
            <span class="font-chord text-[11px] opacity-75">({{ rundown.length }})</span>
          </button>

          <button
            id="nav-page-songs"
            type="button"
            @click="activePage = 'songs'"
            class="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
            :class="
              activePage === 'songs'
                ? isStageMode
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'bg-white text-[#1e3a5f] shadow-xs'
                : 'text-white/75 hover:text-white hover:bg-white/10'
            "
          >
            <Music2 class="w-3.5 h-3.5" />
            <span>Daftar Lagu</span>
            <span class="font-chord text-[11px] opacity-75">({{ songs.length }})</span>
          </button>
        </div>
      </div>
    </header>

    <!-- ==================== PAGE: RUNDOWN ==================== -->
    <div
      v-if="activePage === 'rundown'"
      :class="
        isFullVertical && !isEditing
          ? 'flex-1 w-full'
          : 'flex-1 w-full max-w-2xl mx-auto p-3 sm:p-5'
      "
    >
      <RundownPage
        ref="rundownPageRef"
        :songs="songs"
        :rundown="rundown"
        :is-stage-mode="isStageMode"
        :font-size="fontSize"
        :notation-mode="notationMode"
        :smart-wrap="smartWrap"
        :transposed-keys="transposedKeys"
        :cloud-connected="cloudConnected"
        :cloud-busy="cloudBusy"
        :last-sync-text="lastSyncText"
        :full-vertical="isFullVertical && !isEditing"
        :show-fretboard="showFretboard"
        :show-pulse="showPulse"
        @update:rundown="rundown = $event"
        @update:notation-mode="notationMode = $event"
        @update:smart-wrap="smartWrap = $event"
        @update:full-vertical="isFullVertical = $event"
        @update:show-fretboard="showFretboard = $event"
        @update:show-pulse="showPulse = $event"
        @set-transpose="handleSetTranspose"
        @save-song-bpm="handleSaveSongBpm"
        @edit-song="editSongFromRundown"
        @open-add-song="showAddModal = true"
        @cloud-pull="pullRundownFromCloud({ force: true, silent: false })"
        @cloud-publish="publishRundownToCloud"
        @open-cloud="showCloudModal = true"
      />
    </div>

    <!-- ==================== PAGE: DAFTAR LAGU (FULL VERTIKAL VIEW) ==================== -->
    <div
      v-else-if="isFullVertical && !isEditing && activeSong"
      class="flex-1 w-full max-w-2xl mx-auto px-3.5 sm:px-6 pt-3 pb-10 space-y-3"
    >
      <div
        class="pb-2.5 border-b flex items-end justify-between gap-2"
        :class="isStageMode ? 'border-slate-800/90' : 'border-slate-200/90'"
      >
        <div class="min-w-0">
          <div class="text-[11px] font-bold uppercase tracking-wider opacity-70">
            Lagu Sion No. {{ activeSong.number }} · {{ activeSong.timeSignature || '4/4' }}
            <span v-if="activeSong.bpm" class="font-chord">· {{ activeSong.bpm }} BPM</span>
          </div>
          <h2 class="text-lg sm:text-xl font-extrabold leading-tight truncate mt-0.5">
            {{ activeSong.title }}
          </h2>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <select
            v-model="activeKey"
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
            @click="notationMode = notationMode === 'angka' ? 'huruf' : 'angka'"
            class="px-2 py-1 rounded-lg border font-chord text-xs font-extrabold cursor-pointer"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-700 text-sky-300'
                : 'bg-slate-100 border-slate-300 text-slate-800'
            "
          >
            {{ notationMode === 'angka' ? '123' : 'ABC' }}
          </button>
        </div>
      </div>

      <VisualPulseBar
        v-if="showPulse"
        :bpm="activeSong.bpm"
        :time-signature="activeSong.timeSignature || '4/4'"
        :is-stage-mode="isStageMode"
        :can-save-bpm="true"
        @save-bpm="handleSaveSongBpm({ songId: activeSong.id, bpm: $event })"
      />

      <BassFretboard
        v-if="showFretboard"
        :active-key="activeKey"
        :notation-mode="notationMode"
        :is-stage-mode="isStageMode"
      />

      <ChordSheetViewer
        :song="activeSong"
        :active-key="activeKey"
        :notation-mode="notationMode"
        :font-size="fontSize"
        :smart-wrap="smartWrap"
        :is-stage-mode="isStageMode"
        :full-vertical="true"
        :show-legend="false"
      />
    </div>

    <!-- ==================== PAGE: DAFTAR LAGU (NORMAL) ==================== -->
    <template v-else>
      <div
        class="lg:hidden sticky top-[98px] z-20 border-b px-3 py-2 transition-colors"
        :class="
          isStageMode
            ? 'bg-[#0b1324]/95 border-slate-800/80'
            : 'bg-white/95 border-slate-200/90'
        "
      >
        <div class="flex items-center gap-1.5 relative">
          <div class="relative flex-1 min-w-0">
            <Search class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
            <input
              id="input-search-mobile"
              v-model="searchQuery"
              @focus="showSearchDropdown = true"
              type="search"
              placeholder="Cari No. Sion / Judul..."
              class="w-full rounded-xl border pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500'
                  : 'bg-slate-100/80 border-slate-200 text-slate-900 placeholder:text-slate-400'
              "
            />

            <div
              v-if="showSearchDropdown && searchQuery.trim().length > 0"
              class="absolute left-0 right-0 top-full mt-1.5 rounded-xl border shadow-xl max-h-64 overflow-y-auto thin-scroll z-40"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700'
                  : 'bg-white border-slate-200'
              "
            >
              <div
                v-if="filteredSongs.length === 0"
                class="px-3.5 py-3 text-xs text-center space-y-2"
              >
                <p class="opacity-65">Lagu "{{ searchQuery }}" tidak ada di cache lokal.</p>
                <button
                  v-if="cloudConnected"
                  type="button"
                  @click="handleSearchCloud"
                  class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 text-white cursor-pointer"
                >
                  <Cloud class="w-3.5 h-3.5" />
                  Cari "{{ searchQuery }}" di Supabase
                </button>
              </div>
              <button
                v-for="s in filteredSongs"
                :key="s.id"
                type="button"
                @click="selectSong(s.id)"
                class="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left border-b last:border-b-0 transition-colors cursor-pointer"
                :class="
                  isStageMode
                    ? 'border-slate-800 hover:bg-slate-800'
                    : 'border-slate-100 hover:bg-sky-50'
                "
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <span
                    class="px-2 py-0.5 rounded-md font-chord text-xs font-bold shrink-0"
                    :class="
                      isStageMode
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'bg-slate-800 text-white'
                    "
                  >
                    {{ s.number }}
                  </span>
                  <span class="text-sm font-semibold truncate">{{ s.title }}</span>
                </div>
                <span class="text-[11px] font-chord opacity-65 shrink-0">Do={{ s.key }}</span>
              </button>
            </div>
          </div>

          <button
            v-if="cloudConnected"
            type="button"
            :disabled="cloudSearchBusy"
            @click="handleSearchCloud"
            class="p-2 rounded-xl border shrink-0 cursor-pointer"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-700 text-sky-300'
                : 'bg-sky-50 border-sky-200 text-sky-700'
            "
            title="Cari / Muat lagu dari Cloud Supabase"
          >
            <RefreshCw class="w-4 h-4" :class="cloudSearchBusy ? 'animate-spin' : ''" />
          </button>

          <button
            id="btn-add-song-mobile"
            type="button"
            @click="showAddModal = true"
            class="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shrink-0 shadow-xs cursor-pointer"
          >
            <Plus class="w-4 h-4" />
            <span>Lagu</span>
          </button>
        </div>

        <div v-if="sortedSongs.length > 0" class="flex items-center gap-1.5 mt-2 overflow-x-auto thin-scroll pb-0.5">
          <button
            v-for="s in sortedSongs.slice(0, 12)"
            :key="`pill-${s.id}`"
            type="button"
            @click="selectSong(s.id)"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border shrink-0 transition-colors cursor-pointer"
            :class="
              activeSong?.id === s.id
                ? isStageMode
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
                : isStageMode
                  ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            "
          >
            <span class="font-chord font-bold">{{ s.number }}</span>
            <span class="max-w-[130px] truncate">{{ s.title }}</span>
          </button>
        </div>
      </div>

      <!-- MAIN WORKSPACE -->
      <div class="flex-1 w-full max-w-6xl mx-auto flex min-h-0">
        <aside
          class="hidden lg:flex lg:flex-col w-80 shrink-0 border-r p-4 gap-3"
          :class="
            isStageMode
              ? 'bg-[#0a1120] border-slate-800/80'
              : 'bg-white/80 border-slate-200/90'
          "
        >
          <div class="flex items-center gap-2">
            <div class="relative flex-1">
              <Search class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
              <input
                id="input-search-desktop"
                v-model="searchQuery"
                @keyup.enter="cloudConnected && handleSearchCloud()"
                type="search"
                placeholder="Cari No. Sion / Judul..."
                class="w-full rounded-xl border pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                :class="
                  isStageMode
                    ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                "
              />
            </div>
            <button
              id="btn-add-song-desktop"
              type="button"
              @click="showAddModal = true"
              class="p-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition-colors cursor-pointer shrink-0"
              title="Tambah Lagu Baru"
            >
              <Plus class="w-5 h-5" />
            </button>
          </div>

          <div class="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider opacity-65 px-1">
            <span>Cache Lokal ({{ filteredSongs.length }})</span>
            <button
              v-if="cloudConnected"
              type="button"
              :disabled="cloudSearchBusy"
              @click="handleSearchCloud"
              class="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline normal-case font-bold cursor-pointer"
            >
              <RefreshCw class="w-3 h-3" :class="cloudSearchBusy ? 'animate-spin' : ''" />
              {{ searchQuery.trim() ? 'Cari di Cloud' : 'Muat Cloud' }}
            </button>
          </div>

          <div class="flex-1 overflow-y-auto thin-scroll space-y-1.5 pr-0.5">
            <div v-if="filteredSongs.length === 0" class="text-center py-8 px-3 text-xs space-y-2">
              <p class="opacity-65">Tidak ditemukan di cache lokal.</p>
              <button
                v-if="cloudConnected"
                type="button"
                @click="handleSearchCloud"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 text-white cursor-pointer"
              >
                <Cloud class="w-3.5 h-3.5" />
                Cari di Supabase
              </button>
            </div>

            <button
              v-for="s in filteredSongs"
              :key="s.id"
              type="button"
              @click="selectSong(s.id)"
              class="w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5"
              :class="
                activeSong?.id === s.id
                  ? isStageMode
                    ? 'bg-sky-500/15 border-sky-500/50 text-white shadow-xs'
                    : 'bg-[#1e3a5f] border-[#1e3a5f] text-white shadow-sm'
                  : isStageMode
                    ? 'bg-slate-900/50 border-slate-800/80 text-slate-300 hover:bg-slate-900 hover:border-slate-700'
                    : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
              "
            >
              <span
                class="px-2 py-0.5 rounded-lg font-chord text-xs font-extrabold shrink-0 mt-0.5"
                :class="
                  activeSong?.id === s.id
                    ? isStageMode
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-sky-400/25 text-sky-100'
                    : isStageMode
                      ? 'bg-slate-800 text-sky-300'
                      : 'bg-slate-100 text-slate-800'
                "
              >
                {{ s.number }}
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-sm font-bold leading-snug truncate">{{ s.title }}</div>
                <div class="text-[11px] font-chord opacity-75 mt-0.5">
                  Do = {{ s.key }} · {{ s.timeSignature || '4/4' }}
                  <span v-if="s.bpm">· {{ s.bpm }} BPM</span>
                </div>
              </div>
            </button>
          </div>
        </aside>

        <main class="flex-1 min-w-0 p-3 sm:p-5 lg:p-6" @click="showSearchDropdown = false">
          <div
            v-if="!activeSong"
            class="rounded-2xl border p-8 text-center space-y-3"
            :class="
              isStageMode
                ? 'bg-slate-900 border-slate-800'
                : 'bg-white border-slate-200'
            "
          >
            <Music2 class="w-10 h-10 mx-auto opacity-40" />
            <p class="text-sm font-semibold">Belum ada lagu di daftar.</p>
            <button
              type="button"
              @click="showAddModal = true"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 text-white cursor-pointer"
            >
              <Plus class="w-4 h-4" />
              Tambah Lagu Baru
            </button>
          </div>

          <InteractiveChordEditor
            v-else-if="isEditing"
            :song="activeSong"
            :is-stage-mode="isStageMode"
            :notation-mode="notationMode"
            @save="handleSaveEdit"
            @cancel="isEditing = false"
            @delete="handleDeleteSong"
          />

          <div v-else class="space-y-3">
            <div
              class="rounded-2xl border p-4 sm:p-5 space-y-3.5 transition-colors"
              :class="
                isStageMode
                  ? 'bg-slate-900/95 border-slate-800'
                  : 'bg-white border-slate-200/90 shadow-sm shadow-slate-900/5'
              "
            >
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0 space-y-1 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      class="inline-flex items-center px-2.5 py-0.5 rounded-lg font-chord text-xs font-extrabold"
                      :class="
                        isStageMode
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                          : 'bg-[#1e3a5f] text-white'
                      "
                    >
                      Lagu Sion No. {{ activeSong.number }}
                    </span>
                    <span
                      class="inline-flex items-center px-2 py-0.5 rounded-lg font-chord text-xs font-semibold border"
                      :class="
                        isStageMode
                          ? 'bg-slate-950 border-slate-800 text-slate-300'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      "
                    >
                      {{ activeSong.timeSignature || '4/4' }}
                    </span>
                    <span
                      v-if="semitoneOffset !== 0"
                      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold"
                      :class="
                        isStageMode
                          ? 'bg-amber-400/15 text-amber-300'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      "
                    >
                      Asli: {{ activeSong.key }} ({{ semitoneOffset > 0 ? '+' : '' }}{{ semitoneOffset }})
                    </span>
                  </div>
                  <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                    {{ activeSong.title }}
                  </h2>
                </div>

                <div class="flex items-center gap-1.5 shrink-0">
                  <button
                    id="btn-song-full-vertical"
                    type="button"
                    @click="isFullVertical = true"
                    class="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
                    :class="
                      isStageMode
                        ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    "
                    title="Tampilan Full Vertikal"
                  >
                    <Maximize2 class="w-3.5 h-3.5" />
                    <span class="hidden sm:inline">Full</span>
                  </button>
                  <button
                    id="btn-add-to-rundown"
                    type="button"
                    @click="addActiveSongToRundown"
                    class="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
                    :class="
                      isStageMode
                        ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    "
                    title="Masukkan lagu ini ke urutan Rundown"
                  >
                    <ListOrdered class="w-3.5 h-3.5" />
                    <span>+ Rundown</span>
                  </button>
                  <button
                    id="btn-enter-edit"
                    type="button"
                    @click="isEditing = true"
                    class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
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
              </div>

              <div
                class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t"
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
                      id="btn-transpose-down"
                      type="button"
                      @click="stepTranspose(-1)"
                      class="p-1.5 rounded-lg transition-colors cursor-pointer"
                      title="Turunkan ½ nada"
                    >
                      <ChevronLeft class="w-4 h-4" />
                    </button>

                    <label class="inline-flex items-center px-1.5 gap-1 text-xs font-bold">
                      <span class="opacity-65">Do =</span>
                      <select
                        id="select-key"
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
                      id="btn-transpose-up"
                      type="button"
                      @click="stepTranspose(1)"
                      class="p-1.5 rounded-lg transition-colors cursor-pointer"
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
                    :class="isStageMode ? 'text-sky-400' : 'text-sky-700'"
                  >
                    <RotateCcw class="w-3.5 h-3.5" />
                    Reset
                  </button>
                </div>

                <div class="flex items-center gap-1.5 flex-wrap">
                  <div
                    class="inline-flex p-0.5 rounded-xl border text-xs font-bold"
                    :class="
                      isStageMode
                        ? 'bg-slate-950 border-slate-800'
                        : 'bg-slate-100 border-slate-200'
                    "
                    role="group"
                    aria-label="Mode Notasi Chord"
                  >
                    <button
                      id="btn-mode-angka"
                      type="button"
                      @click="notationMode = 'angka'"
                      class="px-2.5 py-1.5 rounded-lg transition-all cursor-pointer"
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
                      id="btn-mode-huruf"
                      type="button"
                      @click="notationMode = 'huruf'"
                      class="px-2.5 py-1.5 rounded-lg transition-all cursor-pointer"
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

                  <button
                    type="button"
                    @click="showFretboard = !showFretboard"
                    class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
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
                    <Sliders class="w-3.5 h-3.5" />
                    <span>Fret</span>
                  </button>

                  <button
                    type="button"
                    @click="showPulse = !showPulse"
                    class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
                    :class="
                      showPulse
                        ? isStageMode
                          ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                          : 'bg-sky-600 border-sky-600 text-white'
                        : isStageMode
                          ? 'bg-slate-950 border-slate-700 text-slate-300'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                    "
                    title="Visual Pulse & Tap Tempo"
                  >
                    <Activity class="w-3.5 h-3.5" />
                    <span>{{ activeSong.bpm || 'BPM' }}</span>
                  </button>

                  <button
                    id="btn-toggle-wrap"
                    type="button"
                    @click="smartWrap = !smartWrap"
                    class="p-2 rounded-xl border transition-colors cursor-pointer"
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
            </div>

            <VisualPulseBar
              v-if="showPulse"
              :bpm="activeSong.bpm"
              :time-signature="activeSong.timeSignature || '4/4'"
              :is-stage-mode="isStageMode"
              :can-save-bpm="true"
              @save-bpm="handleSaveSongBpm({ songId: activeSong.id, bpm: $event })"
            />

            <BassFretboard
              v-if="showFretboard"
              :active-key="activeKey"
              :notation-mode="notationMode"
              :is-stage-mode="isStageMode"
            />

            <ChordSheetViewer
              :song="activeSong"
              :active-key="activeKey"
              :notation-mode="notationMode"
              :font-size="fontSize"
              :smart-wrap="smartWrap"
              :is-stage-mode="isStageMode"
            />
          </div>
        </main>
      </div>
    </template>

    <!-- MOBILE SLIDE-OVER SONG LIST DRAWER -->
    <Transition name="fade">
      <div
        v-if="showMobileDrawer"
        class="fixed inset-0 z-50 lg:hidden flex bg-slate-950/60 backdrop-blur-xs"
        @click.self="showMobileDrawer = false"
      >
        <div
          class="w-[86vw] max-w-xs h-full flex flex-col border-r shadow-2xl"
          :class="
            isStageMode
              ? 'bg-[#0b1324] border-slate-800 text-slate-100'
              : 'bg-white border-slate-200 text-slate-900'
          "
        >
          <div
            class="flex items-center justify-between px-4 py-3.5 border-b"
            :class="isStageMode ? 'border-slate-800' : 'border-slate-200'"
          >
            <div>
              <h2 class="text-sm font-bold">Daftar Lagu Sion</h2>
              <p class="text-[11px] opacity-65">{{ songs.length }} lagu tersimpan lokal</p>
            </div>
            <button
              type="button"
              @click="showMobileDrawer = false"
              class="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X class="w-5 h-5" />
            </button>
          </div>

          <div class="p-3 border-b space-y-2" :class="isStageMode ? 'border-slate-800' : 'border-slate-100'">
            <button
              type="button"
              @click="showMobileDrawer = false; showAddModal = true"
              class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
            >
              <Plus class="w-4 h-4" />
              Tambah Lagu Baru
            </button>
            <button
              v-if="cloudConnected"
              type="button"
              @click="handleSearchCloud"
              class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer"
              :class="
                isStageMode
                  ? 'bg-slate-900 border-slate-700 text-sky-300'
                  : 'bg-sky-50 border-sky-200 text-sky-800'
              "
            >
              <Cloud class="w-3.5 h-3.5" />
              Muat Katalog dari Supabase
            </button>
          </div>

          <div class="flex-1 overflow-y-auto thin-scroll p-3 space-y-1.5">
            <button
              v-for="s in sortedSongs"
              :key="`drawer-${s.id}`"
              type="button"
              @click="selectSong(s.id)"
              class="w-full text-left p-2.5 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-colors"
              :class="
                activeSong?.id === s.id
                  ? isStageMode
                    ? 'bg-sky-500/15 border-sky-500/50 text-white'
                    : 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
                  : isStageMode
                    ? 'bg-slate-900/60 border-slate-800 text-slate-300'
                    : 'bg-slate-50 border-slate-200/80 text-slate-700'
              "
            >
              <span
                class="px-2 py-0.5 rounded-md font-chord text-xs font-extrabold shrink-0 mt-0.5"
                :class="
                  activeSong?.id === s.id
                    ? isStageMode
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-sky-400/25 text-sky-100'
                    : isStageMode
                      ? 'bg-slate-800 text-sky-300'
                      : 'bg-white text-slate-800'
                "
              >
                {{ s.number }}
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-sm font-bold leading-snug truncate">{{ s.title }}</div>
                <div class="text-[11px] font-chord opacity-75 mt-0.5">
                  Do = {{ s.key }} · {{ s.timeSignature || '4/4' }}
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- MODALS -->
    <SongFormModal
      v-if="showAddModal"
      :is-stage-mode="isStageMode"
      @close="showAddModal = false"
      @create="handleCreateSong"
    />

    <BackupModal
      v-if="showBackupModal"
      :songs="songs"
      :rundown="rundown"
      :is-stage-mode="isStageMode"
      @close="showBackupModal = false"
      @import="handleImportSongs"
      @reset="handleResetSeed"
    />

    <CloudSyncModal
      v-if="showCloudModal"
      :config="sbConfig"
      :is-stage-mode="isStageMode"
      :last-sync-text="lastSyncText"
      :song-count="songs.length"
      :rundown-count="rundown.length"
      @close="showCloudModal = false"
      @save-config="handleSaveCloudConfig"
      @pull-rundown="pullRundownFromCloud({ force: true, silent: false })"
      @publish-all="publishAllLocalToCloud"
      @disconnect="handleDisconnectCloud"
    />

    <!-- TOAST FEEDBACK -->
    <Transition name="fade">
      <div
        v-if="toastMessage"
        class="fixed bottom-16 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-lg border"
        :class="
          isStageMode
            ? 'bg-slate-800 border-slate-700 text-emerald-300'
            : 'bg-slate-900 border-slate-800 text-white'
        "
      >
        <CheckCircle2 class="w-4 h-4 text-emerald-400 shrink-0" />
        <span>{{ toastMessage }}</span>
      </div>
    </Transition>
  </div>
</template>
