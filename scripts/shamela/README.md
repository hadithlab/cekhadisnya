# Mengambil teks kitab dari Maktabah Syamilah 4

Syamilah 4 menyimpan teks semua kitab dalam indeks Lucene di
`~/Library/Application Support/Shamela/database/store/page` (Mac) — bukan di berkas `.db` per kitab
(berkas itu hanya berisi daftar halaman dan daftar isi).

1. Salin folder `store` ke folder biasa (mis. `~/Downloads/Syamilah-cekhadisnya/store`).
2. Ambil halaman kitab yang diinginkan (hanya Python 3, tanpa pustaka tambahan; ±2 menit untuk seluruh indeks):
   ```
   python3 scripts/shamela/extract_books.py ~/Downloads/Syamilah-cekhadisnya/store/page hasil 25794 21795
   ```
   Hasilnya `hasil/25794.<segmen>.jsonl` dst. (satu baris per halaman: badan teks dan catatan kaki).
   Bila halaman satu kitab tersebar di beberapa segmen, gabungkan dulu: `cat hasil/25794.*.jsonl > 25794.jsonl`.
3. Ubah menjadi data aplikasi:
   ```
   node scripts/convert-shamela.mjs ahmad  25794.jsonl [berkas OpenITI Musnad, untuk pembagian bab]
   node scripts/convert-shamela.mjs darimi 21795.jsonl [berkas OpenITI Darimi]
   ```

Nomor kitab Syamilah: Musnad Ahmad ط الرسالة = 25794, Sunan ad-Darimi ت حسين أسد = 21795.
