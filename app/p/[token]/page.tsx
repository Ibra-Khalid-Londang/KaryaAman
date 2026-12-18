import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, Download, History, Lock, MessageCircle, Signature } from "lucide-react";
import {
  getCurrentContract,
  getClientDeliverables,
  getFreelancerPublicProfile,
  getRevisionRequests,
  resolveClientToken,
} from "@/lib/client-access";
import { canClientViewDeliverables } from "@/lib/project-status";
import { createAdminClient } from "@/lib/supabase/admin";
import { ContractTermsSchema } from "@/lib/contract/schema";
import { buildContractArticles } from "@/lib/contract/articles";
import { verificationCode } from "@/lib/contract/verification";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { formatWhatsappLocal } from "@/lib/phone";
import { logEvent } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";
import { FlowStepper } from "@/components/shared/flow-stepper";
import { StatusBadge } from "@/components/shared/status-badge";
import { Timeline } from "@/components/shared/timeline";
import { ContractArticles } from "@/components/shared/contract-articles";
import { AcceptContractForm } from "@/components/client/accept-contract-form";
import { DeliverableStep } from "@/components/client/deliverable-step";
import { PaymentStep } from "@/components/client/payment-step";
import { DownloadStep } from "@/components/client/download-step";
import { getFreelancerBankAccount, getPayments, getProjectBilling } from "@/lib/payment-access";

/**
 * Halaman klien (tanpa login). URL berisi token rahasia, jadi:
 * - noindex: jangan sampai terindeks mesin pencari;
 * - referrer no-referrer: saat klien mengklik link keluar (mis. WhatsApp),
 *   browser TIDAK mengirim URL ini (beserta token) di header Referer.
 *   Header HTTP yang sama juga dipasang di next.config.ts.
 */
export const metadata: Metadata = {
  title: "Proyek untuk Anda",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// Event yang hanya relevan untuk freelancer tidak ditampilkan ke klien.
const HIDDEN_FROM_CLIENT = new Set(["client_link_rotated"]);

export default async function ClientProjectPage({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;

  // Satu-satunya gerbang otorisasi klien: token → hash → proyek.
  const project = await resolveClientToken(token);
  if (!project) notFound();

  const admin = createAdminClient();
  // Karya & revisi hanya dimuat setelah kontrak disetujui.
  const showDeliverables = canClientViewDeliverables(project.status);
  const [contract, freelancer, { data: events }, deliverables, revisions] = await Promise.all([
    getCurrentContract(project.id),
    getFreelancerPublicProfile(project.freelancer_id),
    admin
      .from("project_events")
      .select("id, actor, type, created_at")
      .eq("project_id", project.id)
      .order("created_at", { ascending: false }),
    showDeliverables ? getClientDeliverables(project.id) : Promise.resolve([]),
    showDeliverables ? getRevisionRequests(project.id) : Promise.resolve([]),
  ]);

  // Langkah 3 (tagihan & rekening) hanya dimuat saat menunggu pembayaran:
  // nomor rekening freelancer tidak ditampilkan sebelum waktunya.
  const awaitingPayment = project.status === "awaiting_payment";
  const [billing, bank, payments] = awaitingPayment
    ? await Promise.all([
        getProjectBilling(project),
        getFreelancerBankAccount(project.freelancer_id),
        getPayments(project.id),
      ])
    : [null, null, []];
  const unlocked = project.status === "paid" || project.status === "completed";

  const parsedTerms = contract ? ContractTermsSchema.safeParse(contract.terms) : null;
  const terms = parsedTerms?.success ? parsedTerms.data : null;

  // Catat "klien membuka kontrak" sekali per versi kontrak, agar freelancer
  // tahu link sudah dibuka. Tidak mencatat ulang setiap kali halaman dimuat.
  if (contract && project.status === "awaiting_agreement") {
    const alreadyViewed = (events ?? []).some(
      (e) => e.type === "contract_viewed" && e.created_at >= contract.created_at,
    );
    if (!alreadyViewed) {
      await logEvent(project.id, "client", "contract_viewed", { version: contract.version });
    }
  }

  const accepted = contract?.status === "accepted" && !!contract.accepted_at && !!contract.accepted_name;
  const articles =
    terms && contract
      ? buildContractArticles(terms, {
          termsHash: contract.terms_hash,
          acceptance: accepted
            ? { name: contract.accepted_name!, acceptedAt: contract.accepted_at!, ip: contract.accepted_ip }
            : null,
        })
      : [];

  const freelancerName = freelancer?.full_name || "Freelancer";
  const pdfHref = `/api/client/${token}/contract/pdf`;
  const visibleEvents = (events ?? []).filter((e) => !HIDDEN_FROM_CLIENT.has(e.type));

  const highlights = terms
    ? [
        { label: "Nilai pekerjaan", value: formatRupiah(terms.fee.price) },
        { label: "Revisi gratis", value: `${terms.revisions.max_revisions} kali` },
        {
          label: "Tenggat",
          value: terms.timeline.deadline ? formatDate(terms.timeline.deadline) : "Disepakati bersama",
        },
        { label: "File asli", value: "Terbuka setelah lunas" },
      ]
    : [];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4">
          <Logo className="text-base" />
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Lock className="size-3.5" aria-hidden />
            Halaman pribadi klien
          </span>
        </div>
      </header>

      <main id="konten" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6 sm:py-10">
        {/* Identitas proyek & freelancer */}
        <section className="rounded-lg bg-surface p-5 ring-1 ring-border sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground tabular-nums">{project.code}</span>
            <StatusBadge status={project.status} />
          </div>
          <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-[-0.04em] text-ink">{project.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Untuk {project.client_name}</p>

          <div className="mt-5 flex items-center gap-3 rounded-lg bg-muted p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink font-bold text-white">
              {freelancerName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{freelancerName}</p>
              <p className="truncate text-xs text-muted-foreground">{freelancer?.profession ?? "Freelancer kreatif"}</p>
            </div>
            {freelancer?.whatsapp && (
              <Button asChild variant="outline" size="sm">
                <a
                  href={`https://wa.me/${freelancer.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Hubungi ${freelancerName} via WhatsApp ${formatWhatsappLocal(freelancer.whatsapp)}`}
                >
                  <MessageCircle aria-hidden />
                  <span className="hidden sm:inline">WhatsApp</span>
                </a>
              </Button>
            )}
          </div>

          <div className="mt-5">
            <FlowStepper status={project.status} />
          </div>
        </section>

        {/* Langkah 1: Kontrak */}
        {project.status === "awaiting_agreement" && contract && terms && (
          <>
            <section className="rounded-lg bg-surface p-5 ring-1 ring-border sm:p-6">
              <p className="text-sm font-medium text-muted-foreground">Langkah 1 dari 4</p>
              <h2 className="mt-1 text-lg font-bold text-ink">Baca dan setujui kontrak kerja</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Kontrak ini mengatur harga, jumlah revisi, dan kapan file asli diserahkan. Setelah kamu setuju,{" "}
                {freelancerName} mulai bekerja.
              </p>
              <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {highlights.map(({ label, value }) => (
                  <div key={label} className="flex flex-col gap-1 rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="text-sm font-semibold text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {/* Kontrak sebagai selembar dokumen putih */}
            <section className="rounded-2xl bg-surface px-5 py-8 ring-1 ring-border sm:px-10 sm:py-10">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Versi {contract.version}</p>
                <Button asChild variant="outline" size="sm">
                  <a href={pdfHref} target="_blank" rel="noopener noreferrer">
                    <Download aria-hidden />
                    Unduh PDF
                  </a>
                </Button>
              </div>
              <ContractArticles articles={articles} heading="Perjanjian Kerja Jasa Kreatif" />
            </section>

            {/* Satu-satunya panel kuning di halaman: aksi yang ditunggu dari klien. */}
            <section className="rounded-2xl bg-highlight p-5 text-ink sm:p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
                <Signature className="size-5" aria-hidden />
                Persetujuan
              </h2>
              <AcceptContractForm
                token={token}
                contractId={contract.id}
                termsHash={contract.terms_hash}
                version={contract.version}
              />
            </section>
          </>
        )}

        {/* Kontrak sudah disetujui: ringkasan persetujuan */}
        {accepted && contract && (
          <section className="rounded-lg bg-surface p-5 ring-1 ring-border sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-ink text-highlight">
                <Check className="size-6" strokeWidth={3} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">Kontrak disetujui oleh {contract.accepted_name}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {formatDateTime(contract.accepted_at!)} WIB, kode verifikasi {verificationCode(contract.terms_hash)}
                </p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <a href={pdfHref} target="_blank" rel="noopener noreferrer">
                    <Download aria-hidden />
                    Unduh kontrak (PDF)
                  </a>
                </Button>
              </div>
            </div>
          </section>
        )}

        {/* Langkah 4: lunas → file asli terbuka */}
        {unlocked && (
          <DownloadStep
            token={token}
            deliverable={deliverables.find((d) => d.client_decision === "approved")}
          />
        )}

        {/* Langkah 3: tagihan + bukti transfer */}
        {awaitingPayment && billing && (
          <PaymentStep
            token={token}
            freelancerName={freelancerName}
            billing={billing}
            bank={bank}
            payments={payments}
          />
        )}

        {/* Langkah 2: preview hasil karya + keputusan klien */}
        {showDeliverables && (
          <DeliverableStep
            token={token}
            status={project.status}
            freelancerName={freelancerName}
            deliverables={deliverables}
            revisions={revisions}
            maxRevisions={project.max_revisions}
            extraRevisionFee={project.extra_revision_fee}
          />
        )}

        {project.status === "cancelled" && (
          <section className="rounded-lg bg-danger/10 p-5 text-sm text-danger-strong ring-1 ring-danger/30">
            Proyek ini sudah dibatalkan.
          </section>
        )}

        <section className="rounded-lg bg-surface p-5 ring-1 ring-border sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-ink">
            <History className="size-5" aria-hidden />
            Riwayat proyek
          </h2>
          <Timeline events={visibleEvents} />
        </section>
      </main>

      <footer className="py-6 text-center text-xs text-muted-foreground">
        Dilindungi KaryaAman. File asli hanya terbuka setelah pembayaran lunas.
      </footer>
    </div>
  );
}
