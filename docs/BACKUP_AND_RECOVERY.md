# Panduan Backup, Recovery & Strategi Migrasi SQLite

## 1. Mode WAL & Keamanan Database

EverAfter mengaktifkan tiga pragma SQLite secara otomatis melalui `src/lib/prisma.ts`:

- `PRAGMA busy_timeout = 5000;`
- `PRAGMA foreign_keys = ON;`
- `PRAGMA journal_mode = WAL;`

Karena WAL mode menghasilkan file pendamping (`-wal` dan `-shm`), **jangan menyalin file `.db` dengan `cp` biasa saat aplikasi aktif**. Selalu gunakan perintah `.backup` milik `sqlite3`.

## 2. Backup Otomatis Harian

Pasang skrip `deploy/backup-sqlite.sh` ke server:

```bash
sudo cp deploy/backup-sqlite.sh /usr/local/bin/everafter-backup.sh
sudo chmod +x /usr/local/bin/everafter-backup.sh
```

Tambahkan cron job harian pukul 02:00 WIB (`sudo crontab -e`):

```cron
0 2 * * * /usr/local/bin/everafter-backup.sh >> /var/log/everafter/backup.log 2>&1
```

Skrip ini melakukan:
1. Online consistent snapshot SQLite via `sqlite3 ... ".backup ..."`.
2. Verifikasi integritas (`PRAGMA integrity_check;`).
3. Kompresi arsip database & seluruh file unggahan di `/var/lib/everafter/storage`.
4. Rotasi otomatis menghapus backup lebih tua dari 14 hari.

## 3. Prosedur Pemulihan (Recovery) & Uji Restore

Untuk memulihkan dari backup di `/var/backups/everafter/<TIMESTAMP>/`:

```bash
# 1. Hentikan aplikasi sementara
sudo -u everafter pm2 stop everafter

# 2. Ekstrak database dan pastikan integritasnya
gunzip -c /var/backups/everafter/<TIMESTAMP>/everafter.db.gz > /tmp/restore-test.db
sqlite3 /tmp/restore-test.db "PRAGMA integrity_check;"

# 3. Ganti database produksi (hapus -wal/-shm lama agar bersih)
sudo rm -f /var/lib/everafter/data/everafter.db-wal /var/lib/everafter/data/everafter.db-shm
sudo mv /tmp/restore-test.db /var/lib/everafter/data/everafter.db
sudo chown everafter:everafter /var/lib/everafter/data/everafter.db
sudo chmod 600 /var/lib/everafter/data/everafter.db

# 4. Pulihkan file unggahan bila diperlukan
sudo tar -xzf /var/backups/everafter/<TIMESTAMP>/storage.tar.gz -C /var/lib/everafter/
sudo chown -R everafter:everafter /var/lib/everafter/storage

# 5. Jalankan kembali aplikasi
sudo -u everafter pm2 start everafter
```

## 4. Strategi Migrasi Masa Depan (SQLite → MySQL 8.0+ / PostgreSQL)

Seluruh akses database EverAfter menggunakan Prisma ORM tanpa ketergantungan query SQL spesifik SQLite pada logika bisnis, serta nilai uang disimpan sebagai integer IDR. Untuk berpindah ke MySQL atau PostgreSQL di masa depan:

1. Siapkan instance MySQL 8.0+ / PostgreSQL dan perbarui `DATABASE_URL`.
2. Ubah `provider = "sqlite"` di `prisma/schema.prisma` menjadi `provider = "mysql"` (atau `"postgresql"`), dan hapus `ensureSqlitePragmas()` SQLite-specific call di `src/lib/prisma.ts`.
3. Buat migrasi awal baru untuk database target (`npx prisma migrate deploy` / `migrate dev`).
4. Migrasikan baris data per tabel dalam urutan dependensi foreign key (Users → Workspaces → Profiles/Categories → Transactional tables) menggunakan skrip migrasi Prisma/Node atau `pgloader`/ETL script, lalu verifikasi jumlah baris dan saldo keuangan.
5. Ubah mode PM2 ke cluster mode bila diperlukan dan sambungkan storage provider `LocalStorageProvider` ke implementasi `S3StorageProvider` pada `src/lib/storage.ts`.
