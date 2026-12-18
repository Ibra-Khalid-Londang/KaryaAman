import { NextResponse, type NextRequest } from "next/server";
import { resolveClientToken } from "@/lib/client-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { proofPath, proofUploadSchema } from "@/lib/payments";

/**
 * POST /api/client/[token]/payments/manual — langkah 1 unggah bukti transfer.
 *
 * a. identitas   → token (resolveClientToken)
 * b. kepemilikan → path dibangun dari project.id hasil token
 * c. status      → hanya `awaiting_payment`
 *
 * Hanya memberi signed upload URL. Baris `payments` BELUM dibuat: baru dibuat
 * di /confirm setelah isi file dicek, supaya freelancer tidak melihat
 * "pembayaran" tanpa bukti yang sah.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/client/[token]/payments/manual">) {
  const { token } = await ctx.params;
  const project = await resolveClientToken(token);
  if (!project) return NextResponse.json({ error: "Link tidak valid." }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  const parsed = proofUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "File tidak valid." }, { status: 422 });
  }

  if (project.status !== "awaiting_payment") {
    return NextResponse.json({ error: "Proyek ini tidak sedang menunggu pembayaran." }, { status: 409 });
  }

  // ID pembayaran dibuat server; dipakai sebagai nama file dan nanti sebagai ID baris.
  const paymentId = crypto.randomUUID();
  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from("payment-proofs")
    .createSignedUploadUrl(proofPath(project.id, paymentId, parsed.data.mime));
  if (error || !data) {
    console.error("[bayar] gagal membuat signed upload URL:", error?.message);
    return NextResponse.json({ error: "Unggahan belum bisa dimulai. Coba lagi." }, { status: 500 });
  }

  return NextResponse.json({ paymentId, uploadUrl: data.signedUrl });
}
