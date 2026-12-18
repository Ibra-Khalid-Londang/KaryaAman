# KaryaAman

Workspace perlindungan kerja untuk freelancer kreatif lokal (desainer, ilustrator, editor, penulis) yang mendapat klien di luar marketplace, misalnya lewat DM Instagram, WhatsApp, atau kenalan.

```
Kontrak disetujui klien  →  Preview ber-watermark + revisi terhitung  →  Bayar  →  File asli terbuka
```

Isi kontrak bukan sekadar PDF. Kontrak menjadi **aturan yang dijalankan sistem**: batas revisi, biaya revisi tambahan, harga, dan syarat pembukaan file asli semuanya ditegakkan di server.

**Aplikasi live:** https://karya-aman.vercel.app (akun demo ada di bagian [Data demo](#data-demo))

Dibuat untuk lomba Web Application **Techcomfest 2027**, Sub-Tema 2 *Economy & Digital Empowerment*, mendukung **SDG 8: Decent Work and Economic Growth**.

## Masalah yang diselesaikan

| Masalah | Dampak ke freelancer | Jawaban KaryaAman |
|---|---|---|
| Klien menghilang setelah file dikirim | Kerja tidak dibayar | Klien hanya melihat preview ber-watermark; file asli terbuka setelah lunas |
| Revisi tanpa batas | Waktu habis, tarif per jam anjlok | Revisi dihitung sesuai kontrak; revisi di luar kontrak berbayar atau diblokir |
| Tidak ada kesepakatan tertulis | Tidak punya pegangan saat sengketa | Kontrak dengan persetujuan elektronik dan kode verifikasi |
| Bingung menentukan harga | Banting harga | Kalkulator tarif wajar |

## Cara kerja

**Freelancer** (punya akun):
1. Membuat proyek dan mengisi kontrak, lalu mengirim link rahasia ke klien lewat WhatsApp.
2. Setelah klien setuju, mengunggah karya. Server membuat preview ber-watermark secara otomatis.
3. Membaca permintaan revisi dan mengunggah versi baru.
4. Menerima pembayaran, lalu file asli terbuka untuk klien.

**Klien** (tanpa akun, cukup membuka link `/p/[token]`):
1. **Kontrak:** membaca, mengunduh PDF, mengetik nama, dan menyetujui.
2. **Hasil Karya:** melihat preview, lalu memilih *Minta revisi* atau *Setujui hasil*. Sisa revisi selalu terlihat.
3. **Pembayaran:** melihat tagihan, lalu membayar.
4. **Unduh:** mengunduh file asli setelah lunas.

## Status pengembangan

| Bagian | Status |
|---|---|
| Autentikasi, profil, proyek, dashboard | Selesai |
| Generator kontrak, PDF, persetujuan elektronik, halaman verifikasi | Selesai |
| Unggah karya, cek tipe file, preview ber-watermark (gambar & PDF) | Selesai |
| Preview untuk klien, revisi terhitung, persetujuan hasil | Selesai |
| Landing page | Selesai |
| Pembayaran manual (bukti transfer) dan pembukaan file asli | Selesai |
| Pembayaran Midtrans (sandbox) | Direncanakan |
| Kalkulator tarif wajar | Direncanakan |
| Deploy production (Vercel) | Selesai |

Rincian per tugas ada di [docs/TASKS.md](docs/TASKS.md).

## Teknologi

- **Next.js 16** (App Router) + **React 19** + TypeScript `strict`
- **Tailwind CSS v4** + komponen shadcn/ui yang dikustomisasi, lucide-react, sonner
- **Supabase**: Postgres (dengan Row Level Security), Auth, Storage privat
- **sharp** dan **pdf-lib** untuk watermark, **file-type** untuk cek isi file
- **@react-pdf/renderer** untuk PDF kontrak
- **react-hook-form** + **zod** untuk validasi; **date-fns** (locale Indonesia)
- **Midtrans Snap** (sandbox) untuk pembayaran online
- **Vitest** untuk unit test
- Hosting: Vercel (region Mumbai, `bom1`) dan Supabase (Mumbai), berdekatan agar cepat

Tidak memakai template UI atau website builder.

## Keamanan

Prinsip yang dijaga di seluruh kode (daftar lengkap di [AGENTS.md](AGENTS.md)):

- **Watermark dibuat di server.** File asli tidak pernah dikirim ke browser klien lalu ditutupi CSS. Preview gambar diperkecil ke 1200 px dan metadatanya dibuang; preview PDF hanya 2 halaman pertama.
- **Semua bucket Storage privat.** Akses hanya lewat signed URL berumur pendek: preview 5 menit, file asli 60 detik. Path file asli tidak pernah muncul di respons ke klien sebelum lunas.
- **Token klien** 32 byte acak. Database hanya menyimpan hash SHA-256-nya, jadi kebocoran database tidak membocorkan link klien.
- **Tipe file dicek dari isinya** (magic bytes), bukan dari ekstensi. File `.exe` yang diganti nama `.png` ditolak dan dihapus.
- **Logika bisnis hanya di server.** Batas revisi, tagihan, dan pembukaan file dihitung ulang di server dari data database, sehingga memanggil API langsung tidak bisa melewatinya.
- **Kontrak tidak bisa diubah setelah disetujui.** Persetujuan terikat pada hash isi kontrak, dan trigger database menolak perubahan.
- Setiap perubahan status proyek tercatat di linimasa yang tidak bisa ditulis oleh pengguna.

## Menjalankan secara lokal

Kebutuhan: Node.js 20 atau lebih baru, [pnpm](https://pnpm.io), dan satu proyek [Supabase](https://supabase.com) beserta [Supabase CLI](https://supabase.com/docs/guides/cli).

```bash
git clone https://github.com/amirullah310/KaryaAman.git
cd KaryaAman
pnpm install
cp .env.example .env.local
```

Isi `.env.local`:

| Variabel | Keterangan |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role/secret key. **Hanya dipakai di server**, jangan pernah dibagikan |
| `MIDTRANS_SERVER_KEY`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | Kunci Midtrans **sandbox** |
| `MIDTRANS_IS_PRODUCTION` | Biarkan `false` |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` untuk lokal |
| `HEALTHCHECK_SECRET` | String acak panjang untuk endpoint keepalive |

Terapkan skema database (tabel, RLS, fungsi, dan bucket Storage privat), lalu jalankan aplikasi:

```bash
supabase link --project-ref <ref-proyek-anda>
supabase db push
pnpm dev
```

Buka http://localhost:3000.

### Data demo

```bash
pnpm seed
```

Membuat ulang akun demo beserta 3 proyek di tahap berbeda: *Logo Kedai Kopi Senja* (menunggu keputusan klien), *Feed Instagram Batik Laras* (menunggu pembayaran, ada revisi berbayar), dan *Ilustrasi Buku Anak* (lunas, file asli terbuka). Link halaman klien untuk ketiganya dicetak di terminal; link ini hanya tampil sekali karena database menyimpan hash-nya saja.

| Akun demo freelancer | |
|---|---|
| Email | `demo@karyaaman.id` |
| Password | `DemoKarya2026!` |

## Perintah

| Perintah | Fungsi |
|---|---|
| `pnpm dev` | Server pengembangan |
| `pnpm build` | Build production |
| `pnpm start` | Menjalankan hasil build |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Pemeriksaan tipe TypeScript |
| `pnpm test` | Unit test (Vitest) |
| `pnpm seed` | Membuat ulang akun & data demo |
| `pnpm db:types` | Membuat ulang tipe TypeScript dari skema Supabase |

## Struktur folder

```
app/
  (public)/            landing, masuk, daftar, verifikasi kontrak
  dashboard/           area freelancer (proyek, profil)
  p/[token]/           halaman klien tanpa login
  api/
    deliverables/**    unggah, proses, preview, unduh  (otorisasi sesi freelancer)
    contracts/**       PDF kontrak                    (otorisasi sesi freelancer)
    client/[token]/**  semua endpoint klien           (otorisasi token klien)
    health/            keepalive
lib/                   logika inti: otorisasi, token, watermark, kontrak, revisi, format
components/            ui/ (shadcn), shared/, dashboard/, client/, landing/
supabase/migrations/   skema database
assets/fonts/          font watermark (dibundel ke serverless)
docs/                  PRD, daftar tugas, penjelasan kode
```

Dua pohon API sengaja dipisah: endpoint freelancer memakai sesi login, endpoint klien memakai token di URL. Satu handler tidak pernah mencampur keduanya.

## Dokumentasi

- [docs/PRD.md](docs/PRD.md): spesifikasi produk lengkap
- [docs/TASKS.md](docs/TASKS.md): urutan kerja per fase
- [docs/CODE_WALKTHROUGH.md](docs/CODE_WALKTHROUGH.md): penjelasan alur kode, keputusan desain, dan hasil uji per fase

## Catatan

Kontrak yang dibuat KaryaAman adalah draf perjanjian sederhana dengan jejak persetujuan elektronik. Kontrak ini bukan tanda tangan elektronik tersertifikasi dan bukan nasihat hukum. Pembayaran Midtrans berjalan dalam mode sandbox (simulasi).
