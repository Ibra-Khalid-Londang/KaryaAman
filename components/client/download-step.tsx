import { Download, LockOpen } from "lucide-react";
import type { ClientDeliverable } from "@/lib/client-access";
import { Button } from "@/components/ui/button";

/**
 * Langkah 4 halaman klien: file asli terbuka. Tombol mengarah ke endpoint
 * bertoken yang mengecek status lunas lalu membuat signed URL 60 detik;
 * HTML ini sendiri tidak memuat path bucket `originals`.
 */
export function DownloadStep({ token, deliverable }: { token: string; deliverable: ClientDeliverable | undefined }) {
  return (
    <section className="rounded-2xl bg-highlight p-5 text-ink sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-ink text-highlight">
          <LockOpen className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">Pembayaran lunas. File asli sudah terbuka.</h2>
          <p className="text-sm text-ink/80">
            {deliverable
              ? `Versi ${deliverable.version}: ${deliverable.original_filename}, tanpa watermark.`
              : "Hubungi freelancer jika file belum muncul."}
          </p>
        </div>
        {deliverable && (
          <Button asChild size="lg">
            <a href={`/api/client/${token}/deliverables/${deliverable.id}/download`}>
              <Download aria-hidden />
              Unduh file asli
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}
