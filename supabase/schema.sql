-- ============================================================================
-- Chord Lagu Sion Bass — Supabase Schema (Prefix tabel: chord-)
-- Project: https://anedauitgkxdcwlkdykx.supabase.co
-- Jalankan SQL ini 1x di Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Tabel katalog penuh lagu (di-load on-demand saat dicari / disusun)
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

-- Tambahan aman jika tabel "chord-lagu" sudah pernah dibuat sebelumnya:
alter table public."chord-lagu" add column if not exists bpm integer;
alter table public."chord-lagu" add column if not exists notes text default '';

create index if not exists idx_chord_lagu_number on public."chord-lagu" (number);
create index if not exists idx_chord_lagu_title on public."chord-lagu" (title);

-- 2. Tabel snapshot 1 baris Rundown Aktif (HANYA 1 BARIS INI yang di-load saat HP buka app!)
create table if not exists public."chord-rundown" (
  id text primary key default 'default',
  title text not null default 'Rundown Ibadah',
  version bigint not null default 1,
  items jsonb not null default '[]'::jsonb,
  songs_snapshot jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Aktifkan Row Level Security (RLS)
alter table public."chord-lagu" enable row level security;
alter table public."chord-rundown" enable row level security;

-- Policy akses tim musik gereja (baca & tulis lewat Anon Key)
drop policy if exists "chord_lagu_public_read" on public."chord-lagu";
create policy "chord_lagu_public_read"
  on public."chord-lagu" for select
  using (true);

drop policy if exists "chord_lagu_public_write" on public."chord-lagu";
create policy "chord_lagu_public_write"
  on public."chord-lagu" for all
  using (true)
  with check (true);

drop policy if exists "chord_rundown_public_read" on public."chord-rundown";
create policy "chord_rundown_public_read"
  on public."chord-rundown" for select
  using (true);

drop policy if exists "chord_rundown_public_write" on public."chord-rundown";
create policy "chord_rundown_public_write"
  on public."chord-rundown" for all
  using (true)
  with check (true);

-- Data awal (Seed Data: Lagu Sion No. 517, No. 520 & No. 206 + Rundown default)
insert into public."chord-lagu" (id, number, title, key, time_signature, content)
values
  (
    'ls-517',
    '517',
    'Dengar Ya Tuhan',
    'D',
    '4/4',
    E'1      7. 1.    4. 3. 2. 5. 1\nDengar ya Tuhan kami berdo. a\n6.     7.   3.     2.     5\nPenuhi kami dengan rahmat-Mu\n5.         5.   5.     5\nT''rangilah kami dengan kasih-Mu\n1.    2. 3. 4.  5. 5.   1\nSabat i. ni ka. mi berbahagia\n4. 5. 1\na     min'
  ),
  (
    'ls-520',
    '520',
    'Sekarang Ya Tuhan',
    'Db',
    '4/4',
    E'1              2           5              1\nTuhan doa kami, bebaskan pikiran kami\n6              2        5                 1\nDari kesibukan dunia, datang menghadap takhta-Mu\n4                  1      6           2      5\nUbahlah jiwa raga kami, oleh kasih karunia-Mu\n1                2             5                1\nSaat ini t''rimalah umat-Mu, yang bersatu berdoa pada-Mu'
  ),
  (
    'ls-206',
    '206',
    'Marilah Orang Berdosa',
    'G',
    '4/4',
    E'  1          4       1\nMarilah, orang berdosa,\n              5\nCari rahmat Tuhan\n  1            4         1\nJikalau engkau percaya,\n          5         1\nEngkau dis''lamatkan\n\nReff:\n1            4\nPercayalah pada Yesus,\n1          5\nPercaya s''karang\n1             4\nTuhan Yesus mau s''lamatkan,\n  5          1\nS''lamatkan s''karang'
  )
on conflict (id) do nothing;

insert into public."chord-rundown" (id, title, version, items, songs_snapshot)
values (
  'default',
  'Rundown Ibadah',
  1,
  '[{"id":"rd-1","order":1,"label":"Lagu Doa / Pembukaan","songId":"ls-520","pinned":true},{"id":"rd-2","order":2,"label":"Lagu Pujian","songId":"ls-206","pinned":false}]'::jsonb,
  (select coalesce(jsonb_agg(jsonb_build_object(
    'id', id,
    'number', number,
    'title', title,
    'key', key,
    'timeSignature', time_signature,
    'content', content,
    'updatedAt', updated_at
  )), '[]'::jsonb) from public."chord-lagu" where id in ('ls-520', 'ls-206'))
)
on conflict (id) do nothing;
