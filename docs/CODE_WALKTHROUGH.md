# Code Walkthrough — persiapan verifikasi & final

Diisi bertahap oleh agen di akhir setiap fase (lihat skill `kerjakan-fase`).
Tujuan: setiap anggota tim bisa menjelaskan **apa**, **di mana**, dan **kenapa** dari setiap bagian penting.

Format tiap bagian:

```
## <Nama fitur>
**File:** daftar path
**Alur:** 3–6 langkah singkat
**Keputusan desain & alasannya:**
**Pertanyaan juri yang mungkin + jawaban:**
```

---

## Arsitektur singkat
- Next.js (frontend + API) di Vercel, Supabase (Postgres, Auth, Storage) di Singapore.
- Dua cara otorisasi yang sengaja dipisah: sesi freelancer (`api/deliverables`, `api/contracts`) dan token klien (`api/client/[token]`).
- File asli tidak pernah publik; klien hanya menerima preview ber-watermark buatan server sampai lunas.

## Pertanyaan umum yang perlu dikuasai
1. **"Kalau klien screenshot preview?"** — Tidak bisa dicegah sepenuhnya di web mana pun. Karena itu preview beresolusi rendah dan diberi watermark berulang yang memuat nama klien serta kode proyek, sehingga tidak layak dipakai komersial dan bisa dilacak sumbernya.
2. **"Apakah ini escrow?"** — Bukan. KaryaAman tidak menahan dana. Pembayaran langsung ke freelancer (transfer) atau lewat Midtrans mode simulasi. Yang dijaga adalah file asli, bukan uangnya.
3. **"Kontraknya sah?"** — Ini draf perjanjian sederhana dengan jejak persetujuan elektronik (nama, waktu, IP, kode verifikasi). Bukan tanda tangan elektronik tersertifikasi dan bukan nasihat hukum; disclaimer ada di PDF.
4. **"Bagian mana yang dibantu AI?"** — (isi jujur) + tunjukkan bahwa kamu paham alurnya.

---

## Fase 0 — Fondasi: Supabase client, autentikasi, health check

**File:**
- `lib/supabase/server.ts` — client dengan sesi user (anon key + cookie, tunduk RLS)
- `lib/supabase/admin.ts` — client service role (`import "server-only"`)
- `lib/supabase/env.ts`, `lib/supabase/database.types.ts`
- `lib/auth.ts` — `requireFreelancer()`, `getFreelancerOrNull()`, `requireProjectOwner()`
- `proxy.ts` — refresh sesi + proteksi `/dashboard/**`
- `app/(public)/auth-actions.ts` — server action `signIn`, `signUp`, `signOut`
- `app/(public)/masuk`, `app/(public)/daftar`, `components/auth/*`
- `lib/schemas.ts` — skema zod form masuk/daftar
- `app/api/health/route.ts`, `lib/secure-compare.ts` (+ test)
- `app/globals.css` (design token), `app/layout.tsx` (font), `next.config.ts`, `vercel.json`

**Alur daftar/masuk:**
1. Form (react-hook-form + zod) memvalidasi di browser agar umpan balik cepat.
2. Data dikirim ke server action; server **memvalidasi ulang** dengan skema zod yang sama.
3. Supabase Auth membuat user; trigger database `handle_new_user()` otomatis membuat baris `profiles`.
4. Sesi disimpan di cookie. `proxy.ts` me-refresh cookie tiap request ke `/dashboard`, `/masuk`, `/daftar`.
5. Halaman dashboard tetap memanggil `requireFreelancer()` sendiri (proxy bukan satu-satunya penjaga).

**Keputusan desain & alasannya:**
- **Dua client Supabase.** Client sesi (anon key) dipakai untuk data freelancer sehingga RLS ikut menjaga. Client service role hanya di server, untuk tabel turunan dan akses klien-token, *setelah* kode memeriksa otorisasi. `import "server-only"` membuat build gagal jika file itu ter-import ke browser.
- **`getUser()`, bukan `getSession()`.** `getSession` hanya membaca cookie (bisa dipalsukan); `getUser` memvalidasi token ke server Supabase Auth.
- **`requireProjectOwner` → 404**, bukan 403, untuk proyek milik orang lain, agar ID proyek valid tidak bisa ditebak. Ada filter `freelancer_id` di kode **dan** RLS di database (pertahanan berlapis).
- **Anti open-redirect**: parameter `?next=` setelah login hanya diterima jika diawali `/dashboard`.
- **Health check** membandingkan secret dengan `timingSafeEqual` (atas hash SHA-256 kedua sisi) supaya tidak rentan timing attack.
- **`cacheComponents` dimatikan** di `next.config.ts`: hampir semua halaman dinamis (bergantung login), dan route watermark butuh `export const runtime = 'nodejs'` yang tidak didukung saat fitur itu aktif. Lebih sederhana dijelaskan.
- `outputFileTracingIncludes` memastikan font TTF watermark ikut terbundel ke fungsi serverless Vercel.

**Pertanyaan juri yang mungkin + jawaban:**
1. *"Kalau seseorang menghapus proxy.ts, apakah dashboard terbuka?"* — Tidak. Setiap halaman dashboard memanggil `requireFreelancer()`, dan query data memakai client sesi yang dibatasi RLS. Proxy hanya lapisan pertama + tempat refresh cookie.
2. *"Kenapa service role key aman?"* — Tidak berprefix `NEXT_PUBLIC_`, sehingga tidak pernah dibundel ke browser; file pemakainya ber-`import "server-only"`; dan selalu dipakai setelah pengecekan otorisasi di kode.
3. *"Kenapa validasi zod dua kali?"* — Validasi di browser hanya untuk kenyamanan. Siapa pun bisa memanggil server action langsung tanpa form, jadi yang menentukan adalah validasi di server.

---

## Fase 1 — Proyek, layout dashboard, linimasa

**File:**
- `app/dashboard/layout.tsx`, `components/dashboard/nav-links.tsx` (sidebar desktop + navigasi bawah ponsel), `user-menu.tsx`, `page-header.tsx`
- `app/dashboard/page.tsx` — daftar proyek + ringkasan (aktif, menunggu bayar, total diterima)
- `app/dashboard/proyek/actions.ts` — server action `createProject`, `updateProject`, `deleteProject`
- `app/dashboard/proyek/baru`, `[id]`, `[id]/ubah`; `components/dashboard/project-form.tsx`, `delete-project-button.tsx`
- `app/dashboard/profil/*`, `components/dashboard/profile-form.tsx`
- `components/shared/status-badge.tsx`, `flow-stepper.tsx`, `timeline.tsx`, `rupiah-input.tsx`
- `lib/project-code.ts`, `lib/project-status.ts`, `lib/events.ts`, `lib/event-labels.ts`, `lib/phone.ts`, `lib/format.ts`, `lib/schemas.ts` (+ unit test masing-masing)

**Alur buat proyek:**
1. Form (react-hook-form + zod) → server action `createProject`.
2. Server memvalidasi ulang dengan `projectSchema` (teks "1.500.000" → angka 1500000).
3. `freelancer_id` diambil dari **sesi**, bukan dari form. Insert lewat client sesi, sehingga RLS juga menolak jika tidak cocok.
4. Kode `KA-XXXXX` dibuat acak; jika bentrok (unique violation `23505`), coba lagi maksimal 5 kali.
5. `logEvent('project_created')` ditulis via service role → redirect ke detail proyek.

**Keputusan desain & alasannya:**
- **Kode proyek** memakai alfabet tanpa 0/O/1/I/L dan `crypto.randomInt` (acak kriptografis, tanpa bias modulo). 31⁵ ≈ 28,6 juta kombinasi.
- **Ubah/hapus hanya saat `draft`.** Kondisi `.eq('status','draft')` ada *di dalam* query update/delete, bukan dicek terpisah, jadi tidak ada celah waktu antara cek dan aksi. Setelah kontrak dikirim, harga/batas revisi tidak bisa diubah diam-diam.
- **`project_events` hanya bisa ditulis service role.** RLS hanya mengizinkan baca, sehingga freelancer tidak bisa memalsukan riwayat (mis. menambah "Klien menyetujui kontrak").
- **`requireFreelancer` di-`cache()`** per request: layout + halaman cukup sekali memanggil Supabase Auth. Halaman tetap memanggilnya sendiri karena layout tidak dirender ulang saat navigasi.
- **Uang** disimpan sebagai bilangan bulat Rupiah; `RupiahInput` menampilkan "1.500.000" tetapi hanya menyimpan digit.
- **Nomor WhatsApp** dinormalkan ke `62xxx` (format `wa.me`) di server.
- **Kontras warna**: teks badge memakai varian `-strong` dari token yang sama agar lolos WCAG AA (≥ 4,5:1).

**Uji yang sudah dijalankan (2 akun, server produksi lokal):** freelancer C membuka detail/ubah proyek milik B → 404; C memanggil server action ubah/hapus proyek B → tidak berubah; proyek non-draf tidak bisa diubah/dihapus; ID ngawur → 404; tanpa login → redirect `/masuk`.

**Pertanyaan juri yang mungkin + jawaban:**
1. *"Bagaimana kalau freelancer lain menebak URL proyek orang lain?"* — `requireProjectOwner` mengambil proyek dengan client sesi (RLS) **dan** filter `freelancer_id = user.id`. Hasilnya 404, sama dengan proyek yang tidak ada, jadi penyerang bahkan tidak tahu ID itu valid.
2. *"Bisakah server action dipanggil langsung tanpa UI untuk mengubah harga setelah kontrak dikirim?"* — Tidak. Server action memvalidasi ulang semua input dengan zod dan query update mensyaratkan `status = 'draft'`. Sudah diuji dengan memanggil action langsung.
3. *"Kenapa kode proyek tidak memakai angka urut saja?"* — Angka urut membocorkan jumlah proyek dan mudah ditebak. Kode acak pendek tetap mudah dibaca di watermark dan order Midtrans.

---

## Fase 2 — Kontrak, link rahasia klien, persetujuan elektronik

**File:**
- `lib/contract/schema.ts` — `ContractTermsSchema` (snapshot yang disimpan), `contractFormSchema` (form), `buildContractTerms()`, `termsToFormInput()`
- `lib/contract/hash.ts` — `canonicalJson()` + `hashContractTerms()` (SHA-256); `lib/contract/verification.ts` — kode verifikasi 8 karakter
- `lib/contract/articles.ts` — teks 9 pasal; **satu sumber** untuk pratinjau, halaman klien, dan PDF
- `lib/contract/presets.ts` — contoh isi per jenis jasa (logo, ilustrasi, konten sosmed, video, tulisan, foto)
- `lib/contract/ContractPdf.tsx`, `lib/contract/pdf-response.tsx` — PDF @react-pdf/renderer
- `lib/client-token.ts` (murni) + `lib/client-access.ts` (`resolveClientToken`, server-only)
- `supabase/migrations/20261211000000_contract_functions.sql` — fungsi `send_contract`, `accept_contract`
- `app/dashboard/proyek/contract-actions.ts` — server action `sendContract`, `rotateClientLink`
- `components/dashboard/contract/*` — editor + pratinjau langsung, ringkasan kontrak, dialog link sekali tampil
- `app/p/[token]/page.tsx`, `components/client/accept-contract-form.tsx`, `app/api/client/[token]/contract/{pdf,accept}/route.ts`
- `app/api/contracts/[id]/pdf/route.ts` (freelancer), `app/(public)/verifikasi/page.tsx` (publik)

**Alur:**
1. Freelancer mengisi form kontrak; pratinjau di sebelahnya dibangun ulang setiap ketikan dari `buildContractArticles()`.
2. `sendContract` memvalidasi ulang form (zod), mengambil identitas Pihak Pertama dari **profil di server**, menyusun snapshot, memvalidasinya dengan `ContractTermsSchema`, lalu menghitung `terms_hash`.
3. Token 32 byte dibuat; hanya **hash**-nya yang dikirim ke fungsi SQL `send_contract`, yang dalam satu transaksi: kunci baris proyek → versi lama jadi `superseded` → kontrak baru `sent` → angka harga/revisi di `projects` disalin dari snapshot → status `awaiting_agreement`.
4. Token mentah dikembalikan sekali ke browser freelancer (dialog Salin / Kirim via WhatsApp), lalu dilupakan.
5. Klien membuka `/p/[token]` → token di-hash → dicari di `projects.client_token_hash`. Event `contract_viewed` dicatat sekali per versi.
6. Klien mengetik nama + centang → `POST /api/client/[token]/contract/accept` membawa `contractId` + `termsHash` versi yang ia baca → fungsi SQL `accept_contract` mencocokkan hash, menyimpan nama/IP/UA/waktu, dan status proyek jadi `active` dalam satu transaksi.
7. Trigger database (`contracts_lock_accepted`) menolak perubahan isi kontrak yang sudah disetujui, bahkan dari service role.

**Keputusan desain & alasannya:**
- **Snapshot + hash.** Kontrak disimpan sebagai JSON beku. JSON kanonik (kunci diurutkan) memastikan isi yang sama selalu menghasilkan hash yang sama; satu karakter berubah → hash berubah total.
- **Persetujuan terikat hash.** Jika freelancer merevisi kontrak saat klien sedang membaca, persetujuan klien ditolak (409) dan klien diminta memuat ulang. Klien tidak mungkin menyetujui isi yang belum ia lihat.
- **Fungsi SQL transaksional + `for update`.** Kontrak dan status proyek tidak pernah tidak sinkron; klik ganda menghasilkan tepat satu persetujuan (diuji: dua request bersamaan → 200 dan 409). Fungsi hanya bisa dieksekusi `service_role` (hak `anon`/`authenticated` dicabut; diuji → error 42501).
- **Angka di `projects` mengikuti kontrak.** Batas revisi & harga yang nanti dipakai server untuk revisi/tagihan selalu berasal dari kontrak yang dikirim.
- **Token hanya ditampilkan sekali.** Database menyimpan hash, jadi link tidak bisa "dilihat lagi". Jika hilang/bocor → **Buat link baru** (rotasi): hash diganti, link lama langsung 404.
- **Header untuk URL bertoken:** `Referrer-Policy: no-referrer` (token tidak ikut terkirim ke situs lain saat klien mengklik link keluar), `X-Robots-Tag: noindex`, `Cache-Control: private, no-store`.
- **Satu sumber teks pasal** untuk web dan PDF → tidak mungkin terjadi "yang dibaca di web beda dengan PDF".
- **Waktu selalu WIB** (`Intl.DateTimeFormat` dengan `timeZone: "Asia/Jakarta"`), karena server Vercel berjalan di UTC.
- **Verifikasi publik** hanya menampilkan nama klien tersamar ("K**** K*** S****").
- Catatan teknis PDF: `lineHeight` dipasang per teks (bukan di `Page`) karena di `Page` footer `fixed` tidak dirender; pemenggalan kata bahasa Inggris dimatikan.

**Uji end-to-end (47 cek, server produksi lokal):** RPC ditolak untuk user biasa/anon; freelancer lain tidak bisa kirim/rotasi/unduh PDF; revisi → v1 `superseded`, v2 `sent`, harga proyek ikut; setuju versi lama/hash palsu → 409; tanpa centang → 422; token palsu/format rusak → 404; klik ganda → satu menang; trigger menolak perubahan kontrak disetujui; link lama mati setelah rotasi; `/verifikasi` membedakan versi disetujui/digantikan/tidak ada.

**Pertanyaan juri yang mungkin + jawaban:**
1. *"Bagaimana kalau database bocor, apakah link klien ikut bocor?"* — Tidak. Yang disimpan hanya SHA-256 token. Token 256-bit acak, jadi tidak bisa ditebak atau dibalik dari hash.
2. *"Bagaimana membuktikan klien menyetujui isi tertentu, bukan versi yang diubah belakangan?"* — Persetujuan menyimpan nama, waktu, IP, user agent, dan terikat ke `terms_hash` versi yang dibaca. Setelah disetujui, trigger database menolak perubahan isi. Kode verifikasi di PDF bisa dicek di `/verifikasi`.
3. *"Kenapa memakai fungsi database, bukan dua query dari Next.js?"* — Agar atomik: kontrak dan status proyek berubah bersamaan atau tidak sama sekali, dan `for update` mencegah balapan (klik ganda/dua tab).
4. *"Apakah kontrak ini sah secara hukum?"* — Ini draf perjanjian sederhana dengan jejak persetujuan elektronik, bukan tanda tangan elektronik tersertifikasi; disclaimer tercetak di setiap halaman PDF.

## Fase 3 — Unggah karya & preview ber-watermark

**File:**
- `lib/deliverables.ts` (murni, + unit test) — batas 20 MB, daftar tipe (JPG/PNG/WEBP/PDF), skema zod unggahan, `originalPath()`/`previewPath()`, `isDetectedTypeAccepted()`
- `lib/watermark.ts` — `watermarkImage()` (sharp + SVG), `watermarkPdf()` (pdf-lib), `escapeXml()`; `lib/watermark-label.ts` — teks "PREVIEW • nama klien • kode • tanggal"
- `assets/fonts/PlusJakartaSans-Bold.ttf` — font watermark dibundel agar hasil sama di laptop dan di Vercel
- `app/api/deliverables/route.ts` — POST: buat baris `uploading` + signed upload URL
- `app/api/deliverables/[id]/process/route.ts` — POST: cek magic bytes → buat preview → `ready`
- `app/api/deliverables/[id]/preview/route.ts` (signed URL 300 detik) dan `/download/route.ts` (file asli, 60 detik), keduanya khusus freelancer pemilik
- `components/dashboard/deliverables/*` — dropzone (seret & lepas, progres), daftar versi, isi tab File & Revisi

**Alur:**
1. Browser memeriksa tipe & ukuran dulu, hanya untuk kenyamanan (pesan cepat). Server tetap memeriksa ulang semuanya.
2. `POST /api/deliverables`: validasi zod → proyek milik freelancer (RLS) → status harus `active` → nomor versi = versi terakhir + 1 → baris `uploading` → `createSignedUploadUrl`.
3. Browser mengunggah file **langsung ke Supabase Storage** (bucket privat `originals`) lewat URL bertanda tangan itu, memakai `XMLHttpRequest` agar persentase progres bisa ditampilkan (`fetch` belum punya progres unggah).
4. `POST .../process`: server mengunduh file asli, membaca **magic bytes** (`file-type`), mencocokkannya dengan tipe yang diklaim. Jika tidak cocok (mis. `.exe` diganti nama `.png`) → file asli dihapus, status `failed`, respons 422.
5. Jika cocok → watermark dibuat **di server**: gambar diperkecil ke maks 1200 px, diberi pola teks diagonal, disimpan sebagai WEBP tanpa metadata; PDF diberi teks di setiap halaman. Hasil disimpan di bucket `previews` → status `ready` → event `deliverable_uploaded`.
6. Daftar versi menampilkan thumbnail dari `/preview` (redirect ke signed URL), tombol "Lihat preview" dan "Unduh asli".

**Keputusan desain & alasannya:**
- **Unggah langsung ke Storage, bukan lewat server Next.js.** Batas body Vercel ~4,5 MB; file karya bisa 20 MB. URL bertanda tangan hanya berlaku untuk satu path yang ditentukan server.
- **Dua langkah (buat baris → proses).** Status `uploading/processing/ready/failed` membuat setiap kegagalan terlihat dan proses tidak bisa dijalankan dua kali (kedua kalinya → 409).
- **Magic bytes, bukan ekstensi/Content-Type**, karena keduanya bisa dipalsukan pengirim.
- **Watermark dibakar ke file preview**, bukan ditutupi CSS. Klien tidak pernah menerima file asli, jadi "inspect element" atau screenshot tetap mendapat versi ber-watermark. Gambar juga diperkecil, sehingga preview tidak layak dipakai sebagai file final.
- **Nama klien di watermark di-escape** sebelum masuk SVG, mencegah teks seperti `<script>` atau `&` merusak/menyusup ke SVG.
- **Signed URL berumur pendek** (preview 300 detik, asli 60 detik) dan respons redirect diberi `Cache-Control: private, no-store`. Tidak pernah memakai URL publik.

**Uji end-to-end:** PNG → `ready` (WEBP 1200×750, tanpa EXIF); PDF 2 halaman → `ready`; `.exe` berganti nama `.png` → 422 dan file asli terhapus; unggah ke proyek `draft` → 409; proses ulang → 409; preview & unduh asli → 200 lewat signed URL; event tercatat per versi.

**Pertanyaan juri yang mungkin + jawaban:**
1. *"Bagaimana kalau klien screenshot preview?"* — Yang ia dapat adalah gambar beresolusi rendah dengan watermark berisi namanya sendiri dan kode proyek, jadi tidak layak dipakai dan bisa dilacak sumbernya.
2. *"Bagaimana kalau orang mengunggah file berbahaya dengan ekstensi .png?"* — Server membaca byte awal file; jika bukan PNG/JPG/WEBP/PDF asli, file langsung dihapus dan ditolak.
3. *"Kenapa progres unggah pakai XMLHttpRequest?"* — `fetch` di browser belum menyediakan event progres untuk upload; XHR punya `upload.onprogress`.

## Fase 4 — Sisi klien: preview, revisi, persetujuan hasil

**File:**
- `lib/revisions.ts` (murni, + unit test) — `describeNextRevision()` (gratis / berbayar / diblokir), `evaluateRevisionRequest()`, `remainingFreeRevisions()`, `findLatestReady()`, skema zod `revisionRequestSchema`
- `lib/client-access.ts` — `getClientDeliverables()` (kolom aman saja), `getRevisionRequests()`, `getDecidableDeliverable()`
- `lib/project-status.ts` — `canClientViewDeliverables()`
- `app/api/client/[token]/deliverables/route.ts` — GET daftar versi (tanpa path bucket)
- `app/api/client/[token]/deliverables/[id]/preview/route.ts` — GET, redirect ke signed URL `previews` 300 detik
- `app/api/client/[token]/deliverables/[id]/revision/route.ts` — POST minta revisi
- `app/api/client/[token]/deliverables/[id]/approve/route.ts` — POST setujui hasil → `awaiting_payment`
- `components/client/deliverable-step.tsx`, `components/client/review-actions.tsx` — langkah 2 halaman klien
- `components/shared/revision-counter.tsx` ("Sisa revisi: N dari M"), `components/shared/preview-viewer.tsx`
- `components/dashboard/deliverables/*` — freelancer melihat catatan revisi + badge "Revisi berbayar"

**Alur:**
1. Klien membuka `/p/[token]`. Server memuat versi `ready` (tanpa kolom path) dan riwayat revisi. Gambar dimuat dari `/api/client/[token]/deliverables/[id]/preview`, yang mengarahkan ke signed URL bucket `previews`.
2. Panel kuning "Bagaimana hasilnya?" hanya muncul untuk **versi ready terbaru yang belum diputuskan**.
3. **Minta revisi:** server mengecek token → status `active` → versi terbaru & belum diputuskan → menghitung jumlah revisi tercatat → `evaluateRevisionRequest()` dengan angka kontrak dari tabel `projects`:
   - ronde ≤ batas → gratis;
   - di atas batas dan biaya > 0 → wajib `acceptExtraFee: true` (jika tidak, 422), tercatat `is_extra = true`;
   - di atas batas dan biaya 0 → 403 "Batas revisi sesuai kontrak sudah habis."
4. **Setujui hasil:** versi ditandai `approved`, status proyek `active → awaiting_payment`, event `deliverable_approved`.
5. Freelancer melihat catatan revisi di bawah tiap versi, badge "Revisi berbayar", dan sisa revisi di tab File & Revisi.

**Keputusan desain & alasannya:**
- **Aturan revisi di fungsi murni + dihitung ulang di server.** Angka yang dikirim browser tidak dipakai sama sekali (body hanya `notes` dan centang biaya). Memanggil API langsung dengan curl tetap kena batas yang sama.
- **Revisi berbayar butuh persetujuan eksplisit.** Server tidak menganggap klien setuju; tanpa centang → ditolak, jadi tagihan tidak bisa bertambah diam-diam.
- **Hanya versi terbaru yang bisa diputuskan**, supaya klien tidak bisa menyetujui versi lama yang lebih murah/berbeda dan yang dibayar selalu versi terakhir yang ia lihat.
- **Klaim keputusan dengan update bersyarat** (`client_decision IS NULL`). Dua klik bersamaan → hanya satu update yang mengenai baris, yang lain 409 (diuji). Ditambah `unique(project_id, round)` dan `unique(deliverable_id)` di database sebagai pengaman terakhir. Jika langkah kedua gagal, langkah pertama dikembalikan agar data tidak setengah jadi.
- **Transisi status bersyarat** (`.eq('status', 'active')`), jadi proyek tidak bisa disetujui dua kali atau melompati status.
- **Tidak ada path bucket di respons klien.** Query klien tidak memilih `original_path`/`preview_path`; HTML halaman klien diuji tidak memuat string `originals`.
- **ID karya selalu dicocokkan dengan `project_id` dari token**, sehingga ID karya proyek lain tidak berguna walau diketahui (diuji → 404).

**Uji end-to-end (18 cek):** daftar versi tanpa path; preview → 302 ke `previews`; karya proyek lain lewat token berbeda → 404; token palsu → 404; catatan kosong → 422; revisi ke-1 gratis; revisi kedua di versi yang sama → 409; `max_revisions=1, fee=0`: revisi ke-2 → 403 walau dicentang; setujui versi lama → 409; klik ganda setujui → tepat satu 200; status → `awaiting_payment`; revisi setelah disetujui → 409; `fee>0`: revisi ke-2 tanpa centang → 422, dengan centang → `is_extra`; HTML klien tanpa `originals`.

**Pertanyaan juri yang mungkin + jawaban:**
1. *"Bagaimana kalau klien memanggil API langsung untuk revisi gratis tanpa batas?"* — Server menghitung jumlah revisi dari database dan memakai batas dari kontrak; body request tidak membawa angka apa pun. Hasilnya 403 atau wajib setuju biaya.
2. *"Kalau klien klik 'Minta revisi' dua kali cepat-cepat?"* — Update bersyarat `client_decision IS NULL` hanya bisa berhasil sekali; ditambah constraint unique di database.
3. *"Kenapa tidak memakai fungsi SQL seperti di kontrak?"* — Di sini cukup update bersyarat + constraint unique: setiap langkah dijaga kondisi, dan langkah pertama dibatalkan bila langkah kedua gagal. Tidak perlu migrasi tambahan.

## Fase 5 — Tagihan, bukti transfer, dan pembukaan file asli

**File:**
- `lib/billing.ts` (murni, + unit test) — `computeAmountDue()` = harga + biaya revisi tambahan × jumlah revisi berbayar; `billingBreakdown()`
- `lib/payments.ts` (murni, + unit test) — batas 5 MB, skema zod unggah/konfirmasi/tolak, `proofPath()`
- `lib/payment-access.ts` — `getProjectBilling()` (dihitung ulang dari database), `getPayments()`, `getFreelancerBankAccount()`
- `app/api/client/[token]/payments/manual/route.ts` (signed upload URL) dan `.../manual/confirm/route.ts` (cek magic bytes → catat `pending`)
- `app/api/client/[token]/deliverables/[id]/download/route.ts` — file asli, 403 sebelum lunas
- `app/api/payments/[id]/proof/route.ts` — bukti transfer untuk freelancer (signed URL)
- `app/dashboard/proyek/payment-actions.ts` — server action `confirmPayment`, `rejectPayment`, `completeProject`
- `components/client/payment-step.tsx`, `proof-upload.tsx`, `download-step.tsx`; `components/dashboard/payments/*`; `components/shared/billing-summary.tsx`

**Alur:**
1. Klien menyetujui hasil → proyek `awaiting_payment`. Langkah 3 menampilkan rincian tagihan dan rekening freelancer (rekening baru dibuka pada tahap ini).
2. Klien mengunggah bukti: server memberi signed upload URL ke `payment-proofs/{projectId}/{paymentId}.{ext}` → browser mengunggah langsung → `/confirm` membaca magic bytes, menghitung ulang tagihan, mencatat `payments` (`manual`, `pending`), lalu pembayaran pending lama menjadi `expired`.
3. Freelancer membuka bukti, lalu **Konfirmasi** (pembayaran `paid`, proyek `paid` + `paid_at`) atau **Tolak** dengan alasan (klien melihat alasan dan bisa mengunggah ulang).
4. Setelah lunas, langkah 4 klien menampilkan gembok terbuka dan tombol **Unduh file asli**: endpoint bertoken mengecek status `paid/completed`, hanya untuk versi yang disetujui, lalu redirect ke signed URL `originals` 60 detik dan mencatat `original_downloaded`.
5. Freelancer menekan **Tandai selesai** → `completed`.

**Keputusan desain & alasannya:**
- **Nominal tidak pernah dari browser.** Body konfirmasi hanya `paymentId` dan tipe file; jumlah dihitung `getProjectBilling()` dari harga kontrak dan revisi `is_extra`.
- **Baris pembayaran baru dibuat setelah bukti lolos cek isi file**, jadi freelancer tidak pernah melihat "pembayaran" tanpa bukti sah. File palsu langsung dihapus.
- **Path bukti dibangun server dari `project.id` hasil token**, sehingga klien tidak bisa merujuk file proyek lain.
- **Urutan "catat dulu, baru gantikan yang lama".** Bug yang ditemukan saat uji: jika pembayaran lama digantikan sebelum insert, konfirmasi ganda (klik dua kali) menggugurkan bukti yang sah lalu gagal di insert. Sekarang insert dulu (ID ganda → 409 tanpa efek samping), baru pending lain menjadi `expired`.
- **Transisi bersyarat + pembatalan langkah.** Konfirmasi: pembayaran `pending → paid`, lalu proyek `awaiting_payment → paid`; jika langkah kedua gagal, langkah pertama dikembalikan.
- **Path `originals` hanya keluar setelah lunas**, lewat redirect berumur 60 detik, dan hanya untuk versi yang disetujui (yang dibayar).

**Uji end-to-end (22 cek):** unduh asli sebelum disetujui/sebelum lunas → 403; unggah bukti sebelum waktunya → 409; tagihan 1.650.000 (1.500.000 + 1 revisi berbayar 150.000) dan rekening tampil; HTML klien tanpa `originals`; bukti > 5 MB → 422; `.exe` sebagai bukti → 422 dan terhapus; konfirmasi tanpa file → 404; konfirmasi ganda → 409 tanpa menggugurkan bukti; tolak lewat UI → klien melihat alasan; bukti kedua dikonfirmasi lewat UI → proyek `paid`; unduh versi lain → 404; unduh versi disetujui → isi file sama persis dengan nama aslinya; tandai selesai → `completed`.

**Pertanyaan juri yang mungkin + jawaban:**
1. *"Bagaimana kalau klien mengubah nominal di request?"* — Request tidak membawa nominal; server menghitungnya dari database.
2. *"Bagaimana kalau klien menebak link file asli sebelum bayar?"* — Path file asli tidak pernah dikirim ke klien sebelum lunas, bucket privat, dan endpoint unduh mengembalikan 403 sampai status `paid`.
3. *"Kenapa konfirmasi manual oleh freelancer, bukan otomatis?"* — Transfer bank biasa tidak bisa diverifikasi otomatis tanpa integrasi bank; freelancer yang melihat mutasi rekeningnya. Pembayaran otomatis disiapkan lewat Midtrans (sandbox).

## Arah visual: monokrom + aksen kuning, dan landing page (`/`)

**Kenapa arah ini:** dipilih user dari referensi gaya editorial "Swiss": judul besar dan rapat, panel membulat hitam/putih/abu, dan **satu** warna aksen kuning `#FFEA00`. Aset tim di `public/aset/` (ilustrasi, ikon, latar, logo "K") dibuat dengan palet yang sama. Arah sebelumnya ("kuitansi & stempel") ditinggalkan, jadi komponen `Receipt`, `Stamp`, dan utilitas `edge-perforated` dihapus.

- **Token** (`app/globals.css`): `ink` `#111111`, latar halaman abu `#F3F3F1`, panel putih. `primary` sengaja **hitam** (tombol, tautan), karena teks kuning di atas putih tidak terbaca. Kuning diberi nama `highlight` dan **selalu** dipasangkan dengan teks hitam (kontras sekitar 17:1). Radius 0.875rem untuk kesan panel slide.
- **Aturan kuning:** hanya untuk hal yang perlu diperhatikan, yaitu tombol `variant="cta"`, status yang menunggu pihak lain (menunggu persetujuan atau pembayaran), langkah stepper yang sedang berjalan, dan panel persetujuan di halaman klien. Kalau semuanya kuning, tidak ada yang menonjol.
- **Status proyek** (`StatusBadge` → `Badge variant="status"` + `tone`): abu = draf, kuning = menunggu pihak lain, hitam = berjalan, bingkai hitam = lunas/selesai, merah = dibatalkan. Warna diatur lewat compound variant cva, bukan className di tempat pemakaian (aturan skill shadcn).
- **Logo** (`components/shared/logo.tsx`): simbol SVG "K" ditambah wordmark teks HTML, supaya memakai font situs. `app/icon.svg` = simbol yang sama sebagai favicon.
- **Landing** (`app/(public)/page.tsx`): Server Component statis, disusun dari panel-panel ("slide") di atas latar abu. Hero memuat tiga angka yang merupakan **parameter sistem nyata** (gratis, link unduh 60 detik, klien tanpa akun), bukan statistik karangan. Isinya: alur 4 tahap bernomor (karena urutan nyata; tahap pembayaran disorot kuning), tiga cerita bergambar, enam fitur dengan ikon aset, panel keamanan hitam dengan latar garis ombak (disembunyikan di ponsel agar teks terbaca), dan ajakan akhir.
- **Hero penuh layar:** hero setinggi `100svh` dan navbar `fixed` melayang di atasnya (isi hero diberi `pt-16`). Teks rata kiri; mulai layar `lg` judul dibuat satu baris (ukuran `clamp()` mengikuti lebar layar) agar ada jarak lega dari foto. Foto `latar/hero-ulasan-karya.webp` selalu selebar layar (`object-fit: cover`, ditambatkan ke bawah). Subjek foto terpotong lurus di 44% tingginya; batas atas itu disamarkan dengan `mask-image` gradien (`.hero-photo` di `globals.css`). Ada dua nilai mask, karena letak garis potong di layar bergantung pada rasio layar (lihat komentar di CSS). Navbar transparan di puncak halaman dan berlatar solid setelah di-scroll (`.header-fill`, scroll timeline CSS).
- **Kesejajaran:** setiap bagian landing selebar layar, dan isinya memakai utilitas `page-gutter` (jarak kiri-kanan 1.25rem / 2.5rem / 5rem) yang sama dengan navbar dan footer. Hasilnya, teks di semua bagian segaris dengan logo navbar. Sela abu antarbagian berasal dari `gap` di atas latar halaman. `Panel` punya prop `bare` untuk bagian yang mengatur padding sendiri (ajakan akhir dengan gambar latar).
- **Animasi scroll masuk/keluar** (`.reveal-children` di `app/globals.css`): CSS scroll-driven animation (`animation-timeline: view()`). Progres animasi mengikuti posisi elemen di layar, bukan waktu, jadi tanpa JavaScript dan tanpa library. Yang dianimasikan adalah isi bagian (anak langsungnya), bukan bagiannya: latar selebar layar tetap diam, sehingga batas antarbagian selalu lurus. Latar dekoratif yang memenuhi bagian diberi `data-reveal-skip`. Dibungkus `@supports` dan `prefers-reduced-motion: no-preference`; browser lama atau pengguna yang meminta gerak dikurangi melihat konten biasa.
- **Klik navbar menggulir halus:** `scroll-behavior: smooth` + `scroll-padding-top` setinggi navbar. `data-scroll-behavior="smooth"` di `<html>` membuat Next.js 16 mematikan efek halus saat pindah halaman, jadi efeknya hanya berlaku untuk lompatan dalam halaman. Karena bagiannya sendiri tidak dianimasikan, posisi tujuan scroll selalu tepat (browser menghitungnya dari kotak elemen saat itu).
- **PDF kontrak dan watermark** memakai tinta `#111111` yang sama.
- **Aksesibilitas** (skill `accessibility`): skip link "Langsung ke konten" dengan target `id="konten"` di setiap `<main>`; animasi dimatikan untuk `prefers-reduced-motion`; fokus memakai ring hitam; gambar dekoratif ber-`alt=""`.
- Nama contoh freelancer: **Amirullah**; klien contoh: Kedai Kopi Senja.

### Dashboard dan halaman klien

- **Daftar proyek** (`app/dashboard/page.tsx`): tiga panel angka besar, lalu daftar proyek berupa baris (`ProjectRow`). Kolom grid `minmax(0,1fr)_auto_auto` membuat judul panjang terpotong dan tidak menabrak harga atau label status. Jika kosong, ditampilkan komponen `Empty` dari shadcn.
- **Stepper** (`components/shared/flow-stepper.tsx`): langkah selesai hitam bercentang, langkah sekarang kuning, langkah berikutnya abu.
- **Navigasi**: item aktif berupa blok hitam (sidebar) atau kapsul kuning (navigasi bawah ponsel).
- **Kartu "Langkah berikutnya"**: blok hitam dengan tombol kuning, satu-satunya aksi yang disorot di halaman detail.
- **Halaman klien** (`app/p/[token]/page.tsx`): kontrak sebagai lembar putih; panel persetujuan kuning karena itulah aksi yang ditunggu dari klien. Tanda "sudah disetujui" hanya cerminan `contract.accepted_at` dari server, jadi UI tidak memutuskan apa pun.
