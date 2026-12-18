import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { BriefcaseBusiness, Clock3, Plus, Wallet } from "lucide-react";
import portfolio from "@/public/aset/ilustrasi/portofolio-proyek.webp";
import { requireFreelancer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/format";
import { ACTIVE_STATUSES } from "@/lib/project-status";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { PageHeader } from "@/components/dashboard/page-header";
import { ProjectRow } from "@/components/dashboard/project-card";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireFreelancer();
  const supabase = await createClient();

  // Kedua query lewat client sesi → RLS hanya mengembalikan data milik user ini.
  // Filter freelancer_id ditambahkan juga sebagai lapisan kedua.
  const [{ data: projects }, { data: paidPayments }] = await Promise.all([
    supabase
      .from("projects")
      .select("id, code, title, client_name, price, deadline, status")
      .eq("freelancer_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("payments").select("amount").eq("status", "paid"),
  ]);

  const list = projects ?? [];
  const activeCount = list.filter((p) => ACTIVE_STATUSES.includes(p.status)).length;
  const awaitingPaymentCount = list.filter((p) => p.status === "awaiting_payment").length;
  const totalReceived = (paidPayments ?? []).reduce((sum, p) => sum + p.amount, 0);

  // Ringkasan dibaca seperti kolom buku kas: label kecil, angka besar.
  const stats = [
    { label: "Proyek berjalan", value: String(activeCount), icon: BriefcaseBusiness },
    { label: "Menunggu pembayaran", value: String(awaitingPaymentCount), icon: Clock3 },
    { label: "Total diterima", value: formatRupiah(totalReceived), icon: Wallet },
  ];

  return (
    <>
      <PageHeader
        title="Proyek"
        description="Kontrak, revisi, dan pembayaran setiap klien di satu tempat."
        action={
          list.length > 0 ? (
            <Button asChild variant="cta" className="self-start sm:self-auto">
              <Link href="/dashboard/proyek/baru">
                <Plus data-icon="inline-start" aria-hidden />
                Proyek baru
              </Link>
            </Button>
          ) : null
        }
      />

      {/* Tiga panel angka terpisah, angka besar dan rapat seperti slide ringkasan */}
      <dl className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col gap-3 rounded-xl bg-surface p-5 ring-1 ring-border last:col-span-2 sm:last:col-span-1">
            <dt className="order-2 flex items-center gap-2 text-sm text-muted-foreground">
              <stat.icon className="size-4 shrink-0" aria-hidden />
              {stat.label}
            </dt>
            <dd className="truncate text-3xl font-semibold tracking-[-0.04em] text-ink tabular-nums sm:text-4xl">{stat.value}</dd>
          </div>
        ))}
      </dl>

      {list.length === 0 ? (
        <Empty className="rounded-xl bg-surface ring-1 ring-border">
          <EmptyHeader>
            <EmptyMedia>
              <Image src={portfolio} alt="" sizes="(max-width: 360px) 75vw, 288px" className="w-72 max-w-full rounded-lg" />
            </EmptyMedia>
            <EmptyTitle>Belum ada proyek</EmptyTitle>
            <EmptyDescription>
              Buat proyek pertamamu, lalu kirim kontraknya ke klien lewat link rahasia.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild variant="cta">
              <Link href="/dashboard/proyek/baru">
                <Plus data-icon="inline-start" aria-hidden />
                Buat proyek pertama
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <section aria-labelledby="daftar-proyek" className="rounded-xl bg-surface ring-1 ring-border">
          <h2 id="daftar-proyek" className="sr-only">
            Daftar proyek
          </h2>
          <ul className="divide-y divide-border">
            {list.map((p) => (
              <li key={p.id}>
                <ProjectRow
                  id={p.id}
                  code={p.code}
                  title={p.title}
                  clientName={p.client_name}
                  price={p.price}
                  deadline={p.deadline}
                  status={p.status}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
