import { describe, expect, it } from "vitest";
import { MAX_PROOF_BYTES, proofPath, proofUploadSchema, rejectPaymentSchema } from "./payments";

describe("proofUploadSchema", () => {
  it("menerima gambar/PDF sampai 5 MB", () => {
    expect(proofUploadSchema.safeParse({ mime: "image/png", size: MAX_PROOF_BYTES }).success).toBe(true);
  });
  it("menolak file lebih dari 5 MB dan tipe lain", () => {
    expect(proofUploadSchema.safeParse({ mime: "image/png", size: MAX_PROOF_BYTES + 1 }).success).toBe(false);
    expect(proofUploadSchema.safeParse({ mime: "application/zip", size: 10 }).success).toBe(false);
  });
});

describe("proofPath", () => {
  it("dibangun dari ID, bukan nama file pengguna", () => {
    expect(proofPath("p1", "pay1", "application/pdf")).toBe("p1/pay1.pdf");
    expect(proofPath("p1", "pay1", "image/jpeg")).toBe("p1/pay1.jpg");
  });
});

describe("rejectPaymentSchema", () => {
  it("alasan wajib dan dipangkas", () => {
    expect(rejectPaymentSchema.safeParse({ reason: "  " }).success).toBe(false);
    expect(rejectPaymentSchema.parse({ reason: " Nominal kurang " })).toEqual({ reason: "Nominal kurang" });
  });
});
