import type { Metadata } from "next";
import Link from "next/link";
import { CreditCard, FileText, History, Images, LayoutList, Pencil } from "lucide-react";
import { requireProjectOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatRupiah, todayWib } from "@/lib/format";
import { ContractTermsSchema, termsToFormInput, type ContractFormInput } from "@/lib/contract/schema";
import { ContractTab, type CurrentContract } from "@/components/dashboard/contract/contract-tab";
import { NextStepCard } from "@/components/dashboard/next-step-card";
import { freelancerContactText } from "@/lib/phone";
import { isProjectEditable } from "@/lib/project-status";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/shared/status-badge";
import { FlowStepper } from "@/components/shared/flow-stepper";
import { Timeline } from "@/components/shared/timeline";
import { DeleteProjectButton } from "@/components/dashboard/delete-project-button";
import { FilesTab } from "@/components/dashboard/deliverables/files-tab";
import { PaymentTab } from "@/components/dashboard/payments/payment-tab";
import { getPayments, getProjectBilling } from "@/lib/payment-access";

export const metadata: Metadata = { title: "Detail proyek" };

const TABS = [
  { value: "ringkasan", label: "Ringkasan", icon: LayoutList },
  { value: "kontrak", label: "Kontrak", icon: FileText },
  { value: "file", label: "File & Revisi", icon: Images },
  { value: "pembayaran", label: "Pembayaran", icon: CreditCard },
  { value: "aktivitas", label: "Aktivitas", icon: History },
] as const;

export default async function ProjectDetailPage({
  params,
  searchParams,
}: PageProps<"/dashboard/proyek/[id]">) {
  const { id } = await params;
  const { tab } = await searchParams;

  // 404 jika proyek tidak ada ATAU milik freelancer lain.
  const { user, project } = await requireProjectOwner(id);

  // Semua query lewat client sesi (RLS: hanya baris milik freelancer ini).
  const supabase = await createClient();
  const [{ data: events }, { data: contractRow }, { data: profile }, { data: deliverables }, { data: revisions }] =
    await Promise.all([
    supabase
      .from("project_events")
      .select("id, actor, type, created_at")
      .eq("project_id", project.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("contracts")
      .select("*")
      .eq("project_id", project.id)
      .in("status", ["sent", "accepted"])
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("full_name, profession, whatsapp, bank_name, bank_account_number, bank_account_name")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("deliverables")
      .select("id, version, original_filename, mime_type, size_bytes, status, client_decision, created_at")
      .eq("project_id", project.id)
      .order("version", { ascending: false }),
    supabase
      .from("revision_requests")
      .select("deliverable_id, round, notes, is_extra, created_at")
      .eq("project_id", project.id)
      .order("round", { ascending: true }),
  ]);

  // Tagihan & pembayaran baru ada setelah klien menyetujui hasil.
  // Kepemilikan proyek sudah dicek di atas, jadi helper service role aman dipakai.
  const hasBilling = ["awaiting_payment", "paid", "completed"].includes(project.status);
  const [billing, payments] = hasBilling
    ? await Promise.all([getProjectBilling(project), getPayments(project.id)])
    : [null, []];
  const hasBankAccount = !!(profile?.bank_name && profile.bank_account_number && profile.bank_account_name);

  // Snapshot dari database divalidasi lagi sebelum ditampilkan; data rusak
  // tidak boleh membuat halaman error.
  const parsedTerms = contractRow ? ContractTermsSchema.safeParse(contractRow.terms) : null;
  const contract: CurrentContract | null =
    contractRow && parsedTerms?.success
      ? {
          id: contractRow.id,
          version: contractRow.version,
          status: contractRow.status as "sent" | "accepted",
          terms: parsedTerms.data,
          termsHash: contractRow.terms_hash,
          createdAt: contractRow.created_at,
          acceptance:
            contractRow.status === "accepted" && contractRow.accepted_at && contractRow.accepted_name
              ? { name: contractRow.accepted_name, acceptedAt: contractRow.accepted_at, ip: contractRow.accepted_ip }
              : null,
        }
      : null;

  // Kapan klien terakhir membuka link setelah versi kontrak ini dikirim.
  const viewedAt =
    contract && events
      ? (events.find((e) => e.type === "contract_viewed" && e.created_at >= contract.createdAt)?.created_at ?? null)
      : null;

  // Nilai awal form kontrak: dari kontrak yang ada (revisi) atau dari data proyek (kirim pertama).
  const defaultFormValues: ContractFormInput = contract
    ? termsToFormInput(contract.terms)
    : {
        serviceType: "lainnya",
        title: project.title,
        clientName: project.client_name,
        clientContact: project.client_contact ?? "",
        scope: "",
        deliverables: [{ value: "" }],
        fileFormats: "",
        startDate: todayWib(),
        deadline: project.deadline ?? "",
        price: String(project.price),
        maxRevisions: String(project.max_revisions),
        extraRevisionFee: String(project.extra_revision_fee),
        paymentDueDays: "3",
        cancellationFeePercent: "30",
        portfolioAllowed: true,
        notes: "",
      };

  const freelancer = {
    name: profile?.full_name ?? "",
    profession: profile?.profession ?? null,
    // Sama persis dengan yang dicetak server saat kontrak dikirim.
    contact: freelancerContactText(profile?.whatsapp ?? null, user.email),
  };

  const editable = isProjectEditable(project.status);
  const activeTab = TABS.some((t) => t.value === tab) ? (tab as string) : "ringkasan";

  const details: { label: string; value: string }[] = [
    { label: "Klien", value: project.client_name },
    { label: "Kontak klien", value: project.client_contact ?? "—" },
    { label: "Harga", value: formatRupiah(project.price) },
    { label: "Tenggat", value: project.deadline ? formatDate(project.deadline) : "—" },
    { label: "Batas revisi gratis", value: `${project.max_revisions} kali` },
    {
      label: "Biaya revisi tambahan",
      value: project.extra_revision_fee > 0 ? formatRupiah(project.extra_revision_fee) : "Tidak dibuka",
    },
    { label: "Dibuat", value: formatDateTime(project.created_at) },
  ];

  return (
    <>
      <div className="mb-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">{project.code}</span>
          <StatusBadge status={project.status} />
        </div>
        <h1 className="text-3xl leading-tight font-semibold tracking-[-0.04em] text-ink sm:text-4xl">{project.title}</h1>
        <div className="rounded-lg bg-surface p-4 ring-1 ring-border">
          <FlowStepper status={project.status} />
        </div>
      </div>

      {/* key: saat ?tab= berubah lewat link, Tabs di-mount ulang dengan tab yang benar */}
      <Tabs key={activeTab} defaultValue={activeTab}>
        {/* Di ponsel daftar tab bisa digeser horizontal */}
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList className="h-10 w-max">
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="px-3">
                <t.icon className="size-4 shrink-0" aria-hidden />
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="ringkasan" className="mt-4 flex flex-col gap-4">
          <NextStepCard projectId={project.id} status={project.status} />
          <div className="rounded-lg bg-surface p-5 ring-1 ring-border sm:p-6">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {details.map((d) => (
                <div key={d.label}>
                  <dt className="text-xs font-medium text-muted-foreground">{d.label}</dt>
                  <dd className="mt-0.5 font-semibold break-words text-ink">{d.value}</dd>
                </div>
              ))}
            </dl>
            {editable && (
              <div className="mt-6 flex flex-wrap gap-2 border-t pt-5">
                <Button asChild variant="outline">
                  <Link href={`/dashboard/proyek/${project.id}/ubah`}>
                    <Pencil aria-hidden />
                    Ubah data
                  </Link>
                </Button>
                <DeleteProjectButton projectId={project.id} title={project.title} />
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="kontrak" className="mt-4">
          <ContractTab
            projectId={project.id}
            projectCode={project.code}
            projectStatus={project.status}
            freelancer={freelancer}
            defaultFormValues={defaultFormValues}
            contract={contract}
            viewedAt={viewedAt}
          />
        </TabsContent>

        <TabsContent value="file" className="mt-4">
          <FilesTab
            projectId={project.id}
            status={project.status}
            items={deliverables ?? []}
            revisions={revisions ?? []}
            maxRevisions={project.max_revisions}
            extraRevisionFee={project.extra_revision_fee}
          />
        </TabsContent>

        <TabsContent value="pembayaran" className="mt-4">
          <PaymentTab
            projectId={project.id}
            status={project.status}
            paidAt={project.paid_at}
            billing={billing}
            payments={payments}
            hasBankAccount={hasBankAccount}
          />
        </TabsContent>

        <TabsContent value="aktivitas" className="mt-4">
          <div className="rounded-lg bg-surface p-5 ring-1 ring-border sm:p-6">
            <Timeline events={events ?? []} />
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
