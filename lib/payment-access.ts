import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { billingBreakdown, type BillingBreakdown } from "@/lib/billing";
import type { Tables } from "@/lib/supabase/database.types";

/**
 * Akses data pembayaran memakai service role. Pemanggil WAJIB sudah
 * memeriksa otorisasi (token klien atau sesi freelancer pemilik) atas proyek.
 */

/** Tagihan proyek, dihitung ulang dari database (harga + revisi berbayar). */
export async function getProjectBilling(
  project: Pick<Tables<"projects">, "id" | "price" | "extra_revision_fee">,
): Promise<BillingBreakdown> {
  const admin = createAdminClient();
  const { count, error } = await admin
    .from("revision_requests")
    .select("id", { count: "exact", head: true })
    .eq("project_id", project.id)
    .eq("is_extra", true);
  // Gagal menghitung → lempar, jangan menagih angka yang mungkin salah.
  if (error || count === null) throw new Error(`gagal menghitung revisi berbayar: ${error?.message}`);

  return billingBreakdown({
    price: project.price,
    extraRevisionFee: project.extra_revision_fee,
    extraRevisionCount: count,
  });
}

/** Riwayat pembayaran proyek, terbaru dulu. Kolom proof_path TIDAK ikut. */
export async function getPayments(projectId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("payments")
    .select("id, method, amount, status, reject_reason, confirmed_at, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) console.error("[bayar] gagal memuat pembayaran:", error.message);
  return data ?? [];
}

export type PaymentRow = Awaited<ReturnType<typeof getPayments>>[number];

/**
 * Rekening freelancer. Hanya ditampilkan ke klien saat proyek menunggu
 * pembayaran, supaya nomor rekening tidak terbuka sebelum waktunya.
 */
export async function getFreelancerBankAccount(freelancerId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("bank_name, bank_account_number, bank_account_name")
    .eq("id", freelancerId)
    .maybeSingle();
  if (!data?.bank_name || !data.bank_account_number || !data.bank_account_name) return null;
  return { bankName: data.bank_name, accountNumber: data.bank_account_number, accountName: data.bank_account_name };
}
