import Link from "next/link";
import { CreditCard, ExternalLink, LockOpen, TriangleAlert } from "lucide-react";
import type { BillingBreakdown } from "@/lib/billing";
import type { PaymentRow } from "@/lib/payment-access";
import type { ProjectStatus } from "@/lib/project-status";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TabPlaceholder } from "@/components/dashboard/tab-placeholder";
import { BillingSummary } from "@/components/shared/billing-summary";
import { PaymentReviewActions } from "./payment-review-actions";
import { CompleteProjectButton } from "./complete-project-button";

const PAYMENT_STATUS: Record<string, { label: string; tone: "neutral" | "highlight" | "solid" | "outline" | "danger" }> = {
  pending: { label: "Perlu diperiksa", tone: "highlight" },
  paid: { label: "Dikonfirmasi", tone: "solid" },
  rejected: { label: "Ditolak", tone: "danger" },
  expired: { label: "Digantikan", tone: "neutral" },
  failed: { label: "Gagal", tone: "danger" },
};

type Props = {
  projectId: string;
  status: ProjectStatus;
  paidAt: string | null;
  billing: BillingBreakdown | null;
  payments: PaymentRow[];
  hasBankAccount: boolean;
};

/** Tab Pembayaran freelancer: tagihan, bukti transfer, konfirmasi, dan penyelesaian proyek. */
export function PaymentTab({ projectId, status, paidAt, billing, payments, hasBankAccount }: Props) {
  if (!billing) {
    return (
      <TabPlaceholder
        icon={CreditCard}
        title="Belum ada tagihan"
        description="Tagihan muncul setelah klien menyetujui hasil karya."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {status === "awaiting_payment" && !hasBankAccount && (
        <p className="flex items-start gap-2 rounded-lg bg-danger/10 p-4 text-sm text-danger-strong ring-1 ring-danger/30">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Klien belum bisa melihat rekeningmu.{" "}
            <Link href="/dashboard/profil" className="font-semibold underline underline-offset-4">
              Lengkapi data rekening di Profil
            </Link>
            .
          </span>
        </p>
      )}

      {(status === "paid" || status === "completed") && (
        <section className="flex flex-col gap-4 rounded-xl bg-surface p-5 ring-1 ring-border sm:flex-row sm:items-center">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-ink text-highlight">
            <LockOpen className="size-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{status === "completed" ? "Proyek selesai" : "Lunas, file asli terbuka untuk klien"}</p>
            {paidAt && <p className="text-sm text-muted-foreground">Dibayar {formatDateTime(paidAt)} WIB</p>}
          </div>
          {status === "paid" && <CompleteProjectButton projectId={projectId} />}
        </section>
      )}

      <section className="rounded-xl bg-surface p-5 ring-1 ring-border sm:p-6">
        <h2 className="mb-4 font-bold text-ink">Tagihan</h2>
        <BillingSummary billing={billing} />
      </section>

      <section className="rounded-xl bg-surface p-5 ring-1 ring-border sm:p-6">
        <h2 className="mb-3 font-bold text-ink">Bukti transfer</h2>
        {payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Klien belum mengunggah bukti transfer.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {payments.map((payment) => {
              const info = PAYMENT_STATUS[payment.status] ?? { label: payment.status, tone: "neutral" as const };
              return (
                <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink tabular-nums">{formatRupiah(payment.amount)}</span>
                      <Badge variant="status" tone={info.tone}>
                        {info.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {payment.method === "manual" ? "Transfer manual" : "Midtrans"}, {formatDateTime(payment.created_at)} WIB
                    </p>
                    {payment.reject_reason && (
                      <p className="mt-1 text-sm text-muted-foreground">Alasan: {payment.reject_reason}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {payment.method === "manual" && (
                      <Button asChild variant="ghost" size="sm">
                        <a href={`/api/payments/${payment.id}/proof`} target="_blank" rel="noopener noreferrer">
                          <ExternalLink data-icon="inline-start" aria-hidden />
                          Lihat bukti
                        </a>
                      </Button>
                    )}
                    {payment.status === "pending" && payment.method === "manual" && status === "awaiting_payment" && (
                      <PaymentReviewActions projectId={projectId} paymentId={payment.id} amount={payment.amount} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
