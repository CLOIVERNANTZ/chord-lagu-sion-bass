# Chord Lagu Sion Bass

Aplikasi web responsif (*mobile-first*) untuk menampilkan, mentranspose, mengedit chord bass notasi angka di atas lirik **Lagu Sion Lengkap Indonesia**, dan mengatur **Rundown Ibadah** dengan sinkronisasi **Supabase (Rundown-First)**.

## Fitur Utama
- **Halaman Rundown (`Prev` / `Next`)**: Urutan lagu berbasis angka custom (`1, 2, 3, ...`), template cepat 6 slot ibadah, kunci slot **Tetap** vs **Ubah** untuk rotasi mingguan, dan pratinjau lagu berikutnya.
- **Tampilan Monospace Presisi**: Angka bass tebal & kontras tepat di atas suku kata lirik, dengan *Smart Paired Wrapping* agar tidak terpotong di layar HP.
- **Auto-Convert Notasi Angka ↔ Chord Huruf & Transpose**: Mendukung 12 nada dasar (`C`–`B`), simbol `6m`, `5/7`, `#4`, dll., plus panduan tangga nada (`Do = ...`).
- **Editor Interaktif Ramah HP**: Mode Visual (ketuk & geser `←`/`→` per kolom) dan Mode Teks Monospace lengkap dengan tombol pintas `1, 2, 3, 4, #4, 5, 6, 7, /`.
- **Stage Mode (Dark Mode) & Pengatur Font (`A-` / `A+`)**: Nyaman dibaca saat pelayanan di panggung/gereja.
- **Supabase Cloud Sync (Hemat Beban Server / Rundown-First)**:
  - Menggunakan 2 tabel berawalan `chord-`: **`chord-lagu`** (katalog penuh, *lazy-load* saat dicari) dan **`chord-rundown`** (1 baris snapshot ~6 lagu rundown yang dimuat saat HP dibuka).
  - Simpan otomatis di `localStorage` + Backup **Export/Import JSON**.

## Setup Supabase (1 Kali)
Jalankan isi [supabase/schema.sql](./supabase/schema.sql) di **Supabase Dashboard → SQL Editor → Run** untuk membuat tabel `"chord-lagu"` dan `"chord-rundown"`.

## Menjalankan Lokal
```bash
npm install
npm run dev
```

## Build Produksi
```bash
npm run build
```
