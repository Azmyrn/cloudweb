# PusatArsip — Sistem Penyimpanan Cloud Akademik (Bucket Storage)

Aplikasi **PusatArsip** berbasis **Next.js App Router** dan **Neon Serverless PostgreSQL** yang dirancang sesuai kebutuhan pengelolaan dokumen dan arsip akademik institusi pendidikan.

## Fitur Utama
- **Autentikasi Administrator (`/login`)**: Proteksi penuh menggunakan sesi JWT (`HttpOnly` cookie) tanpa *quick-fill* terbuka.
- **Manajemen Bucket Storage**:
  - 5 Bucket wajib bawaan: `bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, `bucket-arsip` lengkap dengan sub-label deskripsi.
  - Tambah bucket baru (format otomatis `bucket-<nama>`) dan hapus bucket dengan konfirmasi tong sampah.
- **Manajemen Struktur Folder**:
  - Folder bawaan sesuai ketentuan (`Data_Mahasiswa`, `Data_Nilai`, `Kartu_Rencana_Studi`, `Transkrip_Nilai`, `Data_Dosen`, `RPS`, `Materi_Pengajaran`, dll.).
  - Buat folder/subfolder baru, hapus folder, dan navigasi *breadcrumb*.
- **Unggah, Pratinjau & Unduh File**:
  - Mendukung **Drag-and-Drop** maupun tombol **Unggah File** untuk format **PDF, DOCX, XLSX, JPG** (maksimal 8 MB per file).
  - Tersedia minimal 3 file contoh pada setiap bucket di folder terkait.
  - Pratinjau langsung (PDF/JPG/teks), unduh berkas asli, serta hapus file dengan ikon tong sampah.
- **Pencarian Dokumen Real-Time**:
  - Pencarian instan berdasarkan nama file maupun kata kunci dokumen lintas bucket atau di dalam bucket aktif.

## Cara Menjalankan di Lokal
1. Ekstrak folder project dan masuk ke direktori project:
   ```bash
   cd pusat-arsip
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local` dan isi `DATABASE_URL` dari Neon PostgreSQL:
   ```bash
   cp .env.example .env.local
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Buka `http://localhost:3000` (otomatis diarahkan ke `/login` dan menginisialisasi tabel serta data awal Neon PostgreSQL).

## Deployment ke Vercel
1. Push repository ke GitHub.
2. Import project di Vercel.
3. Tambahkan Environment Variables (`DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`).
4. Klik **Deploy**.
