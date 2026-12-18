/**
 * Seed data demo (PRD bagian 10). Jalankan: `pnpm seed`
 *
 * Membuat ulang akun demo beserta 3 proyek di tahap berbeda:
 *  1. Logo Kedai Kopi Senja      → berjalan: v1 direvisi, v2 menunggu keputusan klien
 *  2. Feed Instagram Batik Laras → menunggu pembayaran (ada 1 revisi berbayar)
 *  3. Ilustrasi Buku Anak        → lunas, file asli bisa diunduh klien
 *
 * Memakai fungsi yang SAMA dengan aplikasi (kontrak, hash, watermark), jadi
 * datanya identik dengan hasil pemakaian sungguhan. Aman dijalankan berulang:
 * akun demo lama beserta file-filenya dihapus dulu.
 *
 * Hanya untuk dijalankan lokal oleh developer (butuh service role key).
 */
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { buildContractTerms, contractFormSchema, type ContractFormInput } from "@/lib/contract/schema";
import { hashContractTerms } from "@/lib/contract/hash";
import { generateClientToken } from "@/lib/client-token";
import { generateProjectCode } from "@/lib/project-code";
import { buildWatermarkLabel } from "@/lib/watermark-label";
import { watermarkImage } from "@/lib/watermark";
import { computeAmountDue } from "@/lib/billing";

const DEMO_EMAIL = "demo@karyaaman.id";
const DEMO_PASSWORD = "DemoKarya2026!";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local");
const admin = createClient<Database>(url, serviceKey, { auth: { persistSession: false } });

/** Waktu N hari (dan jam) sebelum sekarang, sebagai ISO string. */
function ago(days: number, hours = 0): string {
  return new Date(Date.now() - (days * 24 + hours) * 3600_000).toISOString();
}

/** Lempar error Supabase supaya seed berhenti di langkah yang gagal. */
function must<R extends { data: unknown; error: { message: string } | null }>(result: R, step: string): R["data"] {
  if (result.error) throw new Error(`${step}: ${result.error.message}`);
  return result.data;
}

// ---------- Gambar contoh (karya "asli") ----------

async function renderArt(svg: string): Promise<Buffer> {
  return sharp(Buffer.from(svg)).png().toBuffer();
}

const art = {
  logoV1: `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="1600" height="1200" fill="#f5efe6"/>
    <circle cx="800" cy="520" r="260" fill="#6b4226"/><rect x="640" y="430" width="320" height="220" rx="30" fill="#f5efe6"/>
    <path d="M960 470 q90 0 90 70 t-90 70" stroke="#f5efe6" stroke-width="28" fill="none"/>
    <text x="800" y="930" font-family="Georgia, serif" font-size="110" text-anchor="middle" fill="#6b4226">Kedai Kopi Senja</text></svg>`,
  logoV2: `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="1600" height="1200" fill="#fdf6ec"/>
    <circle cx="800" cy="500" r="300" fill="#3e2415"/><circle cx="800" cy="500" r="300" fill="none" stroke="#e8a54b" stroke-width="18"/>
    <rect x="620" y="400" width="360" height="240" rx="36" fill="#fdf6ec"/>
    <path d="M980 450 q100 0 100 75 t-100 75" stroke="#fdf6ec" stroke-width="30" fill="none"/>
    <circle cx="800" cy="330" r="60" fill="#e8a54b"/>
    <text x="800" y="950" font-family="Georgia, serif" font-size="120" text-anchor="middle" fill="#3e2415">Kedai Kopi Senja</text>
    <text x="800" y="1040" font-family="Arial" font-size="44" letter-spacing="14" text-anchor="middle" fill="#e8a54b">SEJAK 2019</text></svg>`,
  batik: (accent: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"><rect width="1080" height="1080" fill="#1f2a44"/>
    ${Array.from({ length: 36 }, (_, i) => `<circle cx="${90 + (i % 6) * 180}" cy="${90 + Math.floor(i / 6) * 180}" r="64" fill="none" stroke="${accent}" stroke-width="10"/>`).join("")}
    <rect x="140" y="380" width="800" height="320" rx="24" fill="#f4ead5"/>
    <text x="540" y="530" font-family="Georgia, serif" font-size="88" text-anchor="middle" fill="#1f2a44">Batik Laras</text>
    <text x="540" y="620" font-family="Arial" font-size="40" text-anchor="middle" fill="#8a5a2b">Koleksi Tulis Pekalongan</text></svg>`,
  book: `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1100"><rect width="1600" height="1100" fill="#bfe3f0"/>
    <circle cx="1300" cy="220" r="120" fill="#ffd166"/><rect y="760" width="1600" height="340" fill="#7cc576"/>
    <circle cx="560" cy="640" r="150" fill="#f4a261"/><circle cx="500" cy="610" r="18" fill="#264653"/><circle cx="620" cy="610" r="18" fill="#264653"/>
    <path d="M510 690 q50 40 100 0" stroke="#264653" stroke-width="12" fill="none"/>
    <polygon points="900,760 1050,460 1200,760" fill="#2a9d8f"/>
    <text x="800" y="1010" font-family="Georgia, serif" font-size="72" text-anchor="middle" fill="#264653">Si Kancil dan Hutan Ajaib</text></svg>`,
  proof: `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280"><rect width="720" height="1280" fill="#ffffff"/>
    <rect width="720" height="180" fill="#0060af"/><text x="360" y="110" font-family="Arial" font-size="52" text-anchor="middle" fill="#fff">Transfer Berhasil</text>
    <text x="360" y="360" font-family="Arial" font-size="40" text-anchor="middle" fill="#333">Rp 3.500.000</text>
    <text x="360" y="460" font-family="Arial" font-size="30" text-anchor="middle" fill="#666">ke BCA 1234567890 a.n. Amirullah</text>
    <text x="360" y="540" font-family="Arial" font-size="28" text-anchor="middle" fill="#999">Berita: KaryaAman Ilustrasi Buku Anak</text></svg>`,
};

// ---------- Hapus data demo lama ----------

async function removeFolder(bucket: string, prefix: string) {
  const { data: entries } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
  for (const entry of entries ?? []) {
    const path = `${prefix}/${entry.name}`;
    // Entri tanpa id adalah "folder" di Storage.
    if (entry.id === null) await removeFolder(bucket, path);
    else await admin.storage.from(bucket).remove([path]);
  }
}

async function resetDemoUser() {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const old = data.users.find((u) => u.email === DEMO_EMAIL);
  if (!old) return;
  const { data: projects } = await admin.from("projects").select("id").eq("freelancer_id", old.id);
  for (const p of projects ?? []) {
    for (const bucket of ["originals", "previews", "payment-proofs"]) await removeFolder(bucket, p.id);
  }
  // Menghapus user → profil, proyek, dan semua tabel turunan ikut terhapus (cascade).
  must(await admin.auth.admin.deleteUser(old.id), "hapus akun demo lama");
  console.log("Akun demo lama dihapus.");
}

// ---------- Pembuat data ----------

type Profile = { name: string; profession: string; contact: string };

async function createProject(opts: {
  freelancerId: string;
  profile: Profile;
  createdDaysAgo: number;
  status: Database["public"]["Enums"]["project_status"];
  form: ContractFormInput;
  paidAt?: string;
}) {
  const form = contractFormSchema.parse(opts.form);
  const code = generateProjectCode();
  const { token, hash } = generateClientToken();
  const terms = buildContractTerms({ form, projectCode: code, freelancer: opts.profile });

  const project = must(
    await admin
      .from("projects")
      .insert({
        freelancer_id: opts.freelancerId,
        code,
        title: form.title,
        client_name: form.clientName,
        client_contact: form.clientContact,
        status: opts.status,
        price: form.price,
        deadline: form.deadline,
        max_revisions: form.maxRevisions,
        extra_revision_fee: form.extraRevisionFee,
        client_token_hash: hash,
        client_token_created_at: ago(opts.createdDaysAgo - 0.1),
        paid_at: opts.paidAt ?? null,
        created_at: ago(opts.createdDaysAgo),
      })
      .select("*")
      .single(),
    `buat proyek ${form.title}`,
  );

  if (!project) throw new Error(`proyek ${form.title} tidak terbuat`);

  // Kontrak sudah disetujui klien (semua proyek demo melewati langkah 1).
  must(
    await admin.from("contracts").insert({
      project_id: project.id,
      version: 1,
      terms,
      terms_hash: hashContractTerms(terms),
      status: "accepted",
      accepted_name: form.clientName,
      accepted_at: ago(opts.createdDaysAgo - 0.5),
      accepted_ip: "103.47.132.10",
      accepted_user_agent: "Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile",
      created_at: ago(opts.createdDaysAgo - 0.1),
    }),
    "buat kontrak",
  );

  return { project, token };
}

async function addVersion(
  project: { id: string; code: string; client_name: string },
  version: number,
  svg: string,
  filename: string,
  daysAgo: number,
  decision: "approved" | "revision_requested" | null,
) {
  const id = crypto.randomUUID();
  const original = await renderArt(svg);
  // Preview dibuat dengan fungsi watermark yang sama seperti di /process.
  const preview = await watermarkImage(original, buildWatermarkLabel(project.client_name, project.code, new Date(ago(daysAgo))));
  const originalPath = `${project.id}/${id}/original.png`;
  const previewPath = `${project.id}/${id}/preview.webp`;
  must(await admin.storage.from("originals").upload(originalPath, original, { contentType: "image/png" }), "unggah original");
  must(await admin.storage.from("previews").upload(previewPath, preview, { contentType: "image/webp" }), "unggah preview");
  must(
    await admin.from("deliverables").insert({
      id,
      project_id: project.id,
      version,
      original_path: originalPath,
      preview_path: previewPath,
      original_filename: filename,
      mime_type: "image/png",
      size_bytes: original.length,
      status: "ready",
      client_decision: decision,
      decided_at: decision ? ago(daysAgo - 0.4) : null,
      created_at: ago(daysAgo),
    }),
    `simpan versi ${version}`,
  );
  return id;
}

async function addRevision(projectId: string, deliverableId: string, round: number, notes: string, isExtra: boolean, daysAgo: number) {
  must(
    await admin.from("revision_requests").insert({
      project_id: projectId,
      deliverable_id: deliverableId,
      round,
      notes,
      is_extra: isExtra,
      created_at: ago(daysAgo),
    }),
    `simpan revisi ${round}`,
  );
}

async function addEvents(projectId: string, events: [actor: "freelancer" | "client" | "system", type: string, daysAgo: number, meta?: Record<string, unknown>][]) {
  must(
    await admin.from("project_events").insert(
      events.map(([actor, type, daysAgo, meta]) => ({
        project_id: projectId,
        actor,
        type,
        meta: (meta ?? {}) as Database["public"]["Tables"]["project_events"]["Insert"]["meta"],
        created_at: ago(daysAgo),
      })),
    ),
    "simpan linimasa",
  );
}

function baseForm(overrides: Partial<ContractFormInput>): ContractFormInput {
  return {
    serviceType: "logo",
    title: "",
    clientName: "",
    clientContact: null,
    scope: "",
    deliverables: [{ value: "File final" }],
    fileFormats: "PNG, PDF",
    startDate: ago(20).slice(0, 10),
    deadline: null,
    price: 1_000_000,
    maxRevisions: 2,
    extraRevisionFee: 0,
    paymentDueDays: 3,
    cancellationFeePercent: 30,
    portfolioAllowed: true,
    notes: null,
    ...overrides,
  };
}

// ---------- Main ----------

async function main() {
  await resetDemoUser();

  const user = must(
    await admin.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: "Amirullah" },
    }),
    "buat akun demo",
  ).user;
  if (!user) throw new Error("akun demo tidak terbuat");
  must(
    await admin
      .from("profiles")
      .update({
        full_name: "Amirullah",
        profession: "Desainer grafis & ilustrator",
        whatsapp: "6281234567890",
        bank_name: "BCA",
        bank_account_number: "1234567890",
        bank_account_name: "Amirullah",
      })
      .eq("id", user.id),
    "isi profil",
  );
  const profile: Profile = { name: "Amirullah", profession: "Desainer grafis & ilustrator", contact: "WhatsApp 0812-3456-7890" };
  const links: string[] = [];

  // 1. Logo Kedai Kopi Senja — berjalan, v2 menunggu keputusan klien.
  {
    const { project, token } = await createProject({
      freelancerId: user.id,
      profile,
      createdDaysAgo: 6,
      status: "active",
      form: baseForm({
        title: "Logo Kedai Kopi Senja",
        clientName: "Rina Kartika",
        clientContact: "0813-2222-1111",
        scope: "Desain logo utama Kedai Kopi Senja beserta variasi warna untuk papan nama, gelas, dan media sosial.",
        deliverables: [{ value: "Logo utama (PNG transparan & PDF vektor)" }, { value: "Variasi warna terang dan gelap" }],
        price: 1_500_000,
        maxRevisions: 2,
        extraRevisionFee: 150_000,
        deadline: ago(-5).slice(0, 10),
      }),
    });
    const v1 = await addVersion(project, 1, art.logoV1, "logo-kopi-senja-v1.png", 4, "revision_requested");
    await addRevision(project.id, v1, 1, "Warna cokelat dibuat lebih gelap, dan tambahkan tulisan 'Sejak 2019' di bawah nama.", false, 3.6);
    await addVersion(project, 2, art.logoV2, "logo-kopi-senja-v2.png", 1, null);
    await addEvents(project.id, [
      ["freelancer", "project_created", 6],
      ["freelancer", "contract_sent", 5.9, { version: 1 }],
      ["client", "contract_viewed", 5.7, { version: 1 }],
      ["client", "contract_accepted", 5.5, { version: 1, name: "Rina Kartika" }],
      ["freelancer", "deliverable_uploaded", 4, { version: 1 }],
      ["client", "revision_requested", 3.6, { version: 1, round: 1, is_extra: false }],
      ["freelancer", "deliverable_uploaded", 1, { version: 2 }],
    ]);
    links.push(`1. ${project.title} (menunggu keputusan klien): ${APP_URL}/p/${token}`);
  }

  // 2. Feed Instagram Batik Laras — menunggu pembayaran, dengan 1 revisi berbayar.
  {
    const price = 2_000_000;
    const fee = 200_000;
    const { project, token } = await createProject({
      freelancerId: user.id,
      profile,
      createdDaysAgo: 10,
      status: "awaiting_payment",
      form: baseForm({
        serviceType: "sosmed",
        title: "Feed Instagram Batik Laras",
        clientName: "Batik Laras",
        clientContact: "@batiklaras",
        scope: "Desain 9 konten feed Instagram untuk peluncuran koleksi batik tulis Pekalongan, termasuk caption singkat.",
        deliverables: [{ value: "9 desain feed 1080×1080 (PNG)" }, { value: "File sumber Canva" }],
        fileFormats: "PNG, tautan Canva",
        price,
        maxRevisions: 1,
        extraRevisionFee: fee,
      }),
    });
    const v1 = await addVersion(project, 1, art.batik("#c9a227"), "feed-batik-laras-v1.png", 8, "revision_requested");
    await addRevision(project.id, v1, 1, "Motif lingkaran terlalu ramai, warna emasnya dibuat lebih lembut.", false, 7.5);
    const v2 = await addVersion(project, 2, art.batik("#d9b86c"), "feed-batik-laras-v2.png", 6, "revision_requested");
    await addRevision(project.id, v2, 2, "Tambahkan logo kecil di pojok kanan bawah setiap konten.", true, 5.6);
    await addVersion(project, 3, art.batik("#e3c98f"), "feed-batik-laras-v3.png", 3, "approved");
    await addEvents(project.id, [
      ["freelancer", "project_created", 10],
      ["freelancer", "contract_sent", 9.9, { version: 1 }],
      ["client", "contract_accepted", 9.5, { version: 1, name: "Batik Laras" }],
      ["freelancer", "deliverable_uploaded", 8, { version: 1 }],
      ["client", "revision_requested", 7.5, { version: 1, round: 1, is_extra: false }],
      ["freelancer", "deliverable_uploaded", 6, { version: 2 }],
      ["client", "revision_requested", 5.6, { version: 2, round: 2, is_extra: true }],
      ["freelancer", "deliverable_uploaded", 3, { version: 3 }],
      ["client", "deliverable_approved", 2.6, { version: 3 }],
    ]);
    const due = computeAmountDue({ price, extraRevisionFee: fee, extraRevisionCount: 1 });
    links.push(`2. ${project.title} (menunggu pembayaran Rp${due.toLocaleString("id-ID")}): ${APP_URL}/p/${token}`);
  }

  // 3. Ilustrasi Buku Anak — lunas, file asli terbuka.
  {
    const price = 3_500_000;
    const paidAt = ago(1);
    const { project, token } = await createProject({
      freelancerId: user.id,
      profile,
      createdDaysAgo: 15,
      status: "paid",
      paidAt,
      form: baseForm({
        serviceType: "ilustrasi",
        title: "Ilustrasi Buku Anak",
        clientName: "Penerbit Pelangi Kecil",
        clientContact: "redaksi@pelangikecil.id",
        scope: "Ilustrasi sampul buku cerita anak 'Si Kancil dan Hutan Ajaib' ukuran A4 lanskap, gaya flat berwarna cerah.",
        deliverables: [{ value: "Ilustrasi sampul resolusi cetak (PNG 300 dpi)" }],
        fileFormats: "PNG, PSD",
        price,
        maxRevisions: 2,
        extraRevisionFee: 250_000,
      }),
    });
    await addVersion(project, 1, art.book, "sampul-si-kancil.png", 5, "approved");
    const paymentId = crypto.randomUUID();
    const proofPath = `${project.id}/${paymentId}.jpg`;
    const proof = await sharp(Buffer.from(art.proof)).jpeg().toBuffer();
    must(await admin.storage.from("payment-proofs").upload(proofPath, proof, { contentType: "image/jpeg" }), "unggah bukti");
    must(
      await admin.from("payments").insert({
        id: paymentId,
        project_id: project.id,
        method: "manual",
        amount: price,
        status: "paid",
        proof_path: proofPath,
        confirmed_at: paidAt,
        created_at: ago(1.3),
      }),
      "simpan pembayaran",
    );
    await addEvents(project.id, [
      ["freelancer", "project_created", 15],
      ["freelancer", "contract_sent", 14.9, { version: 1 }],
      ["client", "contract_accepted", 14.5, { version: 1, name: "Penerbit Pelangi Kecil" }],
      ["freelancer", "deliverable_uploaded", 5, { version: 1 }],
      ["client", "deliverable_approved", 4.6, { version: 1 }],
      ["client", "payment_proof_uploaded", 1.3, { amount: price }],
      ["freelancer", "payment_confirmed", 1, { amount: price }],
    ]);
    links.push(`3. ${project.title} (lunas, file asli terbuka): ${APP_URL}/p/${token}`);
  }

  console.log("\nSeed selesai.");
  console.log(`Akun demo: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log("Link klien (hanya tampil sekali, karena database menyimpan hash-nya saja):");
  for (const link of links) console.log("  " + link);
}

main().catch((error) => {
  console.error("Seed gagal:", error instanceof Error ? error.message : error);
  process.exit(1);
});
