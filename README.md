# 0094_API_EventGears — Backend REST API

Backend REST API untuk aplikasi mobile **EventGears (Sistem Peminjaman Peralatan Kepanitiaan)** — Proyek Akhir Mata Kuliah Pengembangan Aplikasi Mobile (PAM) 2026.

- **Nama:** Nur Natasya Alia
- **NIM:** 20240140094
- **Tech Stack:** Node.js, Express.js, PostgreSQL (Supabase), JWT (`jsonwebtoken`), `bcrypt`

## Daftar Endpoint API

### 1. Autentikasi (`/api/auth`)
- `POST /api/auth/register` — Registrasi akun baru (`USER` / `ADMIN`)
- `POST /api/auth/login` — Login & mendapatkan JWT `accessToken` + `refreshToken`
- `GET /api/auth/me` — Mendapatkan profil pengguna yang sedang login (Bearer Token)

### 2. Inventaris Alat (`/api/equipments`)
- `GET /api/equipments` — Daftar seluruh peralatan (mendukung `?search=` & `?category=`)
- `GET /api/equipments/:id` — Detail peralatan berdasarkan ID
- `POST /api/equipments` — Tambah alat baru *(Admin Only)*
- `PUT /api/equipments/:id` — Perbarui data/stok alat *(Admin Only)*
- `DELETE /api/equipments/:id` — Hapus alat *(Admin Only)*

### 3. Pengajuan Peminjaman (`/api/loans`)
- `POST /api/loans` — Ajukan peminjaman peralatan *(User)*
- `GET /api/loans` — Daftar peminjaman (Admin melihat semua, User melihat milik sendiri)
- `GET /api/loans/:id` — Detail peminjaman
- `PATCH /api/loans/:id/approve` — Setujui peminjaman & kurangi stok secara atomik *(Admin Only)*
- `PATCH /api/loans/:id/reject` — Tolak pengajuan peminjaman *(Admin Only)*
- `PATCH /api/loans/:id/cancel` — Batalkan pengajuan `PENDING` *(User pemilik)*

### 4. Verifikasi Pengembalian (`/api/returns`)
- `POST /api/returns` — Verifikasi pengembalian alat & kembalikan stok *(Admin Only)*
- `GET /api/returns` — Riwayat verifikasi pengembalian

## Cara Menjalankan Lokal
```bash
npm install
cp .env.example .env
node database/seed.js
npm run dev# 0094_API_EventGears