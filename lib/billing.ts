/**
 * Perhitungan tagihan (PRD F6). Fungsi murni: dipakai server untuk angka yang
 * sebenarnya ditagih, dan oleh UI hanya untuk menampilkan rinciannya.
 * Angka SELALU dihitung ulang di server dari database, tidak pernah dari browser.
 */

export type BillingInput = {
  /** Harga proyek sesuai kontrak (Rupiah bulat). */
  price: number;
  /** Biaya per revisi di luar kontrak. */
  extraRevisionFee: number;
  /** Jumlah revisi yang tercatat is_extra = true. */
  extraRevisionCount: number;
};

export type BillingBreakdown = {
  price: number;
  extraRevisionCount: number;
  extraRevisionFee: number;
  extraTotal: number;
  amountDue: number;
};

/** amount_due = price + extraRevisionFee × extraRevisionCount */
export function computeAmountDue({ price, extraRevisionFee, extraRevisionCount }: BillingInput): number {
  for (const n of [price, extraRevisionFee, extraRevisionCount]) {
    // Uang disimpan sebagai Rupiah bulat; angka negatif/pecahan berarti data rusak.
    if (!Number.isSafeInteger(n) || n < 0) throw new Error("Angka tagihan tidak valid");
  }
  return price + extraRevisionFee * extraRevisionCount;
}

/** Rincian untuk ditampilkan: harga, revisi tambahan, total. */
export function billingBreakdown(input: BillingInput): BillingBreakdown {
  return {
    price: input.price,
    extraRevisionCount: input.extraRevisionCount,
    extraRevisionFee: input.extraRevisionFee,
    extraTotal: input.extraRevisionFee * input.extraRevisionCount,
    amountDue: computeAmountDue(input),
  };
}
