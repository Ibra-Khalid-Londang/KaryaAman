"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DELIVERABLE_MIMES, isDeliverableMime } from "@/lib/deliverables";
import { MAX_PROOF_BYTES } from "@/lib/payments";

/**
 * Unggah bukti transfer: minta signed upload URL → unggah langsung ke
 * bucket privat `payment-proofs` → minta server memeriksa & mencatatnya.
 * Validasi di sini hanya kenyamanan; server memeriksa ulang isi file.
 */
export function ProofUpload({ token }: { token: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File) {
    if (!isDeliverableMime(file.type)) {
      toast.error("Bukti harus berupa JPG, PNG, WEBP, atau PDF.");
      return;
    }
    if (file.size > MAX_PROOF_BYTES) {
      toast.error("Ukuran bukti maksimal 5 MB.");
      return;
    }

    setBusy(true);
    try {
      const prepare = await fetch(`/api/client/${token}/payments/manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mime: file.type, size: file.size }),
      });
      const prepared: { paymentId?: string; uploadUrl?: string; error?: string } = await prepare.json();
      if (!prepare.ok || !prepared.paymentId || !prepared.uploadUrl) {
        throw new Error(prepared.error ?? "Unggahan belum bisa dimulai.");
      }

      const put = await fetch(prepared.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) throw new Error("Unggahan terputus. Coba lagi.");

      const confirm = await fetch(`/api/client/${token}/payments/manual/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: prepared.paymentId, mime: file.type }),
      });
      const result: { error?: string } = await confirm.json();
      if (!confirm.ok) throw new Error(result.error ?? "Bukti gagal disimpan.");

      toast.success("Bukti transfer terkirim. Freelancer akan memeriksanya.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unggahan gagal. Coba lagi.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        accept={DELIVERABLE_MIMES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      <Button size="lg" disabled={busy} onClick={() => inputRef.current?.click()} className="self-start">
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
        {busy ? "Mengunggah bukti…" : "Unggah bukti transfer"}
      </Button>
      <p className="text-sm text-ink/70">Foto atau screenshot (JPG, PNG, WEBP) atau PDF, maksimal 5 MB.</p>
    </div>
  );
}
