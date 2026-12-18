# TASKS — urutan pengerjaan

Kerjakan dari atas ke bawah. Satu fase ≈ satu hari. Deploy ke Vercel di akhir **setiap** fase.
Referensi: `docs/PRD.md`, `AGENTS.md`, `.agents/rules/`.

---

## Fase 0 — Fondasi (10 Des)
- [x] Pasang dependensi: `@supabase/supabase-js @supabase/ssr zod react-hook-form @hookform/resolvers date-fns sharp pdf-lib file-type @react-pdf/renderer midtrans-client sonner lucide-react server-only` dan dev: `vitest supabase`
- [x] `npx shadcn@latest init`; tambah komponen: button, input, textarea, label, card, badge, dialog, tabs, form (diganti `field` — `form` sudah tidak ada di registry shadcn terbaru), select, checkbox, separator, skeleton, dropdown-menu, sonner
- [x] Skrip `typecheck` dan `test` di `package.json`; konfigurasi Vitest
- [x] Design token + font di `app/globals.css` dan `app/layout.tsx` (lihat rule ui-design)
- [x] `lib/supabase/server.ts`, `lib/supabase/admin.ts`, `lib/auth.ts`
- [x] Terapkan `supabase/migrations/20261210000000_init.sql`; generate `database.types.ts`
- [x] Halaman `/daftar`, `/masuk`, keluar; proteksi `/dashboard/**` (middleware/proxy sesuai versi Next)
- [x] `/api/health` (cek header `x-healthcheck-secret`, query ringan ke DB)
- [x] `next.config`: `outputFileTracingIncludes` untuk `assets/fonts`
- [x] Deploy pertama ke Vercel, set env, region `bom1` (Mumbai, mengikuti lokasi database)

**Kriteria selesai:** bisa daftar → masuk → melihat dashboard kosong di URL production; `/api/health` 200 dengan secret, 401 tanpa secret.

## Fase 1 — Proyek & layout (11 Des)
- [x] Layout dashboard (sidebar desktop / bottom nav mobile), header, `StatusBadge`, `FlowStepper`
- [x] `/dashboard/profil`: nama, profesi, WhatsApp, rekening
- [x] `/dashboard/proyek/baru`: form proyek (zod), kode proyek unik
- [x] `/dashboard`: daftar proyek + ringkasan (aktif, menunggu bayar, total diterima)
- [x] `/dashboard/proyek/[id]`: kerangka tab (Ringkasan, Kontrak, File & Revisi, Pembayaran, Aktivitas)
- [x] `lib/events.ts` + tampilan linimasa
- [x] Unit test: generator kode proyek

**Kriteria selesai:** CRUD proyek jalan; freelancer lain tidak bisa membuka proyek ini (uji dengan 2 akun).

## Fase 2 — Kontrak & halaman klien (12 Des)
- [x] `lib/contract/schema.ts` (`ContractTermsSchema`), `lib/contract/hash.ts` (JSON kanonik + SHA-256) + unit test
- [x] Form detail kontrak di tab Kontrak; tombol **Kirim ke klien**: buat kontrak `sent`, buat token klien, status `awaiting_agreement`
- [x] Tampilkan link sekali setelah dibuat + tombol "Kirim via WhatsApp" (`wa.me`) dan "Salin link"
- [x] `lib/client-token.ts` + unit test
- [x] `lib/contract/ContractPdf.tsx` (@react-pdf/renderer), 9 pasal sesuai PRD F3, footer disclaimer
- [x] `GET /api/contracts/[id]/pdf` (freelancer) dan `GET /api/client/[token]/contract/pdf` (klien)
- [x] `/p/[token]`: layout klien + `FlowStepper` + langkah 1 (ringkasan kontrak, unduh PDF, nama, centang, Setuju)
- [x] `POST /api/client/[token]/contract/accept`: simpan nama/IP/UA/waktu, status `active`, event
- [x] (tambahan) Preset jenis jasa + pratinjau kontrak langsung; teks pasal satu sumber (`lib/contract/articles.ts`) untuk web & PDF
- [x] (tambahan, P1 ditarik maju) Revisi kontrak versi 2+ sebelum disetujui; rotasi link klien
- [x] (tambahan) Fungsi SQL transaksional `send_contract` / `accept_contract` (migrasi `20261211000000`)
- [x] (tambahan) Event `contract_viewed`, `contract_revised`, `client_link_rotated`
- [x] (tambahan) Halaman publik `/verifikasi` (cek keaslian kontrak via kode)
- [x] (tambahan) Header keamanan: `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`, `Cache-Control: private, no-store` untuk `/p/**` & `/api/client/**`

**Kriteria selesai:** dari dashboard kirim link → buka di browser lain (incognito) → setujui → status proyek "Berjalan"; PDF memuat blok persetujuan.

## Fase 3 — Unggah karya & watermark (13 Des)
- [x] Font TTF di `assets/fonts/`
- [x] `lib/watermark.ts`: `watermarkImage`, `watermarkPdf`, `escapeXml` (+ unit test escapeXml)
- [x] `POST /api/deliverables` (signed upload URL)
- [x] Komponen upload (drag & drop, progress, validasi ukuran/tipe di client)
- [x] `POST /api/deliverables/[id]/process` (magic bytes + preview)
- [x] `GET /api/deliverables/[id]/preview` dan `/download` (freelancer)
- [x] Daftar versi di tab File & Revisi
- [x] **Deploy dan uji watermark di Vercel**

**Kriteria selesai:** unggah JPG/PNG/PDF → preview ber-watermark terlihat di production; file `.exe` yang diganti nama ditolak.

## Fase 4 — Sisi klien: preview, revisi, persetujuan (14 Des)
- [x] `GET /api/client/[token]/deliverables` (daftar versi, tanpa path original)
- [x] `GET /api/client/[token]/deliverables/[id]/preview`
- [x] Langkah 2 halaman klien: viewer preview (gambar / PDF), `RevisionCounter`
- [x] `POST /api/client/[token]/deliverables/[id]/revision`: aturan F5 (round, is_extra, blokir) + event
- [x] `POST /api/client/[token]/deliverables/[id]/approve` → `awaiting_payment` + event
- [x] Freelancer melihat catatan revisi dan badge "Revisi berbayar"
- [x] `lib/revisions.ts` (`evaluateRevisionRequest`) + unit test semua cabang

**Kriteria selesai:** dengan `max_revisions=1, fee=0`: revisi ke-2 ditolak server; dengan `fee>0`: revisi ke-2 tercatat `is_extra` dan menambah tagihan.

## Fase 5 — Pembayaran manual & unlock (15 Des)
- [x] `lib/billing.ts` + unit test
- [x] Langkah 3 halaman klien: rincian tagihan, info rekening freelancer, upload bukti
- [x] Endpoint upload bukti (signed URL + konfirmasi + magic bytes)
- [x] Tab Pembayaran freelancer: lihat bukti, Konfirmasi / Tolak (dengan alasan)
- [x] Langkah 4 halaman klien: `LockState`, tombol unduh
- [x] `GET /api/client/[token]/deliverables/[id]/download` (403 sebelum lunas) + event
- [x] Freelancer: tombol "Tandai Selesai" → `completed`

**Kriteria selesai:** alur penuh manual berhasil di production; endpoint download sebelum lunas = 403; tidak ada string `originals/` di halaman klien sebelum lunas.

## Fase 6 — Midtrans sandbox (16 Des, maks setengah hari)
- [ ] `lib/midtrans.ts`: `createSnapTransaction`, `verifyMidtransSignature` + unit test
- [ ] `POST /api/client/[token]/payments/midtrans` → token Snap
- [ ] Tombol bayar di langkah 3 (load snap.js sandbox), label "Mode Simulasi"
- [ ] `POST /api/payments/midtrans/webhook` sesuai rule payments
- [ ] Set URL notifikasi di dashboard Midtrans sandbox; uji dengan simulator pembayaran sandbox

**Kriteria selesai:** bayar via sandbox → status otomatis Lunas; request webhook dengan signature salah → 401.
> Jika Midtrans macet lebih dari 3 jam, hentikan. Metode manual sudah cukup untuk demo.

## Fase 7 — Kalkulator, landing, polish (16–17 Des)
- [ ] `lib/rate-calculator.ts` + unit test (contoh angka di PRD F8)
- [ ] `/kalkulator` dengan rincian perhitungan, peringatan harga di bawah minimum, tombol "Pakai harga ini"
- [ ] `data/rate-benchmarks.json` diisi dari hasil survei (jika ada)
- [ ] Landing `/`: hero, masalah + data survei, alur 4 langkah, fitur, CTA
- [ ] State kosong, loading skeleton, halaman 404 dan error yang ramah
- [ ] Uji semua halaman di lebar 360 px
- [ ] Lighthouse ≥ 90 di `/` dan `/kalkulator`
- [ ] (P1, jika sempat) anotasi titik revisi; rotasi link klien

## Fase 8 — Rilis (17–18 Des)
- [x] `scripts/seed.ts`: akun demo + 3 proyek (PRD bagian 10)
- [x] `.github/workflows/keepalive.yml` aktif; secret GitHub terisi; jalankan manual sekali
- [ ] README lengkap
- [ ] Jalankan skill **cek-sebelum-submit**; perbaiki temuan
- [ ] Rekam video demo (PRD bagian 11), unggah ke Drive (akses viewer)
- [ ] Submit di website Techcomfest **sebelum 18 Des siang**
