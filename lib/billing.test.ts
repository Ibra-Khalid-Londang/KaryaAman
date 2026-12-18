import { describe, expect, it } from "vitest";
import { billingBreakdown, computeAmountDue } from "./billing";

describe("computeAmountDue", () => {
  it("tanpa revisi tambahan = harga proyek", () => {
    expect(computeAmountDue({ price: 1_500_000, extraRevisionFee: 150_000, extraRevisionCount: 0 })).toBe(1_500_000);
  });

  it("menambahkan biaya setiap revisi berbayar", () => {
    expect(computeAmountDue({ price: 1_500_000, extraRevisionFee: 150_000, extraRevisionCount: 2 })).toBe(1_800_000);
  });

  it("biaya revisi 0 tidak menambah tagihan", () => {
    expect(computeAmountDue({ price: 750_000, extraRevisionFee: 0, extraRevisionCount: 3 })).toBe(750_000);
  });

  it("menolak angka negatif atau pecahan", () => {
    expect(() => computeAmountDue({ price: -1, extraRevisionFee: 0, extraRevisionCount: 0 })).toThrow();
    expect(() => computeAmountDue({ price: 1000.5, extraRevisionFee: 0, extraRevisionCount: 0 })).toThrow();
  });
});

describe("billingBreakdown", () => {
  it("rincian konsisten dengan total", () => {
    expect(billingBreakdown({ price: 1_000_000, extraRevisionFee: 100_000, extraRevisionCount: 1 })).toEqual({
      price: 1_000_000,
      extraRevisionCount: 1,
      extraRevisionFee: 100_000,
      extraTotal: 100_000,
      amountDue: 1_100_000,
    });
  });
});
