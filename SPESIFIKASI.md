# cekhadisnya — Spesifikasi Aplikasi

> Aplikasi web untuk melacak sebuah teks hadis ada di kitab apa, cukup dengan mengunggah *screenshot* teks hadisnya.
> Sumber data: [fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api) (lisensi *Unlicense*).
> Nama aplikasi: **cekhadisnya**.

---

## 1. Latar dan Tujuan

Banyak teks hadis beredar di media sosial dalam bentuk gambar: potongan matan berbahasa Arab, kadang tanpa sanad, tanpa nomor, tanpa nama kitab. Untuk memeriksanya, orang harus mengetik ulang teks Arab itu ke mesin pencari atau Maktabah Syamilah. Itu lambat, apalagi bagi yang tidak lancar mengetik Arab.

cekhadisnya memotong jalan itu: **unggah gambar → teks Arab dibaca otomatis (OCR) → dicocokkan ke 17 kitab hadis → muncul daftar kitab, nomor hadis, bab, dan derajatnya.**

**Yang ingin dicapai**
- Pengguna awam bisa tahu dalam < 15 detik apakah sebuah teks hadis tercatat di kitab-kitab induk yang tersedia.
- Mahasiswa dan peneliti hadis mendapat titik awal takhrij (*takhrij awal*): kitab, nomor, bab, dan *grade* dari para muhaqqiq.

**Batas yang harus dikatakan jujur di aplikasi**
- Ini **bukan takhrij lengkap**. Cakupannya 17 kitab di data bawaan (lihat `data/hadith/README.md`). *Musnad Ahmad* baru sebagian (±4.300 hadis). *Mustadrak al-Hakim*, *Sunan al-Baihaqi*, dan kitab lain **tidak ada** di dataset ini.
- "Tidak ditemukan" **bukan** berarti hadisnya palsu; artinya tidak ada di 17 kitab tersebut, atau redaksinya berbeda terlalu jauh (riwayat bil makna).
- Hasil OCR bisa keliru; pengguna selalu diberi kesempatan mengoreksi teks sebelum pencarian.

---

## 2. Pengguna dan Skenario

| Persona | Kebutuhan | Skenario khas |
|---|---|---|
| **Pengguna umum** (jamaah, pegiat medsos) | Cepat tahu "ini hadis di kitab mana, sahih atau tidak" | Dapat gambar hadis di grup WhatsApp, unggah dari galeri HP |
| **Mahasiswa hadis** | Nomor hadis dan bab untuk mulai takhrij | Screenshot dari PDF kitab atau artikel, butuh rujukan untuk tugas |
| **Penulis / editor** (islami.co dll.) | Verifikasi kutipan sebelum terbit | Tempel teks atau unggah gambar dari naskah kiriman penulis |

---

## 3. Sumber Data

### 3.1 Struktur API
```
https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/{endpoint}.json      (rapi)
https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/{endpoint}.min.json  (ringkas)
```
| Endpoint | Isi |
|---|---|
| `/editions` | daftar semua edisi (kitab × bahasa) |
| `/editions/{edisi}` | satu kitab utuh, mis. `ara-bukhari` |
| `/editions/{edisi}/{nomor}` | satu hadis |
| `/editions/{edisi}/sections/{n}` | satu bab/kitab |
| `/info` | metadata: nama bab, *grade*, rujukan |

Mirror cadangan: `https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/...`

### 3.2 Koleksi yang tersedia (± 36.500 hadis)

| Kode | Kitab | Jumlah | Edisi Arab | Terjemahan Indonesia |
|---|---|---:|---|:---:|
| `bukhari` | Sahih al-Bukhari | 7.589 | `ara-bukhari`, `ara-bukhari1` | ✓ |
| `muslim` | Sahih Muslim | 7.563 | `ara-muslim`, `ara-muslim1` | ✓ |
| `abudawud` | Sunan Abu Dawud | 5.274 | `ara-abudawud`, `ara-abudawud1` | ✓ |
| `tirmidhi` | Jami' at-Tirmidzi | 3.998 | `ara-tirmidhi`, `ara-tirmidhi1` | ✓ |
| `nasai` | Sunan an-Nasa'i | 5.765 | `ara-nasai`, `ara-nasai1` | ✓ |
| `ibnmajah` | Sunan Ibnu Majah | 4.343 | `ara-ibnmajah`, `ara-ibnmajah1` | ✓ |
| `malik` | Muwaththa' Malik | 1.858 | `ara-malik`, `ara-malik1` | ✓ |
| `nawawi` | Arba'in an-Nawawi | 42 | `ara-nawawi`, `ara-nawawi1` | – |
| `qudsi` | 40 Hadis Qudsi | 40 | `ara-qudsi`, `ara-qudsi1` | – |
| `dehlawi` | 40 Hadis Syah Waliyullah ad-Dihlawi | 40 | `ara-dehlawi`, `ara-dehlawi1` | – |

Beberapa entri berisi teks kosong (mis. 203 entri di Sahih Muslim, sebagian tanpa `arabicnumber`) — dilewati saat seed.

Edisi berakhiran `1` adalah teks **tanpa harakat** ("Diacritics removed for easier searching") — ini yang dipakai untuk pencocokan; edisi tanpa `1` (berharakat) dipakai untuk ditampilkan.

### 3.3 Bentuk data
```json
// editions/ara-bukhari.json → hadiths[]
{ "hadithnumber": 1, "arabicnumber": 1, "text": "حَدَّثَنَا الْحُمَيْدِيُّ ...",
  "grades": [], "reference": { "book": 1, "hadith": 1 } }

// info.json → abudawud.hadiths[0].grades
[ { "name": "Al-Albani", "grade": "Hasan Sahih" },
  { "name": "Shuaib Al Arnaut", "grade": "Sahih Lighairihi" } ]
```
`metadata.sections` memberi nama bab (dalam bahasa Inggris) per nomor `reference.book`.

**Keputusan:** data **tidak** diambil dari CDN setiap kali ada pencarian. Seluruh koleksi diunduh **sekali** lewat skrip *seed*, dinormalisasi, lalu disimpan di basis data sendiri. Alasannya: pencarian fuzzy atas 36 ribu teks tidak mungkin dilakukan lewat API statis, dan kita tidak bergantung pada ketersediaan CDN saat aplikasi berjalan.

---

## 4. Fitur

### 4.1 MVP (rilis pertama)
1. **Unggah gambar** — seret-lepas, pilih file, tempel dari clipboard (Ctrl+V), atau kamera di HP. Format JPG/PNG/WebP, maks. 5 MB.
2. **Pangkas (crop) opsional** — kalau screenshot memuat teks lain (caption, nama akun), pengguna bisa memotong bagian matan saja.
3. **OCR teks Arab** — hasil ditampilkan di kotak teks yang **bisa diedit** sebelum dicari.
4. **Input teks langsung** — alternatif tanpa gambar: tempel/ketik teks Arab **atau terjemahan bahasa Indonesia**. Bahasa dideteksi otomatis (lihat §6.5).
5. **Pencarian & peringkat** — daftar hadis yang cocok, dikelompokkan per kitab, dengan skor kecocokan.
6. **Kartu hasil** berisi: nama kitab, nomor hadis, nama bab, teks Arab berharakat dengan **bagian yang cocok disorot**, *grade* (bila ada), terjemahan Indonesia (bila ada).
7. **Salin rujukan** — satu klik menyalin format kutipan, mis.:
   `HR. al-Bukhari, no. 1, Kitab Bad'ul Wahyi.`
8. **Halaman "Tentang & Batasan"** — menjelaskan cakupan 10 kitab dan arti "tidak ditemukan".

### 4.2 Tahap berikutnya
- Riwayat pencarian (disimpan di peramban, tanpa akun).
- Bagikan hasil sebagai tautan (`/h/{id}`) atau gambar kartu untuk dikirim balik ke grup WhatsApp.
- Penambahan kitab di luar dataset (Musnad Ahmad, ad-Darimi) dari sumber lain.
- Mode "bandingkan redaksi": tampilkan perbedaan kata antara teks pengguna dan teks kitab.

### 4.3 Di luar cakupan
- Penilaian sanad mandiri (jarh wa ta'dil). Aplikasi hanya menampilkan *grade* dari dataset.
- Akun pengguna dan login (belum diperlukan).

---

## 5. Arsitektur

```
┌──────────────────────────┐       ┌───────────────────────────────┐
│  Browser (Next.js/React) │──────▶│  Next.js API Routes (Node)     │
│  unggah • crop • edit    │◀──────│  /api/ocr   /api/search        │
└──────────────────────────┘       │  /api/hadith/[book]/[no]       │
                                    └──────┬──────────────┬─────────┘
                                           │              │
                                 ┌─────────▼───┐   ┌──────▼──────────────┐
                                 │ Layanan OCR  │   │ PostgreSQL + pg_trgm │
                                 │ (model vision│   │ (Supabase / Neon)    │
                                 │  via API)    │   │ ± 36.500 baris hadis │
                                 └─────────────┘   └─────────────────────┘
```

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend + backend | **Next.js 15 (App Router) + TypeScript + Tailwind CSS** | Satu repositori, satu deploy; API route cukup untuk beban ini |
| Basis data | **PostgreSQL** dengan ekstensi **`pg_trgm`** (di Supabase atau Neon, paket gratis cukup) | Pencarian kemiripan trigram bekerja baik untuk teks Arab yang sudah dinormalisasi; ukuran data ± 60–150 MB termasuk indeks |
| ORM / query | `postgres` (porsager) atau Drizzle | Ringan, query SQL mentah untuk fungsi `similarity` |
| OCR | **Model vision lewat API** (Gemini Flash atau Claude), dapat diganti lewat variabel `OCR_PROVIDER` | Jauh lebih akurat untuk Arab berharakat dan tulisan khat dibanding Tesseract; biaya per gambar sangat kecil |
| OCR cadangan | Tesseract (`ara`) lewat `tesseract.js` di peramban | Jalan tanpa kunci API, untuk mode hemat / saat kuota habis |
| Hosting | **Vercel** (aplikasi) + **Supabase/Neon** (DB) | Gratis untuk mulai, deploy otomatis dari GitHub. Alternatif: satu VPS dengan Docker Compose |

**Privasi:** gambar **tidak disimpan**. Gambar dikirim ke layanan OCR, teksnya dikembalikan, lalu gambar dibuang dari memori.

---

## 6. Alur Pencocokan (inti aplikasi)

### 6.1 Normalisasi teks Arab
Diterapkan **sama persis** pada teks dataset (saat seed) dan teks pengguna (saat cari):

1. Hapus harakat dan tanda baca Arab: fathah, kasrah, dammah, sukun, syaddah, tanwin, *dagger alif* (U+064B–U+065F, U+0670), tatwil/kasyidah `ـ` (U+0640).
2. Satukan bentuk alif: `أ إ آ ٱ` → `ا`.
3. `ى` → `ي`, `ة` → `ه`, `ؤ` → `و`, `ئ` → `ي`, hapus `ء` yang berdiri sendiri.
4. Hapus tanda baca, angka, kurung, tanda kutip, huruf non-Arab, serta karakter arah tak terlihat (U+200E/U+200F — banyak dijumpai di teks dataset, mis. Abu Dawud).
5. Ganti singkatan/simbol: `ﷺ` → `صلى الله عليه وسلم`; `ﷻ`, `رضي الله عنه` tetap dipertahankan sebagai kata.
6. Rapikan spasi menjadi satu spasi.

### 6.2 Memisahkan matan dari teks pengguna
Teks dari screenshot sering memuat sanad lengkap, sebagian sanad, atau tambahan seperti "رواه البخاري". Langkah:
- Buang ekor takhrij: frasa `رواه ...`, `أخرجه ...`, `متفق عليه`, nomor dalam kurung.
- Teks tetap dicari utuh — pencarian di §6.3 bersifat "potongan di dalam teks", jadi matan pendek tetap cocok dengan hadis berisi sanad panjang.

### 6.3 Dua tahap: cari kandidat lalu beri peringkat
**Tahap 1 — kandidat (SQL, cepat):**
```sql
SELECT id, book, hadith_no,
       word_similarity($1, text_norm) AS ws
FROM hadiths
WHERE $1 <% text_norm          -- operator word_similarity pg_trgm, pakai indeks GIN
ORDER BY ws DESC
LIMIT 50;
```
`word_similarity` mengukur seberapa mirip teks pengguna dengan **bagian mana pun** dari teks hadis — cocok untuk kasus potongan matan. Ambang `pg_trgm.word_similarity_threshold` diatur ± 0,5.

Untuk teks sangat pendek (< 4 kata) dipakai jalur lain: `text_norm ILIKE '%' || $1 || '%'`.

**Tahap 2 — peringkat ulang (TypeScript):**
Untuk tiap kandidat, hitung pada tingkat **kata**:
- **Cakupan** = jumlah kata pengguna yang ditemukan berurutan di teks hadis (*longest common subsequence* kata) ÷ jumlah kata pengguna.
- **Rentang terpanjang** = potongan kata berurutan terpanjang yang identik (untuk disorot di UI).
- **Skor akhir** = 0,7 × cakupan + 0,3 × `ws`.

| Skor | Label di UI | Warna |
|---|---|---|
| ≥ 0,85 | **Cocok** | hijau |
| 0,60 – 0,84 | **Mirip** (kemungkinan riwayat dengan redaksi berbeda) | kuning |
| < 0,60 | Disembunyikan, kecuali pengguna membuka "tampilkan yang lemah" | abu |

### 6.4 Pengelompokan
Satu hadis sering ada di beberapa kitab sekaligus (mis. hadis niat di al-Bukhari, Muslim, Abu Dawud, dst.). Hasil ditampilkan:
1. Ringkasan atas: "Ditemukan di **5 kitab**: al-Bukhari (3), Muslim (1), …"
2. Daftar kartu, diurutkan per kitab mengikuti urutan baku (Bukhari, Muslim, Abu Dawud, Tirmidzi, Nasa'i, Ibnu Majah, Malik, lalu kitab Arba'in), lalu per skor.

### 6.5 Pencarian lewat terjemahan Indonesia
Jika teks masukan didominasi huruf Latin, pencarian dilakukan pada **terjemahan Indonesia** (`ind-*`), bukan pada teks Arab.

1. **Bersihkan terjemahan:** buang nama perawi dalam kurung siku `[...]` agar sanad tidak ikut dicocokkan.
2. **Normalisasi kata:** huruf kecil, buang tanda baca, buang kata umum (*yang, dan, di, itu, adalah, kepada…*). Kata ingkar (*tidak, jangan*) **tetap dipakai** karena mengubah makna.
3. **Pemotongan imbuhan sederhana:** awalan *me-, ber-, ter-, di-, ke-, se-, per-* dan akhiran *-nya, -kan, -an, -i, -lah* (mis. *diniatkan → niat*, *tergantung → gantung*).
4. **Padanan ejaan/kata:** *shalat/sholat → salat*, *nasehat → nasihat*, *amalan/perbuatan → amal*, *perempuan → wanita*, *Rasulullah/rasul → nabi*.
5. **Skor:** cakupan kata kunci berbobot IDF (kata langka lebih berbobot) × 0,7 + kedekatan (jendela terpendek yang memuat semua kata) × 0,3.
6. **Label berbeda dari pencarian Arab:** *Sangat relevan* (≥ 0,85) dan *Relevan* (0,60–0,84). UI selalu menampilkan catatan bahwa hasil didasarkan pada kata-kata terjemahan, bukan lafaz Arab.

Di basis data: kolom `text_id_norm` (hasil langkah 1–4) diindeks dengan `to_tsvector('simple', text_id_norm)` (GIN) untuk mengambil kandidat; peringkat dihitung di TypeScript.

**Temuan pada data terjemahan (dicek langsung):**
| Kitab | Terjemahan Indonesia kosong |
|---|---:|
| Sahih al-Bukhari | 731 dari 7.589 |
| Sahih Muslim | 2.636 dari 7.563 |
| Sunan Abu Dawud | 868 dari 5.274 |
| Sunan an-Nasa'i | 430 dari 5.765 |
| Jami' at-Tirmidzi | 458 dari 3.998 |
| Sunan Ibnu Majah | 74 dari 4.343 |

Selain itu, **terjemahan Sahih Muslim di dataset bergeser dari nomor Arabnya di beberapa tempat** (mis. terjemahan di nomor 194 adalah terjemahan teks Arab nomor 195). Untuk rilis pertama, terjemahan Muslim **tidak dipakai** untuk pencarian maupun ditampilkan, sampai penyelarasannya diperbaiki (perlu skrip pencocokan ulang, mis. berdasarkan nama perawi dalam kurung siku).

---

## 7. Skema Basis Data

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE books (
  code        TEXT PRIMARY KEY,         -- 'bukhari'
  name_ar     TEXT NOT NULL,            -- 'صحيح البخاري'
  name_id     TEXT NOT NULL,            -- 'Sahih al-Bukhari'
  sort_order  INT  NOT NULL,
  total       INT  NOT NULL
);

CREATE TABLE sections (
  book        TEXT REFERENCES books(code),
  section_no  INT,
  name_en     TEXT,                     -- dari metadata.sections
  name_id     TEXT,                     -- diterjemahkan manual / bertahap
  PRIMARY KEY (book, section_no)
);

CREATE TABLE hadiths (
  id            BIGSERIAL PRIMARY KEY,
  book          TEXT REFERENCES books(code),
  hadith_no     NUMERIC NOT NULL,       -- hadithnumber (bisa desimal, mis. 402.2 di al-Bukhari)
  arabic_no     NUMERIC,
  section_no    INT,                    -- reference.book
  in_section_no INT,                    -- reference.hadith
  text_ar       TEXT NOT NULL,          -- berharakat, untuk tampilan
  text_norm     TEXT NOT NULL,          -- ternormalisasi, untuk pencarian
  text_id       TEXT,                   -- terjemahan Indonesia (bila ada)
  text_id_norm  TEXT,                   -- terjemahan ternormalisasi (§6.5), tanpa nama perawi
  grades        JSONB DEFAULT '[]',
  UNIQUE (book, hadith_no)
);

CREATE INDEX hadiths_norm_trgm ON hadiths USING GIN (text_norm gin_trgm_ops);
CREATE INDEX hadiths_id_fts ON hadiths USING GIN (to_tsvector('simple', coalesce(text_id_norm, '')));
```

---

## 8. API

| Metode & rute | Masukan | Keluaran |
|---|---|---|
| `POST /api/ocr` | `multipart/form-data` (field `image`) | `{ text: string, provider: string, ms: number }` |
| `POST /api/search` | `{ text: string, books?: string[], includeWeak?: boolean }` — bahasa dideteksi otomatis | `{ lang: 'ar'\|'id', query_norm, summary: [{book, count}], results: [{id, book, book_name, hadith_no, section, score, label, text_ar, highlight:[start,end], text_id, grades}] }` |
| `GET /api/hadith/{book}/{no}` | – | satu hadis lengkap |
| `GET /api/books` | – | daftar kitab & jumlah |

**Pengaman**
- Batas ukuran gambar 5 MB; batas teks 2.000 karakter.
- *Rate limit* per IP: 20 OCR / jam, 60 pencarian / jam (Upstash Redis atau tabel sederhana).
- Kunci API OCR hanya di server, tidak pernah dikirim ke peramban.

---

## 9. Desain UI/UX — prinsip

**Rasa yang dituju:** tenang, ilmiah, terpercaya — seperti membuka kitab di perpustakaan yang rapi, bukan aplikasi gawai yang ramai.

| Aspek | Keputusan |
|---|---|
| Palet | Kertas krem `#F7F3EA` sebagai latar, tinta hijau tua `#1F4D3A` sebagai warna utama, aksen emas kusam `#B08D57`; hijau/kuning/abu untuk label kecocokan |
| Huruf Arab | **Amiri** (naskhi klasik, harakat jelas) ukuran besar, `line-height` lega |
| Huruf Latin | **Inter** atau **Plus Jakarta Sans** untuk antarmuka |
| Arah teks | Blok Arab `dir="rtl"`, antarmuka tetap LTR (bahasa Indonesia) |
| Prioritas | *Mobile-first* — kebanyakan gambar hadis datang dari WhatsApp di HP |

**Alur layar**
1. **Beranda / Unggah** — satu kotak besar "Unggah screenshot hadis", tombol kamera (HP), tab kecil "atau ketik teks". Catatan cakupan 10 kitab di bawahnya.
2. **Baca teks** — gambar (dengan opsi crop) di atas, teks hasil OCR di bawah dalam kotak RTL yang bisa diedit, tombol "Cari di kitab hadis". Indikator "OCR selesai — periksa teks sebelum mencari".
3. **Hasil** — ringkasan jumlah kitab (chip per kitab), lalu kartu-kartu hasil dengan label Cocok/Mirip, bagian yang cocok disorot emas, tombol "Salin rujukan" dan "Lihat detail".
4. **Detail hadis** — teks berharakat penuh, terjemahan, tabel *grade* per muhaqqiq, rujukan lengkap, navigasi hadis sebelum/sesudah.
5. **Tidak ditemukan** — penjelasan yang menenangkan: bukan berarti palsu; saran memperpendek teks ke matan inti atau memeriksa ejaan; daftar kitab yang belum tercakup.

---

## 10. Struktur Proyek

```
cekhadisnya/
├─ app/
│  ├─ page.tsx                 # beranda / unggah
│  ├─ baca/page.tsx            # koreksi teks OCR
│  ├─ hasil/page.tsx           # daftar hasil
│  ├─ hadis/[book]/[no]/page.tsx
│  ├─ tentang/page.tsx
│  └─ api/
│     ├─ ocr/route.ts
│     ├─ search/route.ts
│     ├─ books/route.ts
│     └─ hadith/[book]/[no]/route.ts
├─ components/                 # UploadBox, CropDialog, ArabicEditor, ResultCard, GradeTable…
├─ lib/
│  ├─ normalize.ts             # §6.1 — dipakai seed & search
│  ├─ match.ts                 # §6.3 tahap 2 (LCS, highlight)
│  ├─ ocr/{gemini,claude,index}.ts
│  └─ db.ts
├─ scripts/
│  └─ seed.ts                  # unduh hadith-api → normalisasi → masukkan ke DB
├─ db/schema.sql
├─ .env.example
└─ README.md                   # termasuk langkah deploy
```

---

## 11. Rencana Deploy (ringkas — rinciannya di README aplikasi)

1. Buat proyek **Supabase** (atau Neon) → salin `DATABASE_URL`.
2. Jalankan `db/schema.sql` di SQL Editor.
3. Di komputer lokal: `npm install`, isi `.env`, jalankan `npm run seed` (± 3–5 menit, mengunduh 10 kitab × Arab + Indonesia + info).
4. Buat kunci API OCR (Gemini atau Anthropic).
5. *Push* repositori ke **GitHub**.
6. Impor repositori di **Vercel**, isi variabel lingkungan: `DATABASE_URL`, `OCR_PROVIDER`, `GEMINI_API_KEY` / `ANTHROPIC_API_KEY`.
7. Deploy → uji dengan 5 screenshot contoh (lihat §12).
8. (Opsional) sambungkan domain sendiri.

---

## 12. Uji Penerimaan

| # | Masukan | Harapan |
|---|---|---|
| 1 | Screenshot hadis niat (إنما الأعمال بالنيات) | al-Bukhari no. 1 muncul teratas, berlabel **Cocok**; Muslim juga muncul |
| 2 | Potongan matan pendek tanpa sanad, berharakat | Tetap ditemukan |
| 3 | Teks dengan sanad lengkap + "رواه مسلم" di akhir | Ekor takhrij dibuang, Muslim ditemukan |
| 4 | Gambar dengan caption Indonesia di bawah teks Arab | OCR hanya mengambil bagian Arab (atau pengguna crop) |
| 5 | Teks yang dikenal tidak ada di dataset (mis. "اطلبوا العلم ولو بالصين") | Layar "Tidak ditemukan" dengan penjelasan batas cakupan |
| 6 | Gambar 8 MB | Ditolak dengan pesan ukuran |

**Target kinerja:** OCR ≤ 6 detik, pencarian ≤ 1 detik (p95).

---

## 13. Risiko & Mitigasi

| Risiko | Mitigasi |
|---|---|
| OCR salah baca huruf mirip (ح/ج/خ, ب/ت/ث) | Kotak teks bisa diedit; pencarian fuzzy toleran beberapa huruf salah |
| Riwayat bil makna (redaksi beda) | Label **Mirip** + penjelasan; tampilkan semua kandidat ≥ 0,6 |
| Penomoran berbeda dengan cetakan yang dipakai pengguna | Untuk Sahih Muslim, `hadithnumber` dataset **tidak sama** dengan nomor yang lazim dikutip: hadis niat tercatat `hadithnumber` 4927 tetapi `arabicnumber` 1907.01 (penomoran Fu'ad 'Abd al-Baqi). Maka nomor utama di UI = bagian bulat `arabicnumber`; `hadithnumber` ditampilkan kecil sebagai "No. dataset" |
| Pengguna menyimpulkan "tidak ada = palsu" | Pesan eksplisit di layar hasil kosong dan halaman Tentang |
| Pengguna mengira hasil pencarian Indonesia = lafaz hadis | Label *Relevan* (bukan *Cocok*), catatan tetap di atas hasil, teks Arab selalu tampil di kartu |
| Terjemahan kosong / tidak selaras (§6.5) | Hadis tanpa terjemahan tetap bisa ditemukan lewat teks Arab; terjemahan Muslim dinonaktifkan sampai diselaraskan |
| Biaya OCR membengkak | Rate limit per IP; mode Tesseract di peramban sebagai cadangan |

---

## 14. Catatan Implementasi (versi 1.0)

Bagian ini mencatat keputusan yang berubah atau bertambah saat aplikasi dibangun.

| Topik | Rencana awal | Yang dibangun |
|---|---|---|
| Tampilan | Krem + hijau tinta + emas | Gaya **sage**: kartu putih membulat, kartu utama bergradasi hijau, kartu kitab pastel, tab bawah di HP dan menu atas di desktop |
| Styling | Tailwind CSS | CSS biasa (lebih sederhana, satu file `globals.css`) |
| Kandidat pencarian Arab | `pg_trgm` saja | **Indeks kata** (`tsv_ar` dari kolom `text_key`) dijaring dengan kata paling jarang, lalu `pg_trgm` sebagai cadangan untuk hasil OCR yang banyak salah huruf. Waktu: 0,1–0,35 detik |
| Pencocokan kata | Persis | Ditambah kecocokan longgar (awalan و ف ب ل ال, akhiran ات ه ي) berbobot 0,8 |
| Terjemahan Muslim | Dinonaktifkan | Dinonaktifkan per kitab, dan bisa **diaktifkan per hadis** setelah editor mencentang "sudah diperiksa" |
| Penomoran | `hadithnumber` | Nomor utama = `arabicnumber` bila berbeda (Muslim 1907), `hadithnumber` tampil sebagai "No. dataset" |
| Tab tambahan | – | **Kitab** (buka hadis per nomor), **Riwayat** (pencarian terakhir, tersimpan di perangkat) |
| Dashboard | – | Login (Admin/Editor), daftar & saringan hadis, penyunting, riwayat revisi + kembalikan, kitab & nama bab, tambah kitab/hadis, pengguna, ekspor CSV |
| OCR | Gemini atau Claude | Keduanya didukung lewat `OCR_PROVIDER`; bawaan Gemini `gemini-3.6-flash`, Claude `claude-sonnet-5-5` (bisa diganti lewat env) |

**Uji:** 56 skenario otomatis di browser (HP dan desktop: unggah, OCR, pangkas, pencarian Arab/Indonesia, filter, detail, tautan langsung, tab Kitab/Riwayat; dashboard: login, saringan, sunting, revisi, kembalikan, tambah kitab/bab/hadis, nomor ganda, peran editor, ekspor, perlindungan CSRF). Semua lulus.
