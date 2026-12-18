"use client";

import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Banknote, BriefcaseBusiness, Loader2, Repeat2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { RupiahInput } from "@/components/shared/rupiah-input";
import {
  projectSchema,
  type ProjectFormInput,
  type ProjectFormOutput,
} from "@/lib/schemas";
import { createProject, updateProject } from "@/app/dashboard/proyek/actions";

type Props =
  | { mode: "create"; defaultValues?: Partial<ProjectFormInput> }
  | { mode: "edit"; projectId: string; defaultValues: ProjectFormInput };

const EMPTY: ProjectFormInput = {
  title: "",
  clientName: "",
  clientContact: "",
  price: "",
  deadline: "",
  maxRevisions: "2",
  extraRevisionFee: "0",
};

export function ProjectForm(props: Props) {
  const [pending, startTransition] = useTransition();
  const form = useForm<ProjectFormInput, unknown, ProjectFormOutput>({
    resolver: zodResolver(projectSchema),
    defaultValues: { ...EMPTY, ...props.defaultValues },
  });
  const { errors } = form.formState;

  function onSubmit(values: ProjectFormOutput) {
    startTransition(async () => {
      // Jika sukses, server action me-redirect ke halaman proyek.
      const result =
        props.mode === "create"
          ? await createProject(values)
          : await updateProject(props.projectId, values);
      if (result && !result.ok) toast.error(result.error);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-8">
      <FieldSet>
        <FieldLegend>
          <BriefcaseBusiness aria-hidden className="mr-2 inline-block size-5 align-text-bottom" />
          Proyek & klien
        </FieldLegend>
        <FieldGroup>
          <Field data-invalid={!!errors.title}>
            <FieldLabel htmlFor="title">Judul proyek</FieldLabel>
            <Input
              id="title"
              placeholder="Logo Kedai Kopi Senja"
              aria-invalid={!!errors.title}
              {...form.register("title")}
            />
            <FieldError errors={[errors.title]} />
          </Field>
          <div className="grid gap-6 sm:grid-cols-2">
            <Field data-invalid={!!errors.clientName}>
              <FieldLabel htmlFor="clientName">Nama klien</FieldLabel>
              <Input id="clientName" aria-invalid={!!errors.clientName} {...form.register("clientName")} />
              <FieldError errors={[errors.clientName]} />
            </Field>
            <Field data-invalid={!!errors.clientContact}>
              <FieldLabel htmlFor="clientContact">Kontak klien (opsional)</FieldLabel>
              <Input
                id="clientContact"
                placeholder="WhatsApp / email / @instagram"
                aria-invalid={!!errors.clientContact}
                {...form.register("clientContact")}
              />
              <FieldError errors={[errors.clientContact]} />
            </Field>
          </div>
        </FieldGroup>
      </FieldSet>

      <FieldSet>
        <FieldLegend>
          <Banknote aria-hidden className="mr-2 inline-block size-5 align-text-bottom" />
          Harga & tenggat
        </FieldLegend>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field data-invalid={!!errors.price}>
            <FieldLabel htmlFor="price">Harga</FieldLabel>
            <Controller
              control={form.control}
              name="price"
              render={({ field }) => (
                <RupiahInput
                  id="price"
                  aria-invalid={!!errors.price}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                />
              )}
            />
            <FieldError errors={[errors.price]} />
          </Field>
          <Field data-invalid={!!errors.deadline}>
            <FieldLabel htmlFor="deadline">Tenggat (opsional)</FieldLabel>
            <Input id="deadline" type="date" aria-invalid={!!errors.deadline} {...form.register("deadline")} />
            <FieldError errors={[errors.deadline]} />
          </Field>
        </div>
      </FieldSet>

      <FieldSet>
        <FieldLegend>
          <Repeat2 aria-hidden className="mr-2 inline-block size-5 align-text-bottom" />
          Aturan revisi
        </FieldLegend>
        <FieldDescription>
          Aturan ini masuk ke kontrak dan dijalankan otomatis oleh sistem.
        </FieldDescription>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field data-invalid={!!errors.maxRevisions}>
            <FieldLabel htmlFor="maxRevisions">Batas revisi gratis</FieldLabel>
            <Input
              id="maxRevisions"
              type="number"
              inputMode="numeric"
              min={0}
              max={10}
              aria-invalid={!!errors.maxRevisions}
              {...form.register("maxRevisions")}
            />
            <FieldDescription>0–10 kali.</FieldDescription>
            <FieldError errors={[errors.maxRevisions]} />
          </Field>
          <Field data-invalid={!!errors.extraRevisionFee}>
            <FieldLabel htmlFor="extraRevisionFee">Biaya per revisi tambahan</FieldLabel>
            <Controller
              control={form.control}
              name="extraRevisionFee"
              render={({ field }) => (
                <RupiahInput
                  id="extraRevisionFee"
                  aria-invalid={!!errors.extraRevisionFee}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                />
              )}
            />
            <FieldDescription>Isi 0 jika revisi di luar batas tidak dibuka.</FieldDescription>
            <FieldError errors={[errors.extraRevisionFee]} />
          </Field>
        </div>
      </FieldSet>

      <Button type="submit" size="lg" variant="cta" disabled={pending} className="self-start">
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {props.mode === "create" ? "Buat proyek" : "Simpan perubahan"}
      </Button>
    </form>
  );
}
