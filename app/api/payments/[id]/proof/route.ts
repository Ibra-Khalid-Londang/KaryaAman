import { NextResponse } from "next/server";
import { z } from "zod";
import { getFreelancerOrNull } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/payments/[id]/proof — bukti transfer untuk FREELANCER pemilik proyek.
 * Kepemilikan dicek lewat RLS (client sesi hanya melihat pembayaran proyeknya),
 * lalu diarahkan ke signed URL bucket privat `payment-proofs` (5 menit).
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/payments/[id]/proof">) {
  const user = await getFreelancerOrNull();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Bukti tidak ditemukan." }, { status: 404 });
  }

  const supabase = await createClient();
  const { data: payment } = await supabase.from("payments").select("proof_path").eq("id", id).maybeSingle();
  if (!payment?.proof_path) return NextResponse.json({ error: "Bukti tidak ditemukan." }, { status: 404 });

  const admin = createAdminClient();
  const { data, error } = await admin.storage.from("payment-proofs").createSignedUrl(payment.proof_path, 300);
  if (error || !data) {
    console.error("[bayar] gagal membuat signed URL bukti", error?.message);
    return NextResponse.json({ error: "Bukti tidak bisa dibuka. Coba lagi." }, { status: 500 });
  }

  const response = NextResponse.redirect(data.signedUrl, 302);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
