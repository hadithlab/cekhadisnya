# cekhadisnya

**Hadis ini ada di kitab apa?** Pengguna mengunggah screenshot atau mengetik teks hadis (Arab maupun terjemahan Indonesia). Aplikasi lalu mencarinya di 20 kitab hadis dan menampilkan kitab, nomor, bab, derajat, serta rujukan siap salin.

Data awal berasal dari [fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api) (Unlicense; 10 kitab), teks berharakat **Maktabah Syamilah 4** untuk Musnad Ahmad (ed. ar-Risalah, no. Syamilah 25794, dengan derajat Syu'aib al-Arna'uth) dan Sunan ad-Darimi (ed. Husain Salim Asad, no. Syamilah 21795, dengan derajat muhaqqiq) — cara mengambilnya di `scripts/shamela/README.md`, dan [AhmedBaset/hadith-json](https://github.com/AhmedBaset/hadith-json) (sunnah.com; 5 kitab kumpulan). Terjemahan Indonesia yang kosong atau bergeser dilengkapi dari [gadingnst/hadith-api](https://github.com/gadingnst/hadith-api) dengan mencocokkan teks Arabnya. Ditambah Shahih Ibnu Hibban, Shahih Ibnu Khuzaimah, dan al-Mu'jam al-Awsath dari Maktabah Syamilah 4. Semuanya **sudah disertakan di repositori** (folder `data/hadith`, 17 berkas `.json.gz`, ±19 MB; rincian di `data/hadith/README.md`), jadi impor tidak bergantung pada unduhan dari internet. Tim editor kemudian bisa memperbaikinya lewat dashboard.

> Panduan memasang ke internet ada di **[DEPLOY.md](DEPLOY.md)**. Ringkasnya: buat proyek Supabase, unggah kode ke GitHub, deploy di Vercel dengan satu variabel (`DATABASE_URL`), lalu buka **`/setup`** di situs untuk membuat tabel, akun admin, dan mengimpor 20 kitab lewat tombol.

## Fitur

**Situs publik** (responsif: tab bawah di HP, menu atas di desktop)
- Unggah screenshot (pilih file, kamera HP, seret-lepas, atau Ctrl+V). Gambar diperkecil di peramban, dibaca oleh model vision (Gemini atau Claude), lalu **tidak disimpan**.
- Pangkas gambar untuk membuang caption atau nama akun, lalu baca ulang.
- Teks hasil baca selalu bisa diedit sebelum dicari.
- Pencarian **teks Arab** (toleran harakat, variasi alif/ya/ta marbuthah, awalan/akhiran seperti و ف ب ل ال dan ات ه, serta salah huruf hasil OCR). Bagian yang cocok disorot, dan kata yang berbeda redaksinya ditandai.
- Pencarian **terjemahan Indonesia** (imbuhan dipotong, ejaan disamakan, nama perawi diabaikan), dengan label "Relevan" agar tidak tertukar dengan kecocokan lafaz.
- Detail hadis: sanad/matan, terjemahan, derajat per muhaqqiq, rujukan siap salin, tautan yang bisa dibagikan (`/?h=bukhari:1`), serta hadis sebelum/sesudah.
- Bagikan hadis sebagai gambar dari halaman detail: feed 4:5 (1080×1350) atau story Instagram (1080×1920), 4 template, isi Arab/terjemahan, opsi "matan saja". Digambar di peramban pengguna, tanpa server.
- Tab **Kitab** (buka hadis berdasarkan nomor, termasuk penomoran Fu'ad 'Abd al-Baqi untuk Muslim), tab **Riwayat** (tersimpan di perangkat saja), dan tab **Tentang**.

**Dashboard** (`/admin`)
- Ringkasan per kitab: jumlah hadis, yang disunting, terverifikasi, tanpa terjemahan.
- Daftar hadis dengan saringan (kitab, status, terjemahan, tersembunyi) dan pencarian (nomor, potongan Arab, kata terjemahan).
- Penyunting hadis: nomor, nomor Arab, bab, teks Arab, terjemahan dan centang "sudah diperiksa", derajat per muhaqqiq, catatan editor, status (Impor/Disunting/Terverifikasi), dan sembunyikan. Tersedia juga pintasan Ctrl+S dan peringatan bila ada perubahan yang belum disimpan.
- **Riwayat revisi** per hadis lengkap dengan tampilan sebelum dan sesudah, plus tombol **kembalikan**.
- Pencegahan dua editor saling menimpa: penyimpanan ditolak bila hadis baru saja diubah orang lain.
- Kitab & bab: ubah nama, urutan, aktif/nonaktif terjemahan, nama bab Indonesia, serta **tambah kitab baru** (mis. Musnad Ahmad) beserta hadisnya.
- Pengguna dengan dua peran: **Admin** (semua fitur) dan **Editor** (menyunting hadis dan nama bab).
- Ekspor hadis yang sudah disunting ke CSV.
- Impor/perbarui kitab dari data bawaan lewat tombol (Kitab & bab), per kitab atau sekaligus.

**Halaman setup** (`/setup`): membuat tabel, akun admin pertama, dan mengimpor data, tanpa terminal. Halaman ini hanya bisa dipakai dengan sandi basis data, dan otomatis terkunci setelah akun admin pertama dibuat.

## Teknologi

Next.js 16 (App Router, TypeScript) · PostgreSQL 14+ dengan `pg_trgm` · driver `postgres` · tanpa ORM dan tanpa layanan login pihak ketiga (sandi di-hash dengan scrypt, sesi memakai cookie bertanda tangan HMAC; rahasianya dibuat otomatis bila `SESSION_SECRET` tidak diisi).

Font Arab: **KFGQPC Uthmanic Script HAFS** (Mujamma' Malik Fahd), disertakan apa adanya di `public/fonts` sesuai lisensinya. Tanda baca Arab (، ؛ ؟) dan ﷺ memakai Amiri.

## Cara kerja pencarian Arab

1. Teks dinormalisasi: harakat dibuang, bentuk huruf disamakan, dan ekor "رواه …" dibuang.
2. **Menjaring kandidat** lewat indeks kata (`tsv_ar`) memakai kata-kata yang paling jarang di kueri. Kata umum seperti قال، الله، رسول tidak dipakai menjaring.
3. Bila tidak ada kandidat yang cukup mirip (mis. hasil OCR banyak salah huruf), dipakai **cadangan trigram** (`pg_trgm`).
4. **Peringkat**: 0,7 × cakupan kata berurutan (LCS berbobot; bentuk berimbuhan dihitung 0,8) + 0,3 × kemiripan trigram. Label: ≥ 0,85 *Cocok*, 0,60–0,84 *Mirip*.

Waktu pencarian di uji lokal: 0,1–0,7 detik untuk 97.084 hadis.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan versi pengembangan di http://localhost:3000 |
| `npm run build` lalu `npm start` | Build dan jalankan versi produksi |
| `npm run db:schema` | Membuat/memperbarui tabel (aman diulang) |
| `npm run seed` | Mengimpor 20 kitab dari `data/hadith` (aman diulang; suntingan tidak ditimpa) |
| `npm run translate -- ibnhibban` | Menerjemahkan hadis yang belum berterjemahan dengan Gemini (perlu `GEMINI_API_KEY`); hasilnya ditandai "terjemahan mesin". Bisa dihentikan dan dilanjutkan kapan saja |
| `npm run data:refresh` | Memperbarui berkas `data/hadith` dari hadith-api terbaru (perlu internet), lalu commit |
| `npm run seed -- --only=bukhari,muslim` | Mengimpor kitab tertentu saja |
| `npm run admin:create -- email "Nama" sandi` | Membuat akun admin, atau mengatur ulang sandinya |

## Struktur

```
app/                    halaman & API (Next.js App Router)
  page.tsx              situs publik
  setup/                halaman setup tiga langkah
  admin/                dashboard (masuk, ringkasan, data hadis, kitab, riwayat, pengguna, akun)
  api/                  search, ocr, books, hadith/[book]/[no], admin/*
components/             PublicApp.tsx (situs publik), admin/* (dashboard)
lib/
  text/arabic.mjs       normalisasi & pencocokan Arab (dipakai juga oleh skrip seed)
  text/indo.mjs         normalisasi & pencocokan terjemahan Indonesia
  search.ts             query kandidat + pemeringkatan
  ocr.ts                Gemini / Claude
  seed.mjs              impor dari data/hadith (dipakai skrip, /setup, dan dashboard)
data/hadith/            20 kitab hadis bawaan (.json.gz)
  schema-sql.mjs        skema basis data (sama dengan db/schema.sql)
  dburl.mjs             membaca DATABASE_URL / POSTGRES_URL
  auth.ts, admin.ts     login, sesi, validasi suntingan
db/schema.sql           skema PostgreSQL
scripts/                schema, seed, create-admin
Dockerfile, docker-compose.yml
```

## Catatan data

- Edisi Indonesia Sahih Muslim di dataset **tidak selaras** dengan nomor Arabnya di beberapa tempat. Karena itu terjemahan Muslim dinonaktifkan sejak awal. Editor bisa memeriksa terjemahan per hadis lalu mencentang "sudah diperiksa" agar terjemahan itu tampil (saringan: *Perlu diperiksa*).
- Ada 408 entri berteks kosong di dataset. Entri ini dilewati saat impor.
- Cakupan hanya 20 kitab, dan situs menyatakan dengan jelas bahwa "tidak ditemukan" tidak sama dengan "palsu".
