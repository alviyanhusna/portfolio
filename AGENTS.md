# AGENTS.md — Portfolio Web (`alvainds`)

Panduan kerja AI Agent untuk repositori portofolio **Alviyan Dhafin Husna**.

## 1. Ringkasan Proyek
- **Arsitektur**: Portofolio developer SSR **Rp0 selamanya (tanpa kartu kredit)** menggunakan **Astro 7** (`output: 'server'`) dengan adapter `@astrojs/vercel`.
- **Database**: **Neon PostgreSQL Serverless** via `@neondatabase/serverless`.
- **Media**: **Cloudinary** *signed upload* (`SHA-1` Web Crypto, maksimal 5 MB untuk JPEG/PNG/WebP/PDF).
- **Keamanan & Auth**:
  - **Cloudflare Turnstile** anti-spam pada form kontak publik.
  - **Admin Auth** (`/admin`) *self-hosted* menggunakan PBKDF2-SHA256 (`ADMIN_PASSWORD_HASH`) dan cookie HTTP-only bertanda tangan HMAC-SHA256 (`SESSION_SECRET`).

## 2. Struktur Penting
- `src/lib/` — Utilitas *framework-agnostic*: `env.ts`, `db.ts`, `cloudinary.ts`, `auth.ts`, `turnstile.ts`, `http.ts`.
- `src/pages/api/` — Endpoint API: `health.ts`, `projects/index.ts`, `projects/[id].ts`, `contact.ts`, `upload-sign.ts`, `auth/login.ts`, `auth/logout.ts`.
- `src/pages/index.astro` — Halaman utama publik (profil, keahlian, daftar proyek dari Neon, form kontak Turnstile).
- `src/pages/admin/index.astro` — Panel admin untuk mengelola proyek dan membaca pesan masuk.
- `migrations/0001_init.sql` — Skema awal PostgreSQL (`projects`, `media_assets`, `contact_messages`).
- `scripts/hash-password.mjs` — Generator `ADMIN_PASSWORD_HASH` dan `SESSION_SECRET`.

## 3. Perintah Harian (Docker)
Jalankan perintah pengembangan dari direktori Docker Compose induk:
- Jalankan container: `docker compose up -d`
- Terapkan perubahan halaman/file (jika hot-reload Windows tertahan): `docker restart portfolio-astro`
- Uji build produksi: `docker exec portfolio-astro npm run build`
- Generate hash password admin baru: `docker exec portfolio-astro npm run hash-password "<password-baru>"`

## 4. Aturan Wajib
1. **Keamanan Rahasia**: Dilarang keras me-commit `.env`, `.dev.vars`, `.agents/`, `.agent_progress.md`, atau menuliskan nilai secret mentah ke file Markdown.
2. **Prinsip Rp0**: Pertahankan seluruh stack 100% gratis tanpa kartu kredit.
3. **Preferensi UI/UX Admin**:
   - Jangan tampilkan tautan `/admin` di navigasi publik.
   - Pada `/admin`, form **Tambah Proyek Baru** harus tetap tersembunyi secara *default* di balik tombol `#toggle-add-project`.
4. **GitHub**: Gunakan akun `alviyanhusna` untuk operasi `git` dan `gh` pada repositori ini.
5. **Verifikasi Live Dev Server**: Setelah mengubah file di `src/` atau `astro.config.mjs`, wajib verifikasi `npm run check`/`npm run build` sekaligus respons live `http://localhost:4321/` (jalankan `docker restart portfolio-astro` jika `astro.config.mjs` diubah atau HTML live belum mencerminkan perubahan terbaru) sebelum menyatakan tugas selesai.
