import { Clock3, Lock, TriangleAlert } from "lucide-react";
import type { BillingBreakdown } from "@/lib/billing";
import type { PaymentRow } from "@/lib/payment-access";
import { formatDateTime } from "@/lib/format";
import { BillingSummary } from "@/components/shared/billing-summary";
import { ProofUpload } from "@/components/client/proof-upload";

type Props = {
  token: string;
  freelancerName: string;
  billing: BillingBreakdown;
  bank: { bankName: string; accountNumber: string; accountName: string } | null;
  /** Riwayat pembayaran, terbaru dulu. */
  payments: PaymentRow[];
};

/** Langkah 3 halaman klien: tagihan, rekening freelancer, dan unggah bukti transfer. */
export function PaymentStep({ token, freelancerName, billing, bank, payments }: Props) {
  const latest = payments[0];
  const waiting = latest?.status === "pending";
  const rejected = latest?.status === "rejected" ? latest : null;

  return (
    <>
      <section className="rounded-lg bg-surface p-5 ring-1 ring-border sm:p-6">
        <p className="text-sm font-medium text-muted-foreground">Langkah 3 dari 4</p>
        <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-ink">
          <Lock className="size-5" aria-hidden />
          Pembayaran
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          File asli terbuka otomatis setelah {freelancerName} mengonfirmasi pembayaranmu.
        </p>
        <div className="mt-5">
          <BillingSummary billing={billing} />
        </div>
      </section>

      {waiting && latest ? (
        <section className="flex gap-4 rounded-lg bg-surface p-5 ring-1 ring-border sm:p-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
            <Clock3 className="size-5 text-ink" aria-hidden />
          </span>
          <div>
            <p className="font-semibold text-ink">Bukti transfer sedang diperiksa</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Dikirim {formatDateTime(latest.created_at)} WIB. Halaman ini akan menampilkan tombol unduh setelah{" "}
              {freelancerName} mengonfirmasi.
            </p>
          </div>
        </section>
      ) : (
        // Satu-satunya panel kuning: aksi yang ditunggu dari klien.
        <section className="rounded-2xl bg-highlight p-5 text-ink sm:p-6">
          <h2 className="mb-3 text-lg font-bold">Transfer ke rekening {freelancerName}</h2>

          {rejected && (
            <p className="mb-4 flex items-start gap-2 rounded-lg bg-surface p-3 text-sm ring-1 ring-ink">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Bukti sebelumnya ditolak: <strong>{rejected.reject_reason}</strong>. Silakan unggah bukti yang benar.
              </span>
            </p>
          )}

          {bank ? (
            <dl className="mb-5 grid gap-3 rounded-lg bg-surface p-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Bank / e-wallet</dt>
                <dd className="font-semibold">{bank.bankName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Nomor rekening</dt>
                <dd className="font-semibold tabular-nums select-all">{bank.accountNumber}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Atas nama</dt>
                <dd className="font-semibold">{bank.accountName}</dd>
              </div>
            </dl>
          ) : (
            <p className="mb-5 text-sm">
              {freelancerName} belum mencantumkan rekening. Hubungi lewat WhatsApp untuk info pembayaran.
            </p>
          )}

          <ProofUpload token={token} />
        </section>
      )}
    </>
  );
}
