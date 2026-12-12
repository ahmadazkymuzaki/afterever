# Indeks Dokumentasi Teknis EverAfter

Selamat datang di pusat dokumentasi teknis **EverAfter — Your Wedding, Beautifully Planned**. Seluruh dokumen di direktori `docs/` disusun berdasarkan inspeksi langsung terhadap kode sumber, skema Prisma SQLite, API Route Handlers, serta hasil pengujian aktual aplikasi.

## Daftar Dokumen

| Dokumen | Deskripsi |
| :--- | :--- |
| [FEATURES.md](FEATURES.md) | Dokumentasi 28 modul fitur, alur pengguna, model database, rute terkait, dan status implementasi aktual (`Implemented`, `Partially implemented`, `Planned`, `Not implemented`). |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Arsitektur frontend/backend Next.js App Router, alur autentikasi, otorisasi workspace, layer `src/lib/`, storage lokal, notifikasi, undangan digital, WhatsApp, dan QR check-in (dilengkapi diagram Mermaid). |
| [DATABASE.md](DATABASE.md) | Konfigurasi SQLite WAL, Prisma ORM `6.19.3`, dokumentasi lengkap seluruh 54 model database, relasi, index, unique constraint, isolasi workspace, migrasi, seed, backup/restore, serta ER Diagram Mermaid. |
| [API.md](API.md) | Referensi lengkap 78 API Route Handlers yang terimplementasi (metode HTTP, autentikasi, otorisasi, validasi Zod, struktur request/response, dan error codes) serta daftar endpoint yang masih terencana. |
| [SECURITY.md](SECURITY.md) | Analisis kontrol keamanan aktual (password, sesi, isolasi multi-tenant, upload file, SQLite) dan evaluasi menyeluruh **OWASP Top 10:2025** termasuk celah/gap yang ditemukan. |
| [INSTALLATION.md](INSTALLATION.md) | Panduan instalasi lokal dari awal hingga menjalankan mode development dan build produksi. |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Panduan deployment produksi di Ubuntu Server dengan Node.js, disk persisten SQLite, PM2, Nginx reverse proxy, SSL Let's Encrypt, firewall, dan backup/recovery. |
| [TESTING.md](TESTING.md) | Panduan pengujian, rincian suite tes otomatis (`phase1-2`, `phase3-4`, `phase5`, `phase6-7`, `phase8-saas`, `e2e-http`), perintah eksekusi, dan catatan cakupan tes. |
| [SAAS.md](SAAS.md) | Arsitektur ekspansi Commercial Multi-Tenant SaaS: 3 peran RBAC, status langganan, *feature gating*, integrasi TriPay Closed Payment & callback HMAC-SHA256, MFA Super Admin, dan panduan migrasi MySQL. |

## Dokumen Pendukung Lainnya

- [README Utama Proyek](../README.md)
- [Catatan Rilis (CHANGELOG)](../CHANGELOG.md)
- [Template Konfigurasi Environment](../.env.example)
- [Konfigurasi Deployment Produksi (`deploy/`)](../deploy/ecosystem.config.cjs)
