"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatRupiah } from "@/lib/format";
import { confirmPayment, rejectPayment } from "@/app/dashboard/proyek/payment-actions";

type Props = { projectId: string; paymentId: string; amount: number };

/** Tombol Konfirmasi / Tolak untuk bukti transfer yang menunggu pemeriksaan. */
export function PaymentReviewActions({ projectId, paymentId, amount }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState<"confirm" | "reject" | null>(null);
  const [reason, setReason] = useState("");

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(null);
      toast.success(success);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" onClick={() => setOpen("confirm")} disabled={pending}>
        <Check aria-hidden />
        Konfirmasi
      </Button>
      <Button size="sm" variant="outline" onClick={() => setOpen("reject")} disabled={pending}>
        <X aria-hidden />
        Tolak
      </Button>

      <Dialog open={open === "confirm"} onOpenChange={(v) => !pending && setOpen(v ? "confirm" : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dana {formatRupiah(amount)} sudah masuk?</DialogTitle>
            <DialogDescription>
              Pastikan transfer benar-benar sudah masuk ke rekeningmu. Setelah dikonfirmasi, klien langsung bisa
              mengunduh file asli.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={pending}>
                Cek lagi
              </Button>
            </DialogClose>
            <Button disabled={pending} onClick={() => run(() => confirmPayment(projectId, paymentId), "Pembayaran dikonfirmasi. File asli terbuka untuk klien.")}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
              Ya, sudah masuk
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open === "reject"} onOpenChange={(v) => !pending && setOpen(v ? "reject" : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tolak bukti transfer</DialogTitle>
            <DialogDescription>Klien akan melihat alasan ini dan bisa mengunggah bukti baru.</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="reject-reason">Alasan</FieldLabel>
            <Textarea
              id="reject-reason"
              rows={3}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: nominal transfer kurang Rp 150.000."
            />
            <FieldDescription>{reason.length}/300</FieldDescription>
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={pending}>
                Batal
              </Button>
            </DialogClose>
            <Button disabled={pending} onClick={() => run(() => rejectPayment(projectId, paymentId, { reason }), "Bukti ditolak. Klien diminta mengunggah ulang.")}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <X aria-hidden />}
              Tolak bukti
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
