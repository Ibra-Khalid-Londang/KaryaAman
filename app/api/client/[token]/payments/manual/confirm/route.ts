import { NextResponse, type NextRequest } from "next/server";
import { fileTypeFromBuffer } from "file-type";
import { resolveClientToken } from "@/lib/client-access";
import { getProjectBilling } from "@/lib/payment-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDetectedTypeAccepted } from "@/lib/deliverables";
import { MAX_PROOF_BYTES, proofConfirmSchema, proofPath } from "@/lib/payments";
import { formatRupiah } from "@/lib/format";
import { logEvent } from "@/lib/events";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/client/[token]/payments/manual/confirm — langkah 2: bukti sudah
 * terunggah, server memeriksanya lalu mencatat pembayaran `pending`.
 *
 * - Isi file dicek dengan magic bytes (bukan ekstensi); tidak cocok → dihapus.
 * - Nominal TIDAK diambil dari browser: dihitung ulang dari database.
 * - Pembayaran pending lama menjadi `expired` (satu pending aktif per proyek).
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/client/[token]/payments/manual/confirm">) {
  const { token } = await ctx.params;
  const project = await resolveClientToken(token);
  if (!project) return NextResponse.json({ error: "Link tidak valid." }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  const parsed = proofConfirmSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 422 });
  const { paymentId, mime } = parsed.data;

  if (project.status !== "awaiting_payment") {
    return NextResponse.json({ error: "Proyek ini tidak sedang menunggu pembayaran." }, { status: 409 });
  }

  const admin = createAdminClient();
  const path = proofPath(project.id, paymentId, mime);
  const { data: blob, error: downloadError } = await admin.storage.from("payment-proofs").download(path);
  if (downloadError || !blob) {
    return NextResponse.json({ error: "Bukti belum terunggah. Coba unggah lagi." }, { status: 404 });
  }
  const buffer = Buffer.from(await blob.arrayBuffer());

  const detected = await fileTypeFromBuffer(buffer);
  if (buffer.length > MAX_PROOF_BYTES || !isDetectedTypeAccepted(mime, detected?.mime)) {
    await admin.storage.from("payment-proofs").remove([path]);
    return NextResponse.json(
      { error: "Isi file tidak sesuai. Unggah foto/screenshot (JPG, PNG, WEBP) atau PDF, maksimal 5 MB." },
      { status: 422 },
    );
  }

  let amountDue: number;
  try {
    amountDue = (await getProjectBilling(project)).amountDue;
  } catch (error) {
    console.error("[bayar] tagihan gagal dihitung:", error);
    return NextResponse.json({ error: "Bukti gagal disimpan. Coba lagi." }, { status: 500 });
  }
  if (amountDue <= 0) {
    return NextResponse.json({ error: "Proyek ini tidak memiliki tagihan." }, { status: 409 });
  }

  const { error: insertError } = await admin.from("payments").insert({
    id: paymentId,
    project_id: project.id,
    method: "manual",
    amount: amountDue,
    status: "pending",
    proof_path: path,
  });
  if (insertError) {
    // 23505 = ID sudah dipakai: konfirmasi yang sama dikirim dua kali.
    if (insertError.code === "23505") {
      return NextResponse.json({ error: "Bukti ini sudah tercatat." }, { status: 409 });
    }
    console.error("[bayar] gagal mencatat pembayaran:", insertError.message);
    return NextResponse.json({ error: "Bukti gagal disimpan. Coba lagi." }, { status: 500 });
  }

  // Satu pembayaran pending aktif per proyek: yang lama dianggap kedaluwarsa.
  // Dilakukan SETELAH insert berhasil. Jika urutannya dibalik, konfirmasi
  // ganda (klik dua kali) akan menggugurkan bukti sah lalu gagal di insert.
  await admin
    .from("payments")
    .update({ status: "expired" })
    .eq("project_id", project.id)
    .eq("status", "pending")
    .neq("id", paymentId);

  await logEvent(project.id, "client", "payment_proof_uploaded", { amount: amountDue, amount_text: formatRupiah(amountDue) });

  return NextResponse.json({ ok: true });
}
