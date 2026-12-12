# Panduan Deployment Ubuntu Server (Node.js + SQLite + Nginx + PM2 + SSL)

## 1. Aturan Penting Produksi SQLite

- **Gunakan disk lokal persisten** di luar direktori release/build sementara (misalnya `/var/lib/everafter/data/everafter.db`).
- **Jangan pernah** meletakkan file `.db` atau `.env` di folder publik yang bisa diakses web.
- Jalankan aplikasi dalam **1 instance PM2 (`fork` mode)** agar SQLite WAL mode aman tanpa konflik penulisan antar proses.

## 2. Persiapan Server Ubuntu (22.04 / 24.04)

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx sqlite3 certbot python3-certbot-nginx

# Install Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2 secara global
sudo npm install -g pm2
```

## 3. Direktori Persisten & Hak Akses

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

## 4. Deploy Kode & Migrasi Database

```bash
cd /var/www/everafter/current
# Clone atau salin source code ke /var/www/everafter/current

sudo -u everafter cp .env.example .env
# Edit .env:
# DATABASE_URL="file:/var/lib/everafter/data/everafter.db"
# APP_URL="https://everafter.example.com"
# SESSION_SECRET="<hasil openssl rand -hex 32>"
# STORAGE_ROOT="/var/lib/everafter/storage"

sudo chmod 600 .env
sudo -u everafter npm ci
sudo -u everafter npx prisma generate
sudo -u everafter npx prisma migrate deploy
sudo -u everafter npm run build
```

(Opsional untuk demo awal, jalankan `sudo -u everafter npx prisma db seed`.)

## 5. Jalankan dengan PM2

```bash
sudo -u everafter pm2 start deploy/ecosystem.config.cjs
sudo -u everafter pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u everafter --hp /home/everafter
```

## 6. Konfigurasi Nginx & SSL Let's Encrypt

```bash
sudo cp deploy/nginx-everafter.conf /etc/nginx/sites-available/everafter
# Ganti server_name pada /etc/nginx/sites-available/everafter dengan domain Anda
sudo ln -sf /etc/nginx/sites-available/everafter /etc/nginx/sites-enabled/everafter
sudo nginx -t && sudo systemctl reload nginx

# Terbitkan sertifikat SSL gratis dari Let's Encrypt
sudo certbot --nginx -d everafter.example.com -d www.everafter.example.com
```
