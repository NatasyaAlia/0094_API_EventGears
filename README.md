# EventGears

Aplikasi peminjaman peralatan event yang terdiri dari REST API backend (**Express.js** & **PostgreSQL/Supabase**) dan klien Android (**Kotlin** & **Jetpack Compose**).

## Fitur Utama
- Manajemen katalog peralatan (`GET /api/equipments`, `PUT /api/equipments/{id}`)
- Pengajuan dan persetujuan peminjaman (`POST /api/loans`, `PATCH /api/loans/{id}/approve`)
- Pelacakan pengembalian dan verifikasi (`GET /api/returns`)
- Unggah/pratinjau dokumen pendukung (`permit_file_path`)

## Stack Teknologi
- Android: Kotlin, Jetpack Compose, Retrofit
- Backend: Node.js, Express.js, PostgreSQL / Supabase

## Catatan Pengembangan
- Pastikan format tanggal peminjaman/pengembalian menggunakan `YYYY-MM-DD`.
- Sesuaikan nama kolom `loan_requests` (`borrow_date`, `admin_notes`) dengan migrasi database yang aktif.
