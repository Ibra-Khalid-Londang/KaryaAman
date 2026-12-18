import type { BillingBreakdown } from "@/lib/billing";
import { formatRupiah } from "@/lib/format";

/**
 * Rincian tagihan seperti kuitansi: harga proyek, revisi berbayar, total.
 * Angkanya dihitung server (getProjectBilling); komponen ini hanya menampilkan.
 */
export function BillingSummary({ billing }: { billing: BillingBreakdown }) {
  return (
    <dl className="flex flex-col gap-2 text-sm">
      <div className="flex justify-between gap-4">
        <dt className="text-muted-foreground">Nilai pekerjaan</dt>
        <dd className="text-ink tabular-nums">{formatRupiah(billing.price)}</dd>
      </div>
      {billing.extraRevisionCount > 0 && (
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">
            Revisi tambahan {billing.extraRevisionCount} × {formatRupiah(billing.extraRevisionFee)}
          </dt>
          <dd className="text-ink tabular-nums">{formatRupiah(billing.extraTotal)}</dd>
        </div>
      )}
      <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-dashed border-border pt-3">
        <dt className="font-semibold text-ink">Total tagihan</dt>
        <dd className="text-2xl font-semibold tracking-[-0.03em] text-ink tabular-nums">
          {formatRupiah(billing.amountDue)}
        </dd>
      </div>
    </dl>
  );
}
