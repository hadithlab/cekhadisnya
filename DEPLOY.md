# Panduan Deploy Inihadisnya

Ada dua cara memasang Inihadisnya. Pilih satu.

| | **A. Vercel + Supabase** | **B. VPS sendiri (mis. Lightsail) + Docker** |
|---|---|---|
| Cocok untuk | Mulai cepat, tanpa mengurus server | Kendali penuh, satu server untuk semuanya |
| Biaya awal | Paket gratis keduanya cukup untuk mulai | Harga VPS (RAM minimal 1 GB, disarankan 2 GB) |
| Basis data | Supabase (PostgreSQL terkelola) | PostgreSQL di container yang sama |
| HTTPS | Otomatis | Lewat Nginx + Certbot (langkah B7) |

Ukuran basis data setelah diimpor sekitar **140 MB** (36.104 hadis, beserta indeks). Ukuran ini masih muat di paket gratis Supabase.

---

## Persiapan (untuk kedua cara)

1. **Node.js 20 atau lebih baru** di komputer Anda. Cek dengan `node -v`.
2. **Akun GitHub**, untuk menyimpan kode.
3. **Kunci API untuk membaca gambar (OCR).** Pilih salah satu:
   - **Gemini**: masuk ke Google AI Studio, buat API key. Isi di `GEMINI_API_KEY` dan set `OCR_PROVIDER=gemini`.
   - **Claude**: masuk ke Anthropic Console, buat API key. Isi di `ANTHROPIC_API_KEY` dan set `OCR_PROVIDER=claude`.

   Tanpa kunci, situs tetap jalan. Hanya fitur unggah gambar yang menampilkan pesan agar pengguna mengetik teksnya.
4. **Rahasia sesi** untuk login dashboard. Buat sekali dengan perintah ini:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Simpan hasilnya. Nilai ini dipakai sebagai `SESSION_SECRET`.

---

## A. Vercel + Supabase

### A1. Buat basis data di Supabase
1. Masuk ke supabase.com, lalu klik **New project**.
2. Isi nama proyek (mis. `inihadisnya`), buat **Database Password** yang kuat, dan **simpan sandi itu**. Untuk region, pilih yang terdekat, mis. *Southeast Asia (Singapore)*.
3. Tunggu sampai proyek selesai dibuat (sekitar 2 menit).

### A2. Ambil dua alamat koneksi
Di dashboard proyek, klik tombol **Connect** di bagian atas.
- **Session pooler** (port **5432**): dipakai dari komputer Anda untuk mengimpor data.
- **Transaction pooler** (port **6543**): dipakai oleh aplikasi di Vercel.

Ganti `[YOUR-PASSWORD]` dengan sandi dari langkah A1. Tambahkan `?sslmode=require` di ujung kedua alamat. Contohnya:
```
postgresql://postgres.abcdefgh:SANDI@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require
postgresql://postgres.abcdefgh:SANDI@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require
```

### A3. Siapkan kode di komputer Anda
```bash
unzip inihadisnya.zip && cd inihadisnya
npm install
cp .env.example .env
```
Buka `.env` lalu isi:
- `DATABASE_URL`: alamat **Session pooler** (port 5432).
- `SESSION_SECRET`: rahasia dari bagian Persiapan.
- `OCR_PROVIDER` serta `GEMINI_API_KEY` atau `ANTHROPIC_API_KEY`.

### A4. Buat tabel dan impor data hadis
```bash
npm run db:schema      # membuat tabel & indeks
npm run seed           # mengunduh 10 kitab dari hadith-api lalu memasukkannya (±1 menit)
npm run admin:create -- emailanda@domain.id "Nama Anda" sandi-minimal-10-karakter
```
Jika berhasil, `seed` diakhiri dengan pesan *"Total di basis data: 36.104 hadis"*.

### A5. Coba di komputer sendiri
```bash
npm run dev
```
- Buka http://localhost:3000 lalu coba cari `إنما الأعمال بالنيات` atau `amal tergantung niat`.
- Buka http://localhost:3000/admin lalu masuk dengan akun dari langkah A4.

### A6. Simpan kode ke GitHub
Buat repositori baru di GitHub (sebaiknya **Private**), lalu:
```bash
git init
git add .
git commit -m "Inihadisnya"
git branch -M main
git remote add origin https://github.com/USERNAME/inihadisnya.git
git push -u origin main
```
File `.env` tidak ikut terunggah karena sudah tercantum di `.gitignore`. Rahasia Anda tetap aman.

### A7. Deploy di Vercel
1. Masuk ke vercel.com dengan akun GitHub, klik **Add New… › Project**, lalu pilih repositori `inihadisnya`.
2. Framework akan terdeteksi otomatis sebagai **Next.js**. Biarkan pengaturan build apa adanya.
3. Buka **Environment Variables**, lalu tambahkan:

   | Nama | Nilai |
   |---|---|
   | `DATABASE_URL` | alamat **Transaction pooler** (port **6543**) |
   | `SESSION_SECRET` | rahasia dari bagian Persiapan |
   | `OCR_PROVIDER` | `gemini` atau `claude` |
   | `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` | kunci yang Anda pilih |
   | `DB_POOL_MAX` | `1` (disarankan untuk serverless) |

4. Klik **Deploy** dan tunggu 1–2 menit. Anda akan mendapat alamat seperti `inihadisnya.vercel.app`.

### A8. Uji setelah deploy
- [ ] Beranda menampilkan 10 kitab.
- [ ] Cari `إنما الأعمال بالنيات`: al-Bukhari no. 1 muncul dengan label **Cocok**.
- [ ] Cari `amal tergantung niat`: hasil muncul dengan label **Sangat relevan**.
- [ ] Unggah screenshot hadis: teks Arab terisi otomatis.
- [ ] Buka `/admin`, masuk, sunting satu hadis, simpan, lalu cek perubahannya di situs.

### A9. (Opsional) Domain sendiri
Di Vercel, buka **Settings › Domains › Add**, isi mis. `inihadisnya.id`, lalu ikuti petunjuk DNS yang ditampilkan.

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
sudo mkdir -p /opt/inihadisnya && sudo chown $USER /opt/inihadisnya
git clone https://github.com/USERNAME/inihadisnya.git /opt/inihadisnya
cd /opt/inihadisnya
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
SESSION_SECRET=hasil-perintah-di-bagian-persiapan
OCR_PROVIDER=gemini
GEMINI_API_KEY=...
```
Baris `DATABASE_URL` boleh dibiarkan, karena `docker-compose.yml` sudah mengaturnya otomatis.

### B5. Jalankan
```bash
docker compose up -d --build
docker compose ps          # db dan app harus berstatus "running"/"healthy"
```

### B6. Buat tabel, impor data, buat admin
```bash
docker compose exec app node scripts/schema.mjs
docker compose exec app node scripts/seed.mjs
docker compose exec app node scripts/create-admin.mjs emailanda@domain.id "Nama Anda" sandi-minimal-10-karakter
```

### B7. Nginx + HTTPS
Arahkan dulu domain Anda (record **A**) ke IP server. Setelah itu:
```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo nano /etc/nginx/sites-available/inihadisnya
```
Isi file tersebut dengan:
```nginx
server {
    server_name inihadisnya.id www.inihadisnya.id;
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
sudo ln -s /etc/nginx/sites-available/inihadisnya /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d inihadisnya.id -d www.inihadisnya.id
```
> Login dashboard hanya berfungsi lewat **HTTPS**, karena cookie sesi diberi tanda *Secure*. Untuk uji coba sementara tanpa HTTPS, tambahkan `INSECURE_COOKIE=true` ke `.env`, lalu hapus lagi setelah HTTPS aktif.

### B8. Memperbarui aplikasi
```bash
cd /opt/inihadisnya && git pull && docker compose up -d --build
docker compose exec app node scripts/schema.mjs     # aman diulang; menambah kolom baru bila ada
```

### B9. Cadangan basis data (sangat disarankan)
Basis data ini menyimpan hasil kerja para editor, jadi buat cadangan harian. Buka `crontab -e`, lalu tambahkan:
```cron
0 2 * * * cd /opt/inihadisnya && docker compose exec -T db pg_dump -U inihadisnya inihadisnya | gzip > /opt/backup-inihadisnya-$(date +\%F).sql.gz
```
Simpan juga salinannya di luar server, mis. di Google Drive atau S3.

---

## Pemeliharaan

- **Impor ulang dari hadith-api** (mis. saat dataset diperbarui) jalankan `npm run seed` lagi. Hadis yang statusnya *Disunting* atau *Terverifikasi* di dashboard **tidak akan ditimpa**.
- **Ekspor hasil suntingan**: di Dashboard › Data hadis › *Ekspor suntingan (CSV)*. Berguna untuk arsip, atau untuk diusulkan kembali ke repositori hadith-api.
- **Mengganti model OCR**: isi `GEMINI_MODEL` atau `CLAUDE_MODEL` di environment variables, lalu deploy ulang.
- **Batas pemakaian**: `RATE_OCR_PER_HOUR` (bawaan 20 per IP per jam) dan `RATE_SEARCH_PER_HOUR` (bawaan 120) menjaga biaya OCR tetap terkendali.

## Mengatasi masalah

| Gejala | Penyebab & solusi |
|---|---|
| `DATABASE_URL belum diisi` saat `npm run seed` | File `.env` belum dibuat atau belum diisi (langkah A3). |
| Seed gagal mengunduh | Jaringan memblokir `cdn.jsdelivr.net`. Skrip otomatis mencoba `raw.githubusercontent.com`; pastikan salah satunya bisa diakses. |
| Vercel: galat *too many connections* | Pakai alamat **Transaction pooler** (port 6543) dan set `DB_POOL_MAX=1`. |
| Unggah gambar: "OCR belum dikonfigurasi" | `GEMINI_API_KEY`/`ANTHROPIC_API_KEY` belum diisi di environment variables, atau belum di-deploy ulang setelah diisi. |
| Tidak bisa masuk dashboard, tanpa pesan galat | Situs diakses lewat HTTP, bukan HTTPS (lihat catatan di B7). |
| Lupa sandi admin | Jalankan lagi `npm run admin:create -- email "Nama" sandi-baru`. Sandi akun itu akan diatur ulang. |
