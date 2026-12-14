# Panduan Deploy cekhadisnya

Ada dua cara memasang cekhadisnya. Pilih satu.

| | **A. Vercel + Supabase** | **B. VPS sendiri (mis. Lightsail) + Docker** |
|---|---|---|
| Cocok untuk | Mulai cepat, tanpa mengurus server | Kendali penuh, satu server untuk semuanya |
| Biaya awal | Paket gratis keduanya cukup untuk mulai | Harga VPS (RAM minimal 1 GB, disarankan 2 GB) |
| Basis data | Supabase (PostgreSQL terkelola) | PostgreSQL di container yang sama |
| HTTPS | Otomatis | Lewat Nginx + Certbot (langkah B7) |

Ukuran basis data setelah diimpor sekitar **360 MB** (97.084 hadis dari 20 kitab, beserta indeks; ±430 MB bila Ibnu Hibban, Ibnu Khuzaimah, dan al-Awsath sudah diterjemahkan). Ukuran ini masih muat di paket gratis Supabase.

**Kunci untuk membaca screenshot (OCR) bersifat opsional.** Tanpa kunci ini situs tetap jalan; hanya fitur unggah gambar yang meminta pengguna mengetik teksnya. Pilih salah satu: **Gemini** (buat kunci di Google AI Studio, isi `GEMINI_API_KEY`) atau **Claude** (buat kunci di Anthropic Console, isi `ANTHROPIC_API_KEY`).

---

## A. Vercel + Supabase — 4 langkah, tanpa perintah terminal

Yang Anda perlukan hanya akun **GitHub**, **Supabase**, dan **Vercel** (masuk ke Vercel dan Supabase bisa memakai akun GitHub). Tidak perlu memasang apa pun di komputer.

### Langkah 1 — Buat basis data di Supabase (±3 menit)
1. Buka supabase.com, lalu klik **New project**.
2. Isi **Name**: `cekhadisnya`. Di **Database Password**, klik *Generate a password*, lalu **salin dan simpan sandinya**. Sandi ini nanti dipakai sebagai kode setup.
3. **Region**: pilih *Southeast Asia (Singapore)*, lalu klik **Create new project** dan tunggu hingga selesai.
4. Klik tombol **Connect** di bagian atas halaman proyek, pilih **Transaction pooler**, lalu salin alamatnya. Bentuknya seperti ini:
   ```
   postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
   ```
5. Ganti `[YOUR-PASSWORD]` dengan sandi dari butir 2 (tanpa kurung siku).

Hanya itu yang perlu dilakukan di Supabase. Anda tidak perlu membuka SQL Editor atau mengaktifkan ekstensi, karena semuanya dikerjakan otomatis di Langkah 4.

### Langkah 2 — Unggah kode ke GitHub (±3 menit)
1. Di github.com, klik **New repository**, beri nama `cekhadisnya`, pilih **Private**, lalu klik **Create repository**.
2. Di halaman repositori yang masih kosong, klik **uploading an existing file**.
3. Ekstrak `cekhadisnya.zip` di komputer dan buka foldernya. GitHub membatasi 100 file sekali unggah, sedangkan proyek ini berisi 127 file, jadi unggah dalam **dua kali**:
   - **Unggahan pertama:** pilih semua isi folder **kecuali folder `data` dan `scripts`** (94 file), seret ke halaman GitHub, lalu klik **Commit changes**.
   - **Unggahan kedua:** di halaman repositori klik **Add file › Upload files**, seret **folder `data` dan folder `scripts`** (utuh, beserta isinya; 33 file), lalu klik **Commit changes**.
   - Periksa: repositori harus punya folder `data/hadith` berisi 20 berkas `.json.gz` (mis. `bukhari.json.gz`, `ibnhibban.json.gz`). Inilah data hadisnya, jadi impor tidak perlu mengunduh dari mana pun.

> **Sudah punya repositori dari versi sebelumnya?** Cukup unggah ulang dengan cara yang sama ke repositori lama (file bernama sama akan diganti). Vercel otomatis deploy ulang setelah setiap *commit*.

### Langkah 3 — Deploy di Vercel (±3 menit)
1. Di vercel.com, klik **Add New… › Project**, lalu pilih repositori `cekhadisnya` dan klik **Import**.
2. Buka bagian **Environment Variables**, lalu isi:

   | Nama | Nilai | Wajib? |
   |---|---|---|
   | `DATABASE_URL` | alamat dari Langkah 1 butir 4–5 | **Wajib** |
   | `GEMINI_API_KEY` | kunci dari Google AI Studio, untuk membaca screenshot | Opsional (bisa diisi belakangan) |

   Untuk OCR dengan Claude, isi `ANTHROPIC_API_KEY` sebagai ganti `GEMINI_API_KEY`.
3. Klik **Deploy** dan tunggu 1–2 menit hingga muncul alamat seperti `cekhadisnya.vercel.app`.

### Langkah 4 — Buka halaman setup (±3 menit)
Buka **`https://cekhadisnya.vercel.app/setup`** (ganti dengan alamat situs Anda), lalu ikuti tiga tombolnya:
1. **Siapkan basis data**: masukkan sandi basis data dari Langkah 1, lalu klik *Siapkan tabel*.
2. **Buat akun admin**: isi nama, email, dan sandi untuk masuk dashboard.
3. **Impor data hadis**: klik *Impor semua kitab*. Data dibaca dari folder `data/hadith` di aplikasi sendiri, jadi tidak lagi tergantung koneksi ke hadith-api. Prosesnya ±1 menit; biarkan halaman tetap terbuka sampai muncul tulisan **Selesai**.

Situs siap dipakai. Dashboard ada di `/admin`.

> **Keamanan halaman setup:** halaman ini hanya bisa dipakai selama belum ada akun admin, dan hanya oleh orang yang tahu sandi basis data. Setelah akun admin dibuat, halaman setup otomatis terkunci.

### Cara lebih singkat lagi (opsional): integrasi Supabase di Vercel
Langkah 1 dan pengisian `DATABASE_URL` bisa dilewati. Caranya, buka **Vercel Marketplace**, cari **Supabase**, klik **Install**, lalu hubungkan ke proyek `cekhadisnya`. Vercel akan membuat proyek Supabase dan mengisi variabel seperti `POSTGRES_URL` dan `POSTGRES_PASSWORD` secara otomatis, dan aplikasi ini langsung memakai `POSTGRES_URL`. Setelah itu klik **Redeploy**, lalu lanjut ke Langkah 4. Kode setupnya adalah nilai `POSTGRES_PASSWORD` yang bisa dilihat di **Settings › Environment Variables**.

### Mengaktifkan OCR belakangan
Jika `GEMINI_API_KEY` belum diisi saat deploy: buka Vercel, masuk ke **Settings › Environment Variables**, tambahkan kuncinya, lalu buka **Deployments**, klik ⋯ pada deploy terakhir, dan pilih **Redeploy**.

### Uji setelah setup
- [ ] Cari `إنما الأعمال بالنيات`: al-Bukhari no. 1 muncul dengan label **Cocok**.
- [ ] Cari `amal tergantung niat`: hasil muncul dengan label **Sangat relevan**.
- [ ] Unggah screenshot hadis: teks Arab terisi otomatis (perlu kunci OCR).
- [ ] Masuk ke `/admin`, sunting satu hadis, lalu cek hasilnya di situs.

### (Opsional) Domain sendiri
Di Vercel, buka **Settings › Domains › Add**, isi mis. `cekhadisnya.id`, lalu ikuti petunjuk DNS yang ditampilkan.

---

## B. VPS sendiri dengan Docker (mis. Amazon Lightsail, Ubuntu 22.04/24.04)

### B1. Siapkan server
Buat instance Ubuntu dengan RAM minimal 1 GB (2 GB lebih nyaman saat build). Buka port **22, 80, 443** di firewall/Networking.

### B2. Pasang Docker
```bash
ssh ubuntu@IP-SERVER
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && exit     # lalu ssh masuk lagi
```

### B3. Ambil kode
```bash
sudo mkdir -p /opt/cekhadisnya && sudo chown $USER /opt/cekhadisnya
git clone https://github.com/USERNAME/cekhadisnya.git /opt/cekhadisnya
cd /opt/cekhadisnya
```
Jika repositori Anda private, gunakan *personal access token* atau *deploy key* GitHub.

### B4. Isi `.env`
```bash
cp .env.example .env
nano .env
```
Isi nilai-nilai berikut:
```
POSTGRES_PASSWORD=sandi-basis-data-yang-kuat
GEMINI_API_KEY=...            # opsional, untuk membaca screenshot
```
Baris `DATABASE_URL` boleh dibiarkan, karena `docker-compose.yml` sudah mengaturnya otomatis.

### B5. Jalankan
```bash
docker compose up -d --build
docker compose ps          # db dan app harus berstatus "running"/"healthy"
```

### B6. Setup lewat browser
Setelah HTTPS aktif (langkah B7), buka `https://domain-anda/setup`. Masukkan `POSTGRES_PASSWORD` sebagai kode setup, buat akun admin, lalu klik *Impor semua kitab*, sama seperti Langkah 4 di cara A.

Jika lebih suka lewat terminal:
```bash
docker compose exec app node scripts/schema.mjs
docker compose exec app node scripts/seed.mjs
docker compose exec app node scripts/create-admin.mjs emailanda@domain.id "Nama Anda" sandi-minimal-10-karakter
```

### B7. Nginx + HTTPS
Arahkan dulu domain Anda (record **A**) ke IP server. Setelah itu:
```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo nano /etc/nginx/sites-available/cekhadisnya
```
Isi file tersebut dengan:
```nginx
server {
    server_name cekhadisnya.id www.cekhadisnya.id;
    client_max_body_size 6m;            # batas unggah gambar
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 90s;          # OCR bisa butuh beberapa detik
    }
}
```
Lalu aktifkan:
```bash
sudo ln -s /etc/nginx/sites-available/cekhadisnya /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d cekhadisnya.id -d www.cekhadisnya.id
```
> Login dashboard hanya berfungsi lewat **HTTPS**, karena cookie sesi diberi tanda *Secure*. Untuk uji coba sementara tanpa HTTPS, tambahkan `INSECURE_COOKIE=true` ke `.env`, lalu hapus lagi setelah HTTPS aktif.

### B8. Memperbarui aplikasi
```bash
cd /opt/cekhadisnya && git pull && docker compose up -d --build
docker compose exec app node scripts/schema.mjs     # aman diulang; menambah kolom baru bila ada
```

### B9. Cadangan basis data (sangat disarankan)
Basis data ini menyimpan hasil kerja para editor, jadi buat cadangan harian. Buka `crontab -e`, lalu tambahkan:
```cron
0 2 * * * cd /opt/cekhadisnya && docker compose exec -T db pg_dump -U cekhadisnya cekhadisnya | gzip > /opt/backup-cekhadisnya-$(date +\%F).sql.gz
```
Simpan juga salinannya di luar server, mis. di Google Drive atau S3.

---

## Terjemahan otomatis (AI) untuk kitab yang belum berterjemahan

Shahih Ibnu Hibban, Shahih Ibnu Khuzaimah, al-Mu'jam al-Awsath (dan sebagian Musnad Ahmad, kitab kumpulan, dsb.) belum punya terjemahan Indonesia terbuka. Terjemahannya dibuat dengan Gemini, memakai `GEMINI_API_KEY` yang sama dengan OCR:

1. Buka **Dashboard › Kitab & bab**, gulir ke **Terjemahan otomatis (AI)**.
2. Pilih kitab, klik **Mulai terjemahkan**. Dashboard mengirim tiga permintaan bersamaan (±12 hadis per permintaan) dan menampilkan sisa hadis. Halaman boleh ditutup kapan saja; klik **Mulai** lagi untuk melanjutkan.
3. Hasilnya langsung tampil di situs dengan catatan kuning **"Terjemahan mesin (AI), belum diperiksa editor"**. Editor bisa menyaringnya lewat **Data hadis › Terjemahan: Terjemahan mesin (AI) belum diperiksa**, memperbaikinya, lalu mencentang *sudah diperiksa* — catatannya hilang.
4. **Simpan ke GitHub:** di bagian bawah panel, klik tombol berkas kitab (mis. `ibnhibban.json.gz`) untuk mengunduh data kitab beserta terjemahannya, lalu unggah ke folder `data/hadith` di GitHub (menimpa berkas lama). Impor ulang tidak pernah menghapus terjemahan mesin yang sudah ada di basis data.

Perkiraan volume: ketiga kitab baru ±20.000 hadis (±7,6 juta huruf Arab), kira-kira 4 juta token masuk dan 3–4 juta token keluar di Gemini — biayanya mengikuti tarif model Gemini yang dipakai (lihat halaman harga Google AI Studio). Dengan tiga permintaan bersamaan, satu kitab sebesar Ibnu Hibban butuh beberapa jam. Akun Gemini gratis dibatasi jumlah permintaan per menit/hari; bila muncul galat "Gemini sibuk", dashboard mencoba lagi otomatis.

Alternatif lewat Terminal (perlu Node.js di komputer): `GEMINI_API_KEY=... npm run translate -- ibnhibban ibnkhuzaimah awsath` — hasilnya langsung tersimpan di `data/hadith/*.json.gz`.

## Pemeliharaan

- **Memperbarui data dari hadith-api** (mis. saat dataset diperbarui): di komputer, jalankan `npm run data:refresh`, unggah folder `data/hadith` yang berubah ke GitHub, tunggu Vercel deploy ulang, lalu buka Dashboard › Kitab & bab › *Impor ulang semua kitab*. Hadis yang statusnya *Disunting* atau *Terverifikasi* di dashboard **tidak akan ditimpa**.
- **Ekspor hasil suntingan**: di Dashboard › Data hadis › *Ekspor suntingan (CSV)*. Berguna untuk arsip, atau untuk diusulkan kembali ke repositori hadith-api.
- **Mengganti model OCR**: isi `GEMINI_MODEL` atau `CLAUDE_MODEL` di environment variables, lalu deploy ulang. OCR Gemini sudah memakai `thinkingLevel: minimal` (tanpa "berpikir") agar cepat; untuk Claude, model `claude-haiku-5-5` lebih cepat daripada Sonnet.
- **Batas pemakaian**: `RATE_OCR_PER_HOUR` (bawaan 20 per IP per jam) dan `RATE_SEARCH_PER_HOUR` (bawaan 120) menjaga biaya OCR tetap terkendali.

## Mengatasi masalah

| Gejala | Penyebab & solusi |
|---|---|
| Halaman /setup: "Alamat basis data belum diisi" | `DATABASE_URL` belum ditambahkan di Vercel, atau belum di-Redeploy setelah ditambahkan. |
| Halaman /setup: "Tidak bisa terhubung ke basis data" | Sandi di `DATABASE_URL` salah, atau `[YOUR-PASSWORD]` belum diganti. Perbaiki, lalu Redeploy. |
| Halaman /setup: "Kode setup salah" | Isi dengan sandi basis data Supabase, persis sama dengan yang ada di `DATABASE_URL`. |
| Impor satu kitab gagal | Klik tombol *Impor* di baris kitab itu untuk mengulang. Kitab lain tidak terpengaruh. |
| Impor gagal: "berkas data bawaan tidak ditemukan" | Folder `data/hadith` belum ikut terunggah ke GitHub. Pastikan repositori berisi `data/hadith/bukhari.json.gz` dst. (17 berkas), lalu deploy ulang. |
| Vercel: galat *too many connections* | Pakai alamat **Transaction pooler** (port 6543) dan set `DB_POOL_MAX=1`. |
| Unggah gambar: "OCR belum dikonfigurasi" | `GEMINI_API_KEY`/`ANTHROPIC_API_KEY` belum diisi di environment variables, atau belum di-deploy ulang setelah diisi. |
| Tidak bisa masuk dashboard, tanpa pesan galat | Situs diakses lewat HTTP, bukan HTTPS (lihat catatan di B7). |
| Lupa sandi admin | Minta admin lain mengatur ulang di Dashboard › Pengguna. Jika tidak ada admin lain, jalankan `npm run admin:create -- email "Nama" sandi-baru` dari komputer dengan `DATABASE_URL` yang sama. |
