import type { Metadata } from "next";
import Image from "next/image";
import contractInspection from "@/public/aset/ilustrasi/inspeksi-kontrak.webp";
import { BadgeCheck, FileQuestion, History, Search, ShieldCheck, Clock3 } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { ContractTermsSchema } from "@/lib/contract/schema";
import { VERIFICATION_CODE_PATTERN } from "@/lib/contract/verification";
import { formatDateTime } from "@/lib/format";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Verifikasi kontrak",
  description: "Cek keaslian kontrak KaryaAman dengan kode verifikasi yang tercetak di PDF.",
};

/** "Kedai Kopi Senja" → "K**** K*** S****": cukup untuk mencocokkan, tanpa membuka data lengkap. */
function maskName(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0) + "*".repeat(Math.max(1, w.length - 1)))
    .join(" ");
}

type Result = {
  version: number;
  status: string;
  title: string;
  freelancer: string;
  client: string;
  acceptedAt: string | null;
  createdAt: string;
  fingerprint: string;
};

/**
 * Halaman publik: siapa pun yang memegang PDF kontrak bisa memastikan
 * dokumen itu benar-benar tercatat di KaryaAman (bukan hasil edit).
 * Kode verifikasi = 8 karakter pertama SHA-256 dari isi kontrak.
 */
export default async function VerifyPage({ searchParams }: PageProps<"/verifikasi">) {
  const { kode } = await searchParams;
  const raw = typeof kode === "string" ? kode.trim().toUpperCase() : "";
  const valid = VERIFICATION_CODE_PATTERN.test(raw);

  let results: Result[] = [];
  if (valid) {
    // Kode sudah divalidasi hanya berisi 0-9A-F, jadi aman dipakai di pola LIKE.
    const admin = createAdminClient();
    const { data } = await admin
      .from("contracts")
      .select("version, status, terms, terms_hash, accepted_at, created_at")
      .like("terms_hash", `${raw.toLowerCase()}%`)
      .order("created_at", { ascending: false })
      .limit(5);

    results = (data ?? []).flatMap((c) => {
      const t = ContractTermsSchema.safeParse(c.terms);
      if (!t.success) return [];
      return [
        {
          version: c.version,
          status: c.status,
          title: t.data.project.title,
          freelancer: t.data.freelancer.name,
          client: maskName(t.data.client.name),
          acceptedAt: c.accepted_at,
          createdAt: c.created_at,
          fingerprint: c.terms_hash.slice(0, 16).toUpperCase(),
        },
      ];
    });
  }

  return (
    <main id="konten" className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 py-12">
      <Logo className="mb-8 self-center text-lg" />
      <div className="rounded-lg bg-surface p-6 ring-1 ring-border sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-md bg-highlight text-ink">
            <ShieldCheck className="size-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-xl font-bold text-ink">Verifikasi kontrak</h1>
            <p className="text-sm text-muted-foreground">Masukkan kode 8 karakter dari Pasal 9 PDF kontrak.</p>
          </div>
        </div>

        {/* Form GET biasa: tetap berfungsi tanpa JavaScript */}
        <form method="get" className="mt-6 flex gap-2">
          <label htmlFor="kode" className="sr-only">
            Kode verifikasi
          </label>
          <Input
            id="kode"
            name="kode"
            defaultValue={raw}
            placeholder="Contoh: 3FA9C21B"
            maxLength={8}
            autoComplete="off"
            className="font-mono uppercase"
          />
          <Button type="submit">
            <Search aria-hidden />
            Cek
          </Button>
        </form>
        {!raw && (
          <Image src={contractInspection} alt="" sizes="(max-width: 576px) 90vw, 480px"
            className="mt-6 aspect-[3/1] w-full rounded-lg object-cover" />
        )}

        {raw && !valid && (
          <p className="mt-4 text-sm text-danger-strong">Kode harus 8 karakter (angka 0–9 dan huruf A–F).</p>
        )}

        {valid && results.length === 0 && (
          <div className="mt-6 flex items-start gap-3 rounded-md bg-danger/10 p-4 text-sm ring-1 ring-danger/30">
            <FileQuestion className="mt-0.5 size-5 shrink-0 text-danger-strong" aria-hidden />
            <p className="text-ink">
              Tidak ada kontrak dengan kode <span className="font-mono font-semibold">{raw}</span>. Dokumen mungkin
              telah diubah atau kodenya salah ketik.
            </p>
          </div>
        )}

        {results.map((r) => {
          const accepted = r.status === "accepted";
          const superseded = r.status === "superseded";
          const Icon = accepted ? BadgeCheck : superseded ? History : Clock3;
          return (
            <div
              key={r.fingerprint + r.version}
              className={
                "mt-6 rounded-md p-4 ring-1 " +
                (accepted ? "bg-success/10 ring-success/30" : "bg-warning/10 ring-warning/30")
              }
            >
              <p className="flex items-center gap-2 font-semibold text-ink">
                <Icon className={accepted ? "size-5 text-success-strong" : "size-5 text-warning-strong"} aria-hidden />
                {accepted
                  ? "Kontrak asli dan telah disetujui"
                  : superseded
                    ? "Kontrak asli, tetapi sudah digantikan versi yang lebih baru"
                    : "Kontrak asli, belum disetujui klien"}
              </p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-muted-foreground">Proyek</dt>
                <dd className="font-medium break-words text-ink">{r.title} (versi {r.version})</dd>
                <dt className="text-muted-foreground">Freelancer</dt>
                <dd className="font-medium text-ink">{r.freelancer}</dd>
                <dt className="text-muted-foreground">Klien</dt>
                <dd className="font-medium text-ink">{r.client}</dd>
                <dt className="text-muted-foreground">{accepted ? "Disetujui" : "Dibuat"}</dt>
                <dd className="font-medium text-ink">{formatDateTime(r.acceptedAt ?? r.createdAt)} WIB</dd>
                <dt className="text-muted-foreground">Sidik jari</dt>
                <dd className="font-mono text-xs break-all text-ink">{r.fingerprint}…</dd>
              </dl>
            </div>
          );
        })}

        <p className="mt-6 text-xs text-muted-foreground">
          Kode verifikasi diambil dari sidik jari (SHA-256) isi kontrak. Mengubah satu huruf saja di kontrak akan
          menghasilkan kode yang berbeda.
        </p>
      </div>
    </main>
  );
}
