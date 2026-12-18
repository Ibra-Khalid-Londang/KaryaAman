"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getOwnedProject } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { rejectPaymentSchema } from "@/lib/payments";
import { logEvent } from "@/lib/events";

export type PaymentActionResult = { ok: true } | { ok: false; error: string };

/**
 * Mengambil pembayaran manual `pending` milik proyek freelancer ini.
 * a. identitas + b. kepemilikan → getOwnedProject (sesi + freelancer_id)
 * c. status → proyek `awaiting_payment`, pembayaran `pending` dan manual
 */
async function getPendingManualPayment(projectId: string, paymentId: string) {
  if (!z.uuid().safeParse(paymentId).success) return null;
  const owned = await getOwnedProject(projectId);
  if (!owned || owned.project.status !== "awaiting_payment") return null;

  const admin = createAdminClient();
  const { data: payment } = await admin
    .from("payments")
    .select("id, amount")
    .eq("id", paymentId)
    .eq("project_id", owned.project.id) // ID pembayaran proyek lain tidak berlaku
    .eq("method", "manual")
    .eq("status", "pending")
    .maybeSingle();
  return payment ? { project: owned.project, payment } : null;
}

function refresh(projectId: string) {
  revalidatePath(`/dashboard/proyek/${projectId}`);
  revalidatePath("/dashboard");
}

/** Freelancer mengonfirmasi bukti transfer → pembayaran `paid`, proyek `paid` (file asli terbuka). */
export async function confirmPayment(projectId: string, paymentId: string): Promise<PaymentActionResult> {
  const found = await getPendingManualPayment(projectId, paymentId);
  if (!found) return { ok: false, error: "Pembayaran ini sudah tidak menunggu konfirmasi. Muat ulang halaman." };
  const { project, payment } = found;
  const admin = createAdminClient();

  // Langkah 1: pembayaran pending → paid. Syarat status lama mencegah konfirmasi ganda.
  const { data: paid, error: payError } = await admin
    .from("payments")
    .update({ status: "paid", confirmed_at: new Date().toISOString() })
    .eq("id", payment.id)
    .eq("status", "pending")
    .select("id");
  if (payError || !paid?.length) {
    if (payError) console.error("[bayar] gagal konfirmasi:", payError.message);
    return { ok: false, error: "Konfirmasi gagal. Muat ulang halaman lalu coba lagi." };
  }

  // Langkah 2: proyek awaiting_payment → paid.
  const { data: moved, error: moveError } = await admin
    .from("projects")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", project.id)
    .eq("status", "awaiting_payment")
    .select("id");
  if (moveError || !moved?.length) {
    // Kembalikan langkah 1 agar pembayaran dan proyek tetap sinkron.
    await admin.from("payments").update({ status: "pending", confirmed_at: null }).eq("id", payment.id);
    if (moveError) console.error("[bayar] gagal mengubah status proyek:", moveError.message);
    return { ok: false, error: "Konfirmasi gagal. Muat ulang halaman lalu coba lagi." };
  }

  await logEvent(project.id, "freelancer", "payment_confirmed", { amount: payment.amount });
  refresh(project.id);
  return { ok: true };
}

/** Freelancer menolak bukti (mis. nominal kurang) dengan alasan; klien bisa mengunggah ulang. */
export async function rejectPayment(projectId: string, paymentId: string, input: unknown): Promise<PaymentActionResult> {
  const parsed = rejectPaymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Alasan belum valid." };

  const found = await getPendingManualPayment(projectId, paymentId);
  if (!found) return { ok: false, error: "Pembayaran ini sudah tidak menunggu konfirmasi. Muat ulang halaman." };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("payments")
    .update({ status: "rejected", reject_reason: parsed.data.reason })
    .eq("id", found.payment.id)
    .eq("status", "pending")
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("[bayar] gagal menolak:", error.message);
    return { ok: false, error: "Penolakan gagal disimpan. Coba lagi." };
  }

  await logEvent(found.project.id, "freelancer", "payment_rejected", { reason: parsed.data.reason });
  refresh(found.project.id);
  return { ok: true };
}

/** Freelancer menandai proyek selesai setelah lunas: `paid` → `completed`. */
export async function completeProject(projectId: string): Promise<PaymentActionResult> {
  const owned = await getOwnedProject(projectId);
  if (!owned) return { ok: false, error: "Proyek tidak ditemukan." };
  if (owned.project.status !== "paid") return { ok: false, error: "Proyek hanya bisa diselesaikan setelah lunas." };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("projects")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", owned.project.id)
    .eq("status", "paid")
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("[proyek] gagal menandai selesai:", error.message);
    return { ok: false, error: "Gagal menandai selesai. Muat ulang halaman." };
  }

  await logEvent(owned.project.id, "freelancer", "project_completed");
  refresh(owned.project.id);
  return { ok: true };
}
