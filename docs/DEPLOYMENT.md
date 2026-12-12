# Panduan Deployment Produksi (Ubuntu Server) — EverAfter

Panduan ini mencakup deployment produksi EverAfter di **Ubuntu Server 22.04 / 24.04 LTS** dengan **SQLite persisten**, **PM2**, **Nginx**, **SSL Let's Encrypt**, firewall, serta prosedur backup & recovery.

> **Penting**: Perintah yang mengandung domain (`everafter.example.com`), path direktori server, atau kredensial wajib disesuaikan secara manual dengan lingkungan server Anda. File konfigurasi acuan telah tersedia di direktori `deploy/`.

---

## 1. Prasyarat Server & Aturan Produksi SQLite

1. Gunakan **disk lokal persisten** di luar folder build/release sementara untuk database SQLite dan file upload (mis. `/var/lib/everafter/data/everafter.db` dan `/var/lib/everafter/storage`).
2. Jangan menaruh file `.db` atau `.env` di direktori publik web.
3. Jalankan aplikasi Next.js dalam **1 instance PM2 (`exec_mode: "fork"`, `instances: 1`)** agar mekanisme penulisan SQLite WAL tetap konsisten dan bebas konflik lock multi-proses.

---

## 2. Instalasi Paket Dasar & Node.js

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx sqlite3 certbot python3-certbot-nginx ufw

# Pasang Node.js 22 LTS (sesuaikan jika memakai v20/v24 LTS)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Pasang PM2 secara global
sudo npm install -g pm2
```

---

## 3. User Sistem, Direktori Persisten & Izin File

```bash
sudo useradd --system --create-home --shell /bin/bash everafter || true

sudo mkdir -p /var/www/everafter/current
sudo mkdir -p /var/lib/everafter/data
sudo mkdir -p /var/lib/everafter/storage
sudo mkdir -p /var/log/everafter
sudo mkdir -p /var/backups/everafter

sudo chown -R everafter:everafter /var/www/everafter /var/lib/everafter /var/log/everafter
sudo chmod 750 /var/lib/everafter /var/lib/everafter/data /var/lib/everafter/storage
```

---

## 4. Deploy Aplikasi & Konfigurasi `.env` Produksi

Salin source code proyek ke `/var/www/everafter/current` (via `git clone` atau CI/CD artifact), lalu siapkan `.env` **(langkah manual)**:

```bash
cd /var/www/everafter/current
sudo -u everafter cp .env.example .env
```

Buat nilai `SESSION_SECRET` acak 64+ karakter:

```bash
openssl rand -hex 32
```

Edit `/var/www/everafter/current/.env` secara manual:

```env
DATABASE_URL="file:/var/lib/everafter/data/everafter.db"
APP_URL="https://DOMAIN_ANDA.com"
SESSION_SECRET="TEMPEL_HASIL_OPENSSL_RAND_HEX_32"
STORAGE_ROOT="/var/lib/everafter/storage"

# TriPay Payment Gateway (Wajib gunakan Sandbox terlebih dahulu sebelum Production)
TRIPAY_MODE="sandbox"
TRIPAY_API_KEY="ISI_API_KEY_TRIPAY_ANDA"
TRIPAY_PRIVATE_KEY="ISI_PRIVATE_KEY_TRIPAY_ANDA"
TRIPAY_MERCHANT_CODE="ISI_KODE_MERCHANT_TRIPAY"
TRIPAY_CALLBACK_URL="https://DOMAIN_ANDA.com/api/webhooks/payments/tripay"
TRIPAY_RETURN_URL="https://DOMAIN_ANDA.com/app/billing"
```

---

## 4.1 Konfigurasi TriPay Payment Gateway (Sandbox & Produksi)

1. **Lingkungan & Base URL Resmi (`src/lib/payments/tripay.ts`)**:
   - `TRIPAY_MODE="sandbox"` -> menggunakan `https://tripay.co.id/api-sandbox` (wajib diuji terlebih dahulu memakai kredensial Sandbox Merchant TriPay).
   - `TRIPAY_MODE="production"` -> menggunakan `https://tripay.co.id/api`.
2. **Daftarkan Callback URL di Dashboard TriPay**:
   - Atur **Callback URL** merchant pada dashboard TriPay Sandbox/Produksi menjadi:
     `https://DOMAIN_ANDA.com/api/webhooks/payments/tripay`
   - Server harus dapat menerima HTTP `POST` publik melalui HTTPS (pastikan Nginx tidak memblokir `/api/webhooks/payments/tripay` dan tidak ada IP block terhadap server callback TriPay).
3. **Daftar Environment Server-Side**:
   - `TRIPAY_API_KEY`: Token Bearer untuk `/merchant/payment-channel`, `/transaction/create`, dan `/transaction/detail`.
   - `TRIPAY_PRIVATE_KEY`: Kunci rahasia HMAC-SHA256 untuk penandatanganan Closed Payment & verifikasi header `X-Callback-Signature`.
   - `TRIPAY_MERCHANT_CODE`: Kode merchant resmi TriPay.
   - `TRIPAY_CALLBACK_URL`: URL publik endpoint callback aplikasi Anda.
   - `TRIPAY_RETURN_URL`: URL pengalihan pelanggan setelah menyelesaikan halaman checkout TriPay.
   - **Penting**: Seluruh variabel `TRIPAY_*` tidak pernah menggunakan prefiks `NEXT_PUBLIC_` dan tidak pernah dikirim ke JavaScript browser.
4. **Checklist Wajib Sebelum Mengaktifkan Produksi**:
   - Uji pembuatan transaksi pada `TRIPAY_MODE="sandbox"` (QRIS, Virtual Account, E-Wallet, Minimarket aktif).
   - Uji simulasi callback dari dashboard Sandbox TriPay dan verifikasi log pada `/admin/payments` menunjukkan `signatureValid = true` dan status langganan berubah menjadi `ACTIVE`.
   - Ganti `TRIPAY_MODE="production"` beserta API Key, Private Key, dan Merchant Code produksi setelah pengujian Sandbox lulus 100%.

Kunci izin akses `.env`:

```bash
sudo chmod 600 /var/www/everafter/current/.env
```

---

## 5. Instalasi, Migrasi Produksi & Build

```bash
cd /var/www/everafter/current
sudo -u everafter npm ci
sudo -u everafter npm run db:generate
sudo -u everafter npm run db:deploy
sudo -u everafter npm run build
```

*(Opsional: jika membutuhkan template undangan awal di database kosong tanpa data demo, pastikan Anda menjalankan `npm run db:seed` atau membuat record `InvitationTemplate`; fungsi onboarding juga otomatis membuat 1 template default `sage-botanical` jika tabel template kosong.)*

---

## 6. Menjalankan dengan PM2 (`deploy/ecosystem.config.cjs`)

File [deploy/ecosystem.config.cjs](../deploy/ecosystem.config.cjs) telah disiapkan untuk menjalankan `next start -p 3000 -H 127.0.0.1` dalam mode `fork` tunggal.

```bash
cd /var/www/everafter/current
sudo -u everafter pm2 start deploy/ecosystem.config.cjs
sudo -u everafter pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u everafter --hp /home/everafter
```

---

## 7. Nginx Reverse Proxy & SSL Let's Encrypt

File acuan tersedia di [deploy/nginx-everafter.conf](../deploy/nginx-everafter.conf) (sudah menyertakan `client_max_body_size 30M`, header keamanan, dan aturan `deny all` untuk `*.db`, `*.sqlite`, `.env`, `/storage/`, `/prisma/`).

```bash
sudo cp /var/www/everafter/current/deploy/nginx-everafter.conf /etc/nginx/sites-available/everafter
# LANGKAH MANUAL: ubah seluruh `everafter.example.com` menjadi domain Anda
sudo nano /etc/nginx/sites-available/everafter

sudo ln -sf /etc/nginx/sites-available/everafter /etc/nginx/sites-enabled/everafter
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# Terbitkan sertifikat SSL Let's Encrypt (sesuaikan domain)
sudo certbot --nginx -d DOMAIN_ANDA.com -d www.DOMAIN_ANDA.com
```

---

## 8. Konfigurasi Firewall (UFW)

Pastikan hanya port SSH, HTTP, dan HTTPS yang terbuka (port `3000` hanya mendengarkan di `127.0.0.1`):

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

---

## 9. Backup Database & File Storage (`deploy/backup-sqlite.sh`)

Skrip [deploy/backup-sqlite.sh](../deploy/backup-sqlite.sh) melakukan online snapshot SQLite (`sqlite3 ... ".backup ..."`), memeriksa `PRAGMA integrity_check;`, mengarsipkan `/var/lib/everafter/storage`, dan menghapus backup > 14 hari.

```bash
sudo cp /var/www/everafter/current/deploy/backup-sqlite.sh /usr/local/bin/everafter-backup.sh
sudo chmod +x /usr/local/bin/everafter-backup.sh

# Jadwalkan cron harian jam 02:00 WIB (sudo crontab -e):
# 0 2 * * * /usr/local/bin/everafter-backup.sh >> /var/log/everafter/backup.log 2>&1
```

---

## 10. Prosedur Recovery (Pemulihan)

Untuk memulihkan dari `/var/backups/everafter/<TIMESTAMP>/`:

```bash
sudo -u everafter pm2 stop everafter

gunzip -c /var/backups/everafter/<TIMESTAMP>/everafter.db.gz > /tmp/restore.db
sqlite3 /tmp/restore.db "PRAGMA integrity_check;"   # wajib output: ok

sudo rm -f /var/lib/everafter/data/everafter.db-wal /var/lib/everafter/data/everafter.db-shm
sudo mv /tmp/restore.db /var/lib/everafter/data/everafter.db
sudo chown everafter:everafter /var/lib/everafter/data/everafter.db
sudo chmod 600 /var/lib/everafter/data/everafter.db

sudo tar -xzf /var/backups/everafter/<TIMESTAMP>/storage.tar.gz -C /var/lib/everafter/
sudo chown -R everafter:everafter /var/lib/everafter/storage

sudo -u everafter pm2 start everafter
```

---

## 11. Troubleshooting Produksi

- **Error `502 Bad Gateway` di Nginx**: Periksa status PM2 (`sudo -u everafter pm2 status`) dan log (`/var/log/everafter/error.log`).
- **Database file tidak ditemukan setelah update kode**: Periksa apakah `DATABASE_URL` di `.env` mengarah ke path absolut `/var/lib/everafter/data/everafter.db`, bukan path relatif `./dev.db`.
- **Upload file > 1MB gagal dengan `413 Request Entity Too Large`**: Pastikan `client_max_body_size 30M;` aktif pada konfigurasi Nginx dan sudah di-`reload`.
- **SQLite `SQLITE_BUSY`**: Pastikan `instances: 1` di PM2 tidak diubah menjadi `cluster` mode.
