# DESIGN.md — Sistem Desain `alvainds`

Dokumen ini adalah referensi tunggal (*single source of truth*) sistem desain untuk **alvainds — Software Developer Portfolio & Personal Hub**. Seluruh token, tipografi, layout, komponen, dan aturan UX di bawah ini mengacu langsung pada implementasi aktif di [`src/styles/global.css`](src/styles/global.css), [`src/layouts/BaseLayout.astro`](src/layouts/BaseLayout.astro), dan halaman-halaman Astro terkait.

---

## 1. Identitas Visual & Atmosfer

- **Konsep**: *Layered Developer Portfolio & Personal Hub* — beranda (`/`) fokus sebagai etalase profesional ramah rekruter/klien (proyek unggulan, layanan, keahlian, profil, dan kontak), sementara sisi eksplorasi pribadi dipisahkan ke halaman tersendiri (`/tools` untuk *web tools* client-side dan `/radar` untuk *curated news radar*).
- **Atmosfer**: Monokrom minimalis dengan dukungan **Dark Mode (default)** berbasis `#000000` / `#ffffff` dan **Light Mode** (`html[data-theme='light']`), kartu ber-border *hairline* `1px`, kontras teks tinggi, dan aksen semantik hanya untuk status (`success`/`warning`/`danger`).
- **Arsitektur CSS**: 100% *vanilla CSS custom properties* di [`src/styles/global.css`](src/styles/global.css) tanpa framework CSS tambahan (menjaga *bundle* ringan dan bebas *build overhead*).

---

## 2. Palet Warna & Token Semantik

### 2.1 Surface & Background
| Token | Nilai | Penggunaan |
| :--- | :--- | :--- |
| `--bg` | `#000000` | Latar belakang utama `body` dan input form |
| `--surface` | `#0a0a0a` | Latar kartu (`.project-card`, `.tool-card`, `.radar-column`, `.skill-card`, `.form-card`, `.alert`) |
| `--surface-hover` | `#141414` | State `:hover` pada `.project-card` dan `.tool-card` |
| `--surface-alt` | `#171717` | Latar `.tag`, `.badge`, `.status-chip`, `.btn-secondary`, `.cover-wrap`, `.nav-links a:hover` |
| Header Glass | `--header-bg` (`rgba(0, 0, 0, 0.85)` dark / `rgba(255, 255, 255, 0.92)` light) | `header.site-header` dengan `backdrop-filter: saturate(180%) blur(14px)` |
| Mobile Nav Drawer | `--drawer-bg` (`rgba(10, 10, 10, 0.98)` dark / `rgba(255, 255, 255, 0.98)` light) | Drawer `.nav-links.is-open` pada layar `<= 1024px` |
| Inner Sub-card | `rgba(0, 0, 0, 0.55)` / `0.45` | `.stat-card` (`0.55`), `.radar-item` dan `.about-list-item` (`0.45`) |

### 2.2 Borders
| Token | Nilai | Penggunaan |
| :--- | :--- | :--- |
| `--border` | `#262626` | Border *hairline* `1px` standar pada semua kartu, navbar, footer, input, dan divider `.section-block` |
| `--border-strong` | `#404040` | Border `:hover` pada kartu, `.filter-pill`, dan `.btn-secondary` |

### 2.3 Teks
| Token | Nilai | Penggunaan |
| :--- | :--- | :--- |
| `--text` | `#ffffff` | Heading (`h1`–`h3`), teks utama, label form, nilai stat |
| `--text-secondary` | `#d4d4d4` | Teks isi detail proyek (`.detail-body`), `.tag`, `.alert` |
| `--text-muted` | `#8a8a8a` | Deskripsi section/kartu, metadata, placeholder label, navigasi non-aktif, footer |
| Placeholder Input | `#666666` | `input::placeholder` dan `textarea::placeholder` |

### 2.4 Aksen Utama (Monokrom)
| Token | Nilai | Penggunaan |
| :--- | :--- | :--- |
| `--accent` | `#ffffff` | `.btn-primary` (teks `#000000`), `.brand-dot`, border `.filter-pill.is-active`, fokus input |
| `--accent-hover` | `#d4d4d4` | Link `a`, hover `.btn-primary`, outline `:focus-visible` |
| `--accent-soft` | `rgba(255, 255, 255, 0.08)` | Latar `.hero-eyebrow`, `.icon-box` default |

### 2.5 Kategori (Web Tools & News Radar — Monokrom)
| Kategori | Token Utama | Token Soft | Penggunaan |
| :--- | :--- | :--- | :--- |
| Anime & Gacha / Bookmarks | `--cat-anime: #e5e5e5` | `--cat-anime-soft: rgba(255, 255, 255, 0.07)` | `.cat-anime-gacha`, `.icon-box.is-pink` |
| AI & LLM | `--cat-ai: #e5e5e5` | `--cat-ai-soft: rgba(255, 255, 255, 0.07)` | `.cat-ai`, `.icon-box` default |
| Dev & GitHub / Live Status | `--cat-dev: #e5e5e5` | `--cat-dev-soft: rgba(255, 255, 255, 0.07)` | `.cat-dev`, `.icon-box.is-emerald`, `.status-chip.is-live` |
| Developer Utilities | `--cat-tool: #e5e5e5` | `--cat-tool-soft: rgba(255, 255, 255, 0.07)` | `.icon-box.is-cyan` |

### 2.6 Status Semantik
| Status | Dark Mode (Teks / Bg / Border) | Light Mode (Teks / Bg / Border) | Penggunaan |
| :--- | :--- | :--- | :--- |
| Success | `#4ade80` / `rgba(74, 222, 128, 0.1)` / `rgba(74, 222, 128, 0.32)` | `#15803d` / `rgba(22, 163, 74, 0.08)` / `rgba(22, 163, 74, 0.3)` | `.alert-success`, `.tag-success`, `.availability-pill` |
| Warning | `#fbbf24` / `rgba(251, 191, 36, 0.1)` / `rgba(251, 191, 36, 0.32)` | `#b45309` / `rgba(217, 119, 6, 0.08)` / `rgba(217, 119, 6, 0.3)` | `.alert-warning`, `.tag-warning` |
| Danger | `#f87171` / `rgba(248, 113, 113, 0.12)` / `rgba(248, 113, 113, 0.35)` | `#dc2626` / `rgba(220, 38, 38, 0.08)` / `rgba(220, 38, 38, 0.3)` | `.alert-error`, `.btn-danger` |

---

## 3. Tipografi

### 3.1 Pasangan Font
Dimuat secara lokal via `@fontsource-variable` di [`src/layouts/BaseLayout.astro`](src/layouts/BaseLayout.astro):
- **Sans-Serif (`--font-sans`)**: `'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` — untuk heading, paragraf, tombol, dan form.
- **Monospace (`--font-mono`)**: `'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` — untuk `.hero-eyebrow`, `.stat-label`, `.section-meta`, `.filter-pill`, `.status-chip`, `.cat-pill`, `.tag`, dan `.badge`.

### 3.2 Skala Tipografi
| Elemen | Ukuran | Berat | Line Height | Letter Spacing | Catatan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `h1` Hero (`.hub-hero h1`) | `clamp(2rem, 3.6vw, 2.85rem)` | `700` | `1.15` | `-0.035em` | — |
| `h1` Detail / 404 | `clamp(1.75rem, 3vw, 2.3rem)` | `700` | — | `-0.03em` | — |
| `h2` Section (`.section-header h2`) | `clamp(1.35rem, 2.2vw, 1.65rem)` | `700` | — | `-0.025em` | — |
| `h3` Card (`.project-card h3`, `.card h3`) | `1.1rem` | `600` | `1.35` | `-0.015em` | — |
| `h3` Tool / Radar / Skill | `0.96rem–1rem` | `600` | — | — | — |
| `.hub-lead` | `1.04rem` | `400` | `1.7` | — | `max-width: 62ch` |
| Body / Detail (`.detail-body`) | `1rem` (`body`: `line-height: 1.65`) | `400` | `1.75` | — | `max-width: 68ch` |
| Deskripsi Kartu | `0.84rem–0.92rem` | `400` | `1.5–1.6` | — | `--text-muted` |
| Label Mono (`.tag`, `.filter-pill`, `.cat-pill`, `.status-chip`) | `0.72rem–0.78rem` | `400–500` | — | — | `--font-mono` |

---

## 4. Layout, Grid & Breakpoint Responsif

### 4.1 Dimensi Utama
- **Container**: `.container` menggunakan `max-width: var(--max-w)` (`1280px` untuk halaman publik) dan `.container-wide` memakai `var(--max-w-wide)` (`2048px` untuk `/admin`) dengan padding horizontal `var(--pad-x)` (`24px` desktop, `16px` pada `<= 639px`).
- **Sticky Navbar**: `height: 64px`, `z-index: 30`.
- **Section Rhythm**: `.section-block` memiliki `padding: 2.75rem 0` dan `border-bottom: 1px solid var(--border)` (kecuali blok terakhir).
- **Detail Proyek**: `.project-detail` dibatasi `max-width: 860px` dengan `padding: 2.5rem 0`.
- **Form Card**: `.form-card` dibatasi `max-width: 640px` dengan `padding: 1.5rem`.

### 4.2 Pola Grid & Breakpoint
| Komponen Grid | Desktop Default | Breakpoint & Perilaku |
| :--- | :--- | :--- |
| `.hub-hero` | `grid-template-columns: 1.35fr 0.85fr`, `gap: 2rem` | `<= 960px`: `1fr`, padding `2.25rem 0 2rem` |
| `.stat-grid` | `repeat(2, minmax(0, 1fr))`, `gap: 0.9rem` | Mengikuti kolom hero |
| `.projects-grid` | `repeat(auto-fit, minmax(min(360px, 100%), 1fr))`, `gap: 1.25rem` | Mengisi ruang proporsional dan bebas overflow di layar sempit |
| `.tools-grid` | `repeat(4, minmax(0, 1fr))`, `gap: 1.1rem` | `<= 1080px`: `2` kolom; `<= 600px`: `1` kolom |
| `.radar-grid` | `repeat(3, minmax(0, 1fr))`, `gap: 1.25rem` | `<= 1024px`: `1` kolom |
| `.skills-grid` | `repeat(4, minmax(0, 1fr))`, `gap: 1.1rem` | `<= 1080px`: `2` kolom; `<= 600px`: `1` kolom |
| `.nav-links` | `display: flex`, `gap: 0.35rem` | `<= 1024px`: disembunyikan di balik `#mobile-nav-toggle` (`.nav-links.is-open`) |

---

## 5. Sistem Komponen & Ikonografi

### 5.1 Navigasi & Brand
- **Brand**: `.brand` menampilkan `.brand-dot` (`8×8px`, `--accent`, `box-shadow: var(--dot-glow)`) + teks `alvainds`.
- **Navigasi Utama (`#site-nav`)**: Tautan ringkas ke Projects (`/#projects`, kondisional bila `projects.length > 0`), Tools (`/tools`), Radar (`/radar`), Skills (`/#skills`), About (`/#about`), dan Contact (`/#contact`). Ikon GitHub berada di `.nav-controls`.
- **Mobile Drawer**: Tombol `#mobile-nav-toggle` (`40×40px`) mengendalikan `.is-open`, memperbarui `aria-expanded`, dan tertutup otomatis saat link diklik atau tombol `Escape` ditekan.

### 5.2 Kartu & Elevasi
- **Radius**: `--radius: 12px` untuk kartu/alert/cover detail; `--radius-sm: 8px` untuk tombol, input, sub-kartu, dan thumbnail kartu; `999px` untuk pill (`eyebrow`, `filter-pill`, `status-chip`, `cat-pill`, `brand-dot`).
- **Shadow**: `--shadow-card: 0 1px 2px rgba(0, 0, 0, 0.45), 0 12px 28px rgba(0, 0, 0, 0.25)` pada `.project-card`, `.card`, `.stat-grid`, dan `.form-card`.
- **Hover Kartu**: `.project-card:hover` bergeser `translateY(-2px)` dengan `--surface-hover` dan `--border-strong`; `.tool-card:hover` berubah ke `--surface-hover` dan `--border-strong`.

### 5.3 Tombol (`.btn`)
- **Base**: `inline-flex`, `gap: 0.45rem`, `padding: 0.62rem 1.1rem`, `border-radius: var(--radius-sm)`, `font-weight: 600`, `font-size: 0.9rem`. State `:active` memberi `transform: translateY(1px)`.
- **Varian**:
  - `.btn-primary`: latar `--accent`, teks `#ffffff`, hover `--accent-hover`.
  - `.btn-secondary`: latar `--surface-alt`, teks `--text`, border `--border`, hover `#22222a` + `--border-strong`.
  - `.btn-danger`: latar `--danger-bg`, teks `--danger`, border `--danger-border`.

### 5.4 Tag, Filter Pill & Status Chip
- **TechTag ([`src/components/TechTag.astro`](src/components/TechTag.astro))**: `.tag` (`font-size: 0.75rem`, padding `0.22rem 0.58rem`, radius `6px`) dengan ikon SVG `13×13` (`fill="currentColor"`, `opacity: 0.85`).
- **Filter Pill (`.filter-pill`)**: Pill bulat monospace (`min-height: 40px`); state aktif `.is-active` memakai `--accent` dan teks `--accent-contrast`.
- **Status Chip (`.status-chip`)**: Pill monospace `0.72rem`; varian `.is-live` memakai `--cat-dev-soft` dan `--cat-dev`.
- **Category Pill (`.cat-pill`)**: `.cat-anime-gacha`, `.cat-ai`, `.cat-dev` sesuai palet kategori.

### 5.5 Ikonografi
- **Ikon UI (`lucide-astro`)**: Digunakan untuk navigasi, aksi tombol, dan kategori modul dengan `stroke-width={1.8}` (atau `2` pada CTA primer) dan ukuran `13px–20px`. Di dalam `.tool-card` dan `.skill-card`, ikon ditempatkan di `.icon-box` (`38×38px`, varian warna default/indigo, `.is-cyan`, `.is-emerald`, `.is-pink`).
- **Ikon Teknologi (`simple-icons`)**: Disediakan terpusat melalui [`src/lib/icons.ts`](src/lib/icons.ts) (`getTechIconPath`) dan dirender oleh `TechTag.astro`.

### 5.6 Form, Alert & Media Cover
- **Input & Textarea**: Padding `0.65rem 0.85rem`, latar `--bg`, border `--border`; state `:focus` memakai `outline: 2px solid var(--focus-ring)` dan `border-color: var(--accent)`.
- **Media Cover**: `.cover` dan `.detail-cover` wajib mempertahankan `aspect-ratio: 16 / 9` dan `object-fit: cover`. URL Cloudinary dioptimalkan melalui `optimizeCloudinaryUrl()` (`600px` di admin, `800px` di grid publik, `1200px` di halaman detail). Kartu proyek pertama menggunakan `loading="eager"` dan `fetchpriority="high"`; kartu berikutnya `loading="lazy"`.

---

## 6. Gerak (Motion), Aksesibilitas & Aturan UX Khusus

### 6.1 Motion
- **Kurva Easing**: `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`.
- **Durasi**: Transisi mikro cepat `0.12s–0.18s` (warna, border, transform hover).
- **Reduced Motion**: `@media (prefers-reduced-motion: reduce)` menonaktifkan `scroll-behavior: smooth` dan membatasi seluruh `transition-duration` menjadi `0.01ms`.

### 6.2 Aksesibilitas (a11y)
- `.skip-link` menuju `#main-content` muncul di pojok kiri atas saat menerima fokus keyboard.
- `:focus-visible` global menggunakan `outline: 2px solid var(--accent-hover)` dengan `outline-offset: 2px`.
- Semua ikon dekoratif wajib menyertakan `aria-hidden="true"`.
- Elemen interaktif wajib menjaga atribut ARIA: `aria-expanded` & `aria-controls` pada `#mobile-nav-toggle`, serta `aria-pressed` pada `.filter-pill`.
- Seleksi teks (`::selection`) menggunakan `var(--selection-bg)` dengan teks `var(--selection-text)`.

### 6.3 Aturan UX Wajib Proyek (`AGENTS.md`)
1. **Navigasi Publik Bersih**: Dilarang menampilkan tautan `/admin` di navbar atau footer publik.
2. **Form Admin Tersembunyi Default**: Di `/admin`, section `#add-project-section` wajib memiliki atribut `hidden` secara *default* dan hanya dibuka melalui tombol `#toggle-add-project` (kecuali saat mode edit proyek dipicu).
3. **Bahasa Antarmuka**: Seluruh *microcopy* antarmuka publik dan admin menggunakan Bahasa Inggris (`<html lang="en">`) yang ringkas, jelas, dan teknis-profesional.

---

## 7. Panduan Ekspansi & Do's / Don'ts

### 7.1 Blueprint Ekspansi Mendatang
- **Web Tools (`/tools/*`)**: Setiap modul utilitas baru mewarisi `BaseLayout.astro`, menggunakan `.tool-card` / `.form-card` sebagai kontainer kerja, `--font-mono` untuk input/output kode (JSON, JWT, Regex, Timestamp), dan pemrosesan 100% *client-side* tanpa beban server.
- **Live News Radar (`/radar`)**: Halaman terpisah untuk 3 kanal (`Anime & Gacha`, `AI & LLM News`, `GitHub & Skills`). Saat nantinya dihubungkan ke RSS/API, pertahankan struktur `.radar-column` + `.radar-item` dan kode warna `.cat-pill` masing-masing kanal, dengan pembaruan status `.status-chip` menjadi `.status-chip.is-live`.
- **Refaktor Styling Admin ([`src/pages/admin/index.astro`](src/pages/admin/index.astro))**: Inline `style="..."` yang masih ada pada badge status `Publik`/`Draft`, metadata urutan, dan grid header admin secara bertahap dipindahkan ke class utilitas terpusat di [`src/styles/global.css`](src/styles/global.css) agar konsisten dengan token `--success`, `--warning`, dan `--text-muted`.

### 7.2 Do's & Don'ts
- **Do**: Gunakan CSS custom properties yang sudah ada di `:root` sebelum menambah warna baru.
- **Do**: Gunakan `TechTag.astro` untuk semua badge teknologi agar ikon `simple-icons` konsisten.
- **Do**: Pertahankan rasio `16/9` pada semua gambar cover proyek dan optimasi ukuran via `optimizeCloudinaryUrl()`.
- **Don't**: Jangan menambahkan library CSS eksternal (Tailwind/Bootstrap) atau animasi berat yang melanggar prinsip ringan & Rp0.
- **Don't**: Jangan menuliskan nilai kredensial, token API, atau link `/admin` ke dokumen atau UI publik.
