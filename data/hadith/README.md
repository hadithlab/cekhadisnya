# Data hadis bawaan

Berkas `*.json.gz` di folder ini adalah salinan 20 kitab hadis (97.084 hadis), diringkas agar bisa disertakan langsung di repositori.
Dengan begitu, impor di halaman `/setup` dan dashboard tidak perlu mengunduh apa pun dari internet.

| Kitab | Teks Arab | Terjemahan Indonesia | Derajat |
|---|---|---|---|
| al-Bukhari, Muslim, Abu Dawud, at-Tirmidzi, an-Nasa'i, Ibnu Majah, Malik | [fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api) (Unlicense) | hadith-api; yang kosong dilengkapi dari [gadingnst/hadith-api](https://github.com/gadingnst/hadith-api) (MIT). Sahih Muslim seluruhnya dari gadingnst (terjemahan hadith-api bergeser nomornya) | hadith-api (tanpa al-Albani) |
| Musnad Ahmad (27.599 hadis, ed. ar-Risalah, tahqiq Syu'aib al-Arna'uth dkk.) | Maktabah Syamilah 4 no. 25794, berharakat (diambil dari indeks Syamilah, lihat `scripts/shamela/`) | gadingnst (±4.200 hadis yang cocok) | catatan kaki Syu'aib al-Arna'uth (±25.200 hadis; kalimat pokoknya saja) |
| Sunan ad-Darimi (3.535 hadis, ed. Husain Salim Asad) | Maktabah Syamilah 4 no. 21795, berharakat | gadingnst (±2.900 hadis yang cocok) | komentar Husain Salim Asad |
| Shahih Ibnu Hibban (7.490 hadis, al-Ihsan tartib Ibnu Balban, tahqiq Syu'aib al-Arna'uth, ar-Risalah) | Maktabah Syamilah 4 no. 1729, berharakat; 504 nomor yang tidak ada di berkas itu ditambal dari no. 641 (at-Ta'liqat al-Hisan, penomoran sama — teks hadisnya saja) | belum ada sumber terbuka → `npm run translate` (AI) | catatan kaki Syu'aib al-Arna'uth (±5.970 hadis) |
| Shahih Ibnu Khuzaimah (3.066 hadis, tahqiq Muhammad Mushthafa al-A'zhami; naskah yang sampai hanya s.d. Kitab al-Manasik) | Maktabah Syamilah 4 no. 1446, berharakat | belum ada → `npm run translate` (AI) | komentar al-A'zhami (±930 hadis; komentar al-Albani tidak dipakai) |
| al-Mu'jam al-Awsath ath-Thabarani (9.471 hadis, Dar al-Haramain) | Maktabah Syamilah 4 no. 28171, berharakat (termasuk komentar ath-Thabarani «لم يروه … إلا …») | belum ada → `npm run translate` (AI) | — |
| Arba'in an-Nawawi, 40 Hadis Qudsi, 40 Hadis ad-Dihlawi | hadith-api | — | — |
| al-Adab al-Mufrad, asy-Syama'il, Riyadhus Shalihin, Bulughul Maram, Misykat al-Mashabih | [AhmedBaset/hadith-json](https://github.com/AhmedBaset/hadith-json) (sunnah.com) | — | — |

Diperbarui 14 Desember 2026. Catatan:
- **Penomoran Musnad Ahmad dan Sunan ad-Darimi mengikuti edisi cetak di Syamilah** (ar-Risalah: 1–27.647; Husain Asad), bukan penomoran Lidwa. Sebagian kecil nomor Ahmad tidak ada: nomor gabungan (mis. «9936، 9937») atau bagian naskah yang hilang (hanya titik-titik di edisi cetak).
- Pembagian bab Musnad Ahmad (13 kelompok musnad) diambil dari salinan OpenITI edisi yang sama.
- Teks tahqiq dan catatan kaki adalah karya muhaqqiq/penerbit (Mu'assasat ar-Risalah; Husain Salim Asad). Perhatikan hak ciptanya bila aplikasi dipakai secara komersial.
- Terjemahan gadingnst dipasang hanya bila teks Arabnya cocok (kemiripan kata ≥ 70%, atau hadis pokok yang termuat utuh dalam satu entri Lidwa). Jalur sanad lanjutan («بهذا الإسناد مثله») yang oleh Lidwa digabung ke hadis pokok dibiarkan tanpa terjemahan.
- Penomoran kitab dari hadith-json mengikuti urutan sunnah.com; cocokkan dengan cetakan yang Anda pakai sebelum mengutip.
- Judul bab bahasa Indonesia ada di `data/sections-id.json`; pembagian kitab dari daftar isi Syamilah ada di `data/shamela-toc.json`.
- **Terjemahan mesin.** Lewat Dashboard › Kitab & bab › *Terjemahan otomatis (AI)* (lalu unduh berkasnya untuk GitHub), atau `npm run translate -- <kitab>`; keduanya menerjemahkan hadis yang belum berterjemahan dengan Gemini dan menyimpan nomornya di `machine_translated`. Di aplikasi terjemahan ini diberi catatan "Terjemahan mesin (AI), belum diperiksa editor" sampai editor menyunting atau mencentangnya.

Isi tiap berkas: `{ book, source, license, sections, hadiths: [[nomor, nomor_arab, bab, nomor_dalam_bab, teks_arab, terjemahan_indonesia, derajat], …] }`.

Memperbarui dari sumber terbaru: `npm run data:refresh` (semua) atau `npm run data:refresh -- ahmad darimi` (perlu internet).
