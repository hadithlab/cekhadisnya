# Data hadis bawaan

Berkas `*.json.gz` di folder ini adalah salinan 17 kitab hadis, diringkas agar bisa disertakan langsung di repositori.
Dengan begitu, impor di halaman `/setup` dan dashboard tidak perlu mengunduh apa pun dari internet.

| Sumber | Lisensi | Kitab |
|---|---|---|
| [fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api) | Unlicense | al-Bukhari, Muslim, Abu Dawud, at-Tirmidzi, an-Nasa'i, Ibnu Majah, Malik, Arba'in an-Nawawi, 40 Hadis Qudsi, 40 Hadis ad-Dihlawi (Arab + Indonesia + derajat) |
| [gadingnst/hadith-api](https://github.com/gadingnst/hadith-api) | MIT | Sunan ad-Darimi (2.949 hadis), Musnad Ahmad (**sebagian**: 4.305 hadis) — Arab + Indonesia, penomoran Lidwa |
| [AhmedBaset/hadith-json](https://github.com/AhmedBaset/hadith-json) | ISC (teks dari sunnah.com) | al-Adab al-Mufrad, asy-Syama'il al-Muhammadiyyah, Riyadhus Shalihin, Bulughul Maram, Misykat al-Mashabih — Arab saja, dengan bab |

Diambil 14 Desember 2026. Catatan:
- Penomoran kitab dari hadith-json mengikuti urutan sunnah.com; cocokkan dengan cetakan yang Anda pakai sebelum mengutip.
- Teks Musnad Ahmad dari gadingnst kadang menempelkan akhir sanad dan awal matan tanpa spasi (mis. «قَالَقَامَ»); saat konversi kata seperti ini dipisah otomatis (±2.000 tempat).

Isi tiap berkas: `{ book, source, license, sections, hadiths: [[nomor, nomor_arab, bab, nomor_dalam_bab, teks_arab, terjemahan_indonesia, derajat], …] }`.

Memperbarui dari sumber terbaru: `npm run data:refresh` (semua) atau `npm run data:refresh -- ahmad darimi` (perlu internet).
