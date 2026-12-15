// Lightweight zero-dependency Supabase PostgREST client
// Tables (all prefixed with `chord-`):
//   - "chord-lagu"    : full song catalog (lazy-loaded on search)
//   - "chord-rundown" : single-row active rundown snapshot (loaded first on startup)

const STORAGE_KEY_CONFIG = 'chord-lagu-sion-bass:supabase-config:v1'
const STORAGE_KEY_RD_VERSION = 'chord-lagu-sion-bass:rundown-version:v1'

export const TABLE_SONGS = 'chord-lagu'
export const TABLE_RUNDOWN = 'chord-rundown'

// Default public Supabase project (Anon / publishable key — safe for frontend client use)
export const DEFAULT_SUPABASE_URL = 'https://anedauitgkxdcwlkdykx.supabase.co'
export const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFuZWRhdWl0Z2t4ZGN3bGtkeWt4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5MTg4OTgsImV4cCI6MjA5NTQ5NDg5OH0.5nKhH3bp_bI3sKqKlXRV_qn5NjSK6-JKwu-K5u5MVJc'

export const SUPABASE_SETUP_SQL = `-- Jalankan 1x di Supabase Dashboard -> SQL Editor -> Run
create table if not exists public."chord-lagu" (
  id text primary key,
  number text not null,
  title text not null,
  key text not null default 'C',
  time_signature text not null default '4/4',
  bpm integer,
  notes text default '',
  content text not null,
  updated_at timestamptz not null default now()
);
alter table public."chord-lagu" add column if not exists bpm integer;
alter table public."chord-lagu" add column if not exists notes text default '';
create index if not exists idx_chord_lagu_number on public."chord-lagu" (number);
create index if not exists idx_chord_lagu_title on public."chord-lagu" (title);

create table if not exists public."chord-rundown" (
  id text primary key default 'default',
  title text not null default 'Rundown Ibadah',
  version bigint not null default 1,
  items jsonb not null default '[]'::jsonb,
  songs_snapshot jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public."chord-lagu" enable row level security;
alter table public."chord-rundown" enable row level security;

drop policy if exists "chord_lagu_public_read" on public."chord-lagu";
create policy "chord_lagu_public_read" on public."chord-lagu" for select using (true);
drop policy if exists "chord_lagu_public_write" on public."chord-lagu";
create policy "chord_lagu_public_write" on public."chord-lagu" for all using (true) with check (true);

drop policy if exists "chord_rundown_public_read" on public."chord-rundown";
create policy "chord_rundown_public_read" on public."chord-rundown" for select using (true);
drop policy if exists "chord_rundown_public_write" on public."chord-rundown";
create policy "chord_rundown_public_write" on public."chord-rundown" for all using (true) with check (true);`

function cleanUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '')
}

export function getEnvSupabaseConfig() {
  const url = cleanUrl(import.meta?.env?.VITE_SUPABASE_URL || '')
  const anonKey = String(import.meta?.env?.VITE_SUPABASE_ANON_KEY || '').trim()
  if (url && anonKey) {
    return { url, anonKey, source: 'env' }
  }
  return null
}

export function loadSupabaseConfig() {
  // 1. Check URL query params (?sb_url=...&sb_key=...) for custom project override
  if (typeof window !== 'undefined' && window.location?.search) {
    try {
      const params = new URLSearchParams(window.location.search)
      const qUrl = cleanUrl(params.get('sb_url'))
      const qKey = String(params.get('sb_key') || '').trim()
      if (qUrl && qKey) {
        saveSupabaseConfig({ url: qUrl, anonKey: qKey })
        const cleanHref = window.location.origin + window.location.pathname + window.location.hash
        window.history.replaceState({}, '', cleanHref)
        return { url: qUrl, anonKey: qKey, source: 'local' }
      }
    } catch {
      // Ignore
    }
  }

  // 2. Check Vite build-time env vars
  const envCfg = getEnvSupabaseConfig()
  if (envCfg) return envCfg

  // 3. Check localStorage override (supports explicit disconnect with { disconnected: true })
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CONFIG)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed?.disconnected) {
        return { url: '', anonKey: '', source: 'none' }
      }
      if (parsed?.url && parsed?.anonKey) {
        return { url: cleanUrl(parsed.url), anonKey: String(parsed.anonKey).trim(), source: 'local' }
      }
    }
  } catch {
    // Ignore
  }

  // 4. Built-in default project config so published app connects automatically on every phone
  if (DEFAULT_SUPABASE_URL && DEFAULT_SUPABASE_ANON_KEY) {
    return {
      url: DEFAULT_SUPABASE_URL,
      anonKey: DEFAULT_SUPABASE_ANON_KEY,
      source: 'default',
    }
  }

  return { url: '', anonKey: '', source: 'none' }
}

export function saveSupabaseConfig({ url, anonKey }) {
  const cfg = { url: cleanUrl(url), anonKey: String(anonKey || '').trim() }
  try {
    if (!cfg.url || !cfg.anonKey) {
      window.localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify({ disconnected: true }))
    } else {
      window.localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(cfg))
    }
  } catch {
    // Ignore
  }
  return cfg
}

export function getCachedRundownVersion() {
  try {
    return Number(window.localStorage.getItem(STORAGE_KEY_RD_VERSION) || 0)
  } catch {
    return 0
  }
}

export function setCachedRundownVersion(ver) {
  try {
    window.localStorage.setItem(STORAGE_KEY_RD_VERSION, String(ver || 0))
  } catch {
    // Ignore
  }
}

export function isSupabaseConfigured(cfg) {
  return Boolean(cfg && cfg.url && cfg.anonKey && /^https?:\/\//i.test(cfg.url))
}

function buildHeaders(cfg, extra = {}) {
  return {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${cfg.anonKey}`,
    'Content-Type': 'application/json',
    ...extra,
  }
}

async function sbRequest(cfg, path, options = {}) {
  if (!isSupabaseConfigured(cfg)) {
    throw new Error('Supabase belum dikonfigurasi.')
  }
  const res = await fetch(`${cleanUrl(cfg.url)}/rest/v1/${path}`, {
    ...options,
    headers: buildHeaders(cfg, options.headers || {}),
  })
  const text = await res.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (!res.ok) {
    const msg =
      (data && typeof data === 'object' && (data.message || data.hint || data.error_description)) ||
      `HTTP ${res.status}`
    throw new Error(msg)
  }
  return data
}

function dbRowToSong(row) {
  return {
    id: String(row.id),
    number: String(row.number ?? ''),
    title: String(row.title ?? 'Tanpa Judul'),
    key: String(row.key ?? 'C'),
    timeSignature: String(row.time_signature ?? row.timeSignature ?? '4/4'),
    bpm: row.bpm ? Number(row.bpm) : '',
    notes: String(row.notes ?? ''),
    content: String(row.content ?? ''),
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
  }
}

function songToDbRow(song, includeExtras = true) {
  const base = {
    id: String(song.id),
    number: String(song.number ?? '0'),
    title: String(song.title ?? 'Tanpa Judul'),
    key: String(song.key ?? 'C'),
    time_signature: String(song.timeSignature ?? '4/4'),
    content: String(song.content ?? ''),
    updated_at: song.updatedAt || new Date().toISOString(),
  }
  if (includeExtras) {
    const parsedBpm = Number(song.bpm)
    base.bpm = parsedBpm >= 40 && parsedBpm <= 220 ? parsedBpm : null
    base.notes = String(song.notes ?? '').trim()
  }
  return base
}

/**
 * Step 1 of Rundown-First Sync: ultra-tiny metadata check (~60 bytes) on "chord-rundown".
 */
export async function fetchRundownMeta(cfg) {
  const rows = await sbRequest(
    cfg,
    `${TABLE_RUNDOWN}?id=eq.default&select=version,updated_at&limit=1`
  )
  if (!Array.isArray(rows) || rows.length === 0) return null
  return {
    version: Number(rows[0].version) || 0,
    updatedAt: rows[0].updated_at || null,
  }
}

/**
 * Step 2 of Rundown-First Sync: fetches ONLY the active rundown + ~6 songs snapshot (~3 KB).
 */
export async function fetchActiveRundown(cfg, { force = false } = {}) {
  if (!force) {
    const meta = await fetchRundownMeta(cfg)
    if (!meta) return { changed: false, empty: true }
    const localVer = getCachedRundownVersion()
    if (localVer > 0 && meta.version === localVer) {
      return { changed: false, version: meta.version, updatedAt: meta.updatedAt }
    }
  }

  const rows = await sbRequest(
    cfg,
    `${TABLE_RUNDOWN}?id=eq.default&select=id,title,version,items,songs_snapshot,updated_at&limit=1`
  )
  if (!Array.isArray(rows) || rows.length === 0) {
    return { changed: false, empty: true }
  }

  const row = rows[0]
  const version = Number(row.version) || Date.now()
  const items = Array.isArray(row.items) ? row.items : []
  const songs = Array.isArray(row.songs_snapshot) ? row.songs_snapshot.map(dbRowToSong) : []

  setCachedRundownVersion(version)

  return {
    changed: true,
    version,
    updatedAt: row.updated_at,
    items,
    songs,
  }
}

/**
 * Publishes the current Rundown + embedded snapshot of ONLY its songs into "chord-rundown"
 * and upserts those songs into "chord-lagu".
 */
export async function publishActiveRundown(cfg, rundownItems, allLocalSongs) {
  const songMap = new Map(allLocalSongs.map((s) => [s.id, s]))
  const referencedSongs = []
  const seen = new Set()

  for (const slot of rundownItems) {
    if (slot.songId && !seen.has(slot.songId)) {
      const found = songMap.get(slot.songId)
      if (found) {
        referencedSongs.push(found)
        seen.add(slot.songId)
      }
    }
  }

  if (referencedSongs.length > 0) {
    await upsertSongsBatch(cfg, referencedSongs)
  }

  const nextVersion = Date.now()
  const payload = {
    id: 'default',
    title: 'Rundown Ibadah',
    version: nextVersion,
    items: rundownItems,
    songs_snapshot: referencedSongs,
    updated_at: new Date().toISOString(),
  }

  await sbRequest(cfg, `${TABLE_RUNDOWN}?on_conflict=id`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(payload),
  })

  setCachedRundownVersion(nextVersion)
  return { version: nextVersion, songCount: referencedSongs.length, slotCount: rundownItems.length }
}

function isMissingColumnError(err) {
  const msg = String(err?.message || '').toLowerCase()
  return msg.includes('column') || msg.includes('bpm') || msg.includes('notes') || msg.includes('pgrst204')
}

export async function upsertSongCloud(cfg, song) {
  try {
    await sbRequest(cfg, `${TABLE_SONGS}?on_conflict=id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(songToDbRow(song, true)),
    })
  } catch (err) {
    if (isMissingColumnError(err)) {
      await sbRequest(cfg, `${TABLE_SONGS}?on_conflict=id`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(songToDbRow(song, false)),
      })
      return
    }
    throw err
  }
}

export async function upsertSongsBatch(cfg, songsList) {
  if (!songsList || songsList.length === 0) return
  try {
    await sbRequest(cfg, `${TABLE_SONGS}?on_conflict=id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(songsList.map((s) => songToDbRow(s, true))),
    })
  } catch (err) {
    if (isMissingColumnError(err)) {
      await sbRequest(cfg, `${TABLE_SONGS}?on_conflict=id`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(songsList.map((s) => songToDbRow(s, false))),
      })
      return
    }
    throw err
  }
}

export async function deleteSongCloud(cfg, songId) {
  await sbRequest(cfg, `${TABLE_SONGS}?id=eq.${encodeURIComponent(songId)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  })
}

export async function searchSongsCloud(cfg, query = '', limit = 30) {
  const q = String(query || '').trim()
  const filter = q
    ? `&or=(number.ilike.${encodeURIComponent(`*${q.replace(/[*,()]/g, '')}*`)},title.ilike.${encodeURIComponent(`*${q.replace(/[*,()]/g, '')}*`)})`
    : ''
  const endpoint = `${TABLE_SONGS}?select=*${filter}&order=number.asc&limit=${limit}`
  const rows = await sbRequest(cfg, endpoint)
  return Array.isArray(rows) ? rows.map(dbRowToSong) : []
}

export async function testSupabaseConnection(cfg) {
  await sbRequest(cfg, `${TABLE_RUNDOWN}?select=id,version&limit=1`)
  await sbRequest(cfg, `${TABLE_SONGS}?select=id&limit=1`)
  return true
}
