import { z } from "zod";
import { DELIVERABLE_MIMES, DELIVERABLE_TYPES, type DeliverableMime } from "./deliverables";

/** Bukti transfer: JPG/PNG/WEBP/PDF, maksimal 5 MB (PRD F6). */
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export const proofUploadSchema = z.object({
  mime: z.enum(DELIVERABLE_MIMES, "Bukti harus berupa JPG, PNG, WEBP, atau PDF."),
  size: z
    .number()
    .int()
    .positive("File kosong.")
    .max(MAX_PROOF_BYTES, "Ukuran bukti maksimal 5 MB."),
});

export const proofConfirmSchema = z.object({
  paymentId: z.uuid(),
  mime: z.enum(DELIVERABLE_MIMES),
});

/**
 * Path bukti di bucket `payment-proofs`. Selalu dibangun server dari
 * project.id hasil token, jadi klien hanya bisa menulis/merujuk file di
 * folder proyeknya sendiri.
 */
export function proofPath(projectId: string, paymentId: string, mime: DeliverableMime): string {
  return `${projectId}/${paymentId}.${DELIVERABLE_TYPES[mime]}`;
}

export const rejectPaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Tulis alasan penolakan (minimal 3 karakter).")
    .max(300, "Alasan maksimal 300 karakter."),
});
